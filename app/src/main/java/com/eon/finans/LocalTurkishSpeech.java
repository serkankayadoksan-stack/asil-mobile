package com.eon.finans;

import android.annotation.SuppressLint;
import android.content.Context;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import org.json.JSONArray;
import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * A single private capture queue. No data is written to disk or sent over the network.
 * v23.10.4: a pause inside one turn no longer closes the session (segments are joined),
 * every result carries an average word confidence, and follow-up questions may use a small grammar.
 */
final class LocalTurkishSpeech {
    private static final String ASSETS = "asr-vosk-tr-03";
    private static final int RATE = 16000, FRAMES = 640;
    private static final int RUN = 0, STOP = 1, ABORT = 2;
    private static final long NO_SPEECH_MS = 8500, HARD_LIMIT_MS = 18500, TAIL_MS = 400, LONG_TAIL_MS = 1800;
    private static final ExecutorService MIC = Executors.newSingleThreadExecutor(task -> {
        Thread thread = new Thread(task, "finans-local-turkish");
        thread.setDaemon(true);
        return thread;
    });
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static Model cachedModel; // worker thread only; reused across speech turns

    /** Follow-up grammars. Words missing from the model vocabulary are ignored by Vosk; [unk] absorbs the rest. */
    private static String grammar(String key) {
        if (key == null) return null;
        String words;
        switch (key) {
            case "area": words = "\"ev\",\"evin\",\"evim\",\"ofis\",\"ofisin\",\"iş\",\"yeri\",\"için\",\"olsun\",\"iptal\",\"vazgeç\",\"hayır\""; break;
            case "kind": words = "\"doğalgaz\",\"doğal\",\"gaz\",\"elektrik\",\"su\",\"internet\",\"telefon\",\"olsun\",\"iptal\",\"vazgeç\",\"hayır\""; break;
            default: return null;
        }
        return "[" + words + ",\"[unk]\"]";
    }

    interface Sink {
        void emit(String kind, String text);
        void ended(String text, String tentative, String error, double confidence);
    }
    static Session start(Context context, String grammarKey, Sink sink) {
        Session s = new Session(context.getApplicationContext(), grammar(grammarKey), sink);
        MIC.execute(s::run);
        return s;
    }
    /** Copies and verifies the model files in the background so the first microphone tap does not wait. */
    static void prepare(Context context) {
        final Context app = context.getApplicationContext();
        MIC.execute(() -> {
            try {
                File dest = new File(app.getNoBackupFilesDir(), ASSETS);
                if (!new File(dest, ".verified").isFile()) install(app, dest);
            } catch (Exception ignored) { /* model() retries on first use and reports local-model-error */ }
        });
    }
    static final class Session {
        private final AtomicInteger mode = new AtomicInteger();
        private final Context context;
        private final String grammar;
        private final Sink sink;
        private Session(Context c, String g, Sink s) { context=c; grammar=g; sink=s; }
        void stop() { mode.compareAndSet(RUN, STOP); }
        void abort() { mode.set(ABORT); }
        private void signal(String kind,String text) {
            MAIN.post(() -> { if (mode.get()!=ABORT) sink.emit(kind,text); });
        }

        @SuppressLint("MissingPermission") // caller checks RECORD_AUDIO; AudioRecord can still reject it
        private void run() {
            AudioRecord record = null;
            Recognizer decoder = null;
            String error=null, finalText="", tentative="";
            short[] pcm = new short[FRAMES];
            boolean began=false;
            StringBuilder heard = new StringBuilder();
            double confSum=0, confMin=1; int confWords=0;
            try {
                if (mode.get()!=RUN) return;
                Model m=model(context);
                if (mode.get()!=RUN) return;
                decoder = grammar==null ? new Recognizer(m,RATE) : new Recognizer(m,RATE,grammar);
                decoder.setWords(true);
                int minimum=AudioRecord.getMinBufferSize(RATE,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT);
                if(minimum<=0)throw new IOException("audio-format");
                if (mode.get()!=RUN) return;
                record=createRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION,minimum);
                if(record==null)record=createRecord(MediaRecorder.AudioSource.MIC,minimum);
                if(record==null)throw new IOException("input-unavailable");
                if (mode.get()!=RUN) return;
                record.startRecording();
                if(record.getRecordingState()!=AudioRecord.RECORDSTATE_RECORDING)throw new IOException("microphone-start");
                signal("start",null);
                long start=SystemClock.elapsedRealtime(), hardLimit=start+HARD_LIMIT_MS, lastFinalAt=0, tail=TAIL_MS;
                String partial="";
                while(mode.get()==RUN) {
                    long now=SystemClock.elapsedRealtime();
                    if(now>=hardLimit)break;
                    if(!began&&now-start>=NO_SPEECH_MS)break;
                    // A finished segment followed by silence ends the turn; new speech within the tail joins it.
                    if(heard.length()>0&&partial.isEmpty()&&now-lastFinalAt>=tail)break;
                    int got=record.read(pcm,0,pcm.length,AudioRecord.READ_NON_BLOCKING);
                    if(got<0)throw new IOException("microphone-read");
                    if(got==0){Thread.sleep(12);continue;}
                    if(decoder.acceptWaveForm(pcm,got)){
                        JSONObject result=new JSONObject(decoder.getResult());
                        String spoken=clean(result.optString("text",""));
                        if(!spoken.isEmpty()){
                            if(heard.length()>0)heard.append(' ');
                            heard.append(spoken);
                            JSONArray words=result.optJSONArray("result");
                            if(words!=null)for(int n=0;n<words.length();n++){
                                JSONObject word=words.optJSONObject(n);
                                if(word==null||"[unk]".equals(word.optString("word")))continue;
                                double c=word.optDouble("conf",0);
                                confSum+=c;confWords++;confMin=Math.min(confMin,c);
                            }
                            lastFinalAt=SystemClock.elapsedRealtime();
                            tail=longTail(spoken)?LONG_TAIL_MS:TAIL_MS;
                            partial="";
                            if(!began){began=true;signal("begin",null);}
                            signal("result",heard.toString());
                        }
                        continue;
                    }
                    String candidate=clean(new JSONObject(decoder.getPartialResult()).optString("partial",""));
                    if(!candidate.isEmpty()&&!began){began=true;signal("begin",null);}
                    if(!candidate.equals(partial)){
                        partial=candidate;
                        signal("result",join(heard.toString(),partial));
                    }
                }
                String text=heard.toString().trim();
                if (mode.get()==STOP) {
                    // A forced stop is not a verified sentence boundary. Only completed segments are final.
                    String rest=clean(new JSONObject(decoder.getFinalResult()).optString("text",""));
                    if(rest.isEmpty())rest=partial;
                    if(rest.isEmpty())finalText=text; else tentative=join(text,rest);
                } else if (mode.get()==RUN) {
                    if(!partial.isEmpty())tentative=join(text,partial); // hard limit in the middle of speech
                    else if(!text.isEmpty())finalText=text;
                    else error="no-speech";
                }
                if(!finalText.isEmpty()&&uncertainConfirmation(finalText,confMin,confWords)){tentative=finalText;finalText="";}
            } catch(SecurityException e) {error="not-allowed";}
            catch(ModelFailure | LinkageError e) {error="local-model-error";}
            catch(Exception e) {error="audio-capture";}
            finally{
                if(record!=null){try{record.stop();}catch(RuntimeException ignored){}
                    try{record.release();}catch(RuntimeException ignored){}}
                if(decoder!=null)try{decoder.close();}catch(RuntimeException ignored){}
                java.util.Arrays.fill(pcm,(short)0);
                final String f=finalText,t=tentative,e=error;
                final double conf=confWords>0?confSum/confWords:Double.NaN;
                // END is posted only once, and only after AudioRecord has been released.
                MAIN.post(()->{if(mode.get()==ABORT)sink.ended("","",null,Double.NaN);else sink.ended(f,t,e,conf);});
            }
        }
    }
    private static String clean(String s) {
        return s==null?"":s.replace("[unk]"," ").replaceAll("\\s+"," ").trim();
    }
    private static String join(String a,String b) {
        if(a.isEmpty())return b; if(b.isEmpty())return a; return a+" "+b;
    }
    /** Turn endings that usually continue ("ve", "için", a number word) wait a little longer. */
    static boolean longTail(String text) {
        String[] w=text.trim().toLowerCase(new Locale("tr","TR")).split("\\s+");
        String last=w[w.length-1];
        return last.matches("ve|veya|ile|için|ama|fakat|ancak|çünkü|ki|diye|gibi|sonra|önce|yani|hem|ya|şey|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|yirmi|otuz|kırk|elli|altmış|yetmiş|seksen|doksan|yüz|bin|milyon|buçuk|numarası|numarasını|numaram|numaramız|\\d+");
    }
    @SuppressLint("MissingPermission")
    private static AudioRecord createRecord(int source,int min) {
        AudioRecord in=null;
        try {
            in=new AudioRecord(source,RATE,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT,Math.max(min,FRAMES*8));
            if(in.getState()==AudioRecord.STATE_INITIALIZED)return in;
        } catch(IllegalArgumentException | IllegalStateException ignored) {}
        if(in!=null)in.release();
        return null;
    }

    static boolean uncertainConfirmation(String text,double minConfidence,int words) {
        String normalized=text.trim().toLowerCase(new Locale("tr","TR"));
        if(!normalized.matches("(?:(?:evet|tamam|doğru)[,. ]+)*(?:evet|tamam|onayla|onaylıyorum|doğru|kaydet|kaydedebilirsin|kaydedelim)"))return false;
        return words==0||minConfidence<0.60;
    }

    private static final class ModelFailure extends Exception { ModelFailure(Exception e){super(e);} }
    private static Model model(Context ctx)throws ModelFailure {
        if(cachedModel!=null)return cachedModel;
        File dest=new File(ctx.getNoBackupFilesDir(),ASSETS);
        try{
            for(int i=0;i<2;i++){
                if(!new File(dest,".verified").isFile())install(ctx,dest);
                try{return cachedModel=new Model(dest.getAbsolutePath());}
                catch(IOException e){deleteTree(dest);if(i!=0)throw e;}
            }
            throw new IOException("model-unavailable");
        }catch(Exception e){throw new ModelFailure(e);}
    }
    private static void install(Context ctx,File dest)throws Exception {
        File temporary=new File(dest.getParentFile(),ASSETS+".copy");
        deleteTree(temporary);
        if(!temporary.mkdirs())throw new IOException("model-dir");
        try(BufferedReader manifest=new BufferedReader(new InputStreamReader(ctx.getAssets().open(ASSETS+"/SHA256SUMS"),StandardCharsets.UTF_8))){
            int count=0;
            for(String line;(line=manifest.readLine())!=null;){
                if(!line.matches("[a-f0-9]{64}  \\./[a-zA-Z0-9_./-]+")||line.substring(68).contains(".."))throw new IOException("model-manifest");
                String name=line.substring(68),expected=line.substring(0,64);
                File file=new File(temporary,name);File dir=file.getParentFile();
                if(!dir.isDirectory()&&!dir.mkdirs())throw new IOException("model-subdir");
                MessageDigest sha=MessageDigest.getInstance("SHA-256");
                try(InputStream input=ctx.getAssets().open(ASSETS+"/"+name);FileOutputStream output=new FileOutputStream(file)){
                    byte[] buf=new byte[32768];for(int n;(n=input.read(buf))!=-1;){output.write(buf,0,n);sha.update(buf,0,n);}
                }
                StringBuilder hex=new StringBuilder();for(byte b:sha.digest())hex.append(String.format(Locale.ROOT,"%02x",b&255));
                if(!hex.toString().equals(expected))throw new IOException("model-checksum");
                count++;
            }
            if(count!=13)throw new IOException("model-incomplete");
            if(!new File(temporary,".verified").createNewFile())throw new IOException("model-marker");
            deleteTree(dest);
            if(!temporary.renameTo(dest))throw new IOException("model-finalize");
        }finally{deleteTree(temporary);}
    }
    private static void deleteTree(File f){
        if(f.isDirectory()){File[] children=f.listFiles();if(children!=null)for(File child:children)deleteTree(child);}
        if(f.exists())f.delete();
    }
}
