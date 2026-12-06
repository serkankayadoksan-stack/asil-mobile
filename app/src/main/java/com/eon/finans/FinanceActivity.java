package com.eon.finans;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.webkit.*;
import android.widget.Toast;
import androidx.webkit.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.JSONObject;

public final class FinanceActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String ORIGIN = "https://" + HOST;
    private static final int IMPORT = 101, EXPORT = 102, CAMERA = 103, MIC = 104, NOTIFY = 105;
    private static final String MODEL = "https://huggingface.co/supertone-oss-archive/supertonic-3/resolve/aafc6e32416a594460b32413efc49d7fe4ce6d46/";
    private static final String DOWNLOADS = "https://*.hf.co https://*.huggingface.co https://cdn-lfs.huggingface.co";
    private static final String CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob: " + "; style-src 'self' 'unsafe-inline'; " +
        "img-src 'self' data: blob:; connect-src 'self' blob:  " + MODEL + " " + DOWNLOADS + "; worker-src 'self' blob: " + "; media-src 'self' blob:; " +
        "object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
    private WebView view;
    private ValueCallback<Uri[]> pick;
    private PermissionRequest camera;
    private byte[] pendingExport;
    private LocalTurkishSpeech.Session speech;
    private int readyPermissionId;
    private int voiceId;
    private JavaScriptReplyProxy voiceReply;
    private boolean awaitingMicPermission;
    private boolean visible;
    private String voiceGrammar;

    private static boolean local(Uri u) {
        return u != null && "https".equals(u.getScheme()) && HOST.equals(u.getHost()) &&
            (u.getPort() == -1 || u.getPort() == 443) && u.getUserInfo() == null;
    }
    private static WebResourceResponse blocked(int status) {
        return new WebResourceResponse("text/plain", "utf-8", status, status == 403 ? "Forbidden" : "Not Found",
            Collections.singletonMap("Cache-Control", "no-store"), new ByteArrayInputStream(new byte[0]));
    }
    private WebResourceResponse serve(WebResourceRequest r) {
        if (!"GET".equals(r.getMethod())) return blocked(403);
        if (!local(r.getUrl())) {
            // Only versioned M1 model files may be downloaded.
            String u = r.getUrl().toString();
            return !r.isForMainFrame() && (u.startsWith(MODEL)) ? null : blocked(403);
        }
        String p = r.getUrl().getPath();
        if (p == null || p.equals("/")) p = "/index.html";
        if (!p.matches("/[A-Za-z0-9_./-]+") || p.contains("..") || p.contains("//")) return blocked(404);
        String mime;
        if (p.endsWith(".html")) mime = "text/html";
        else if (p.endsWith(".js") || p.endsWith(".mjs")) mime = "text/javascript";
        else if (p.endsWith(".css")) mime = "text/css";
        else if (p.endsWith(".json")) mime = "application/json";
        else if (p.endsWith(".png")) mime = "image/png";
        else if (p.endsWith(".webp")) mime = "image/webp";
        else if (p.endsWith(".wasm")) mime = "application/wasm";
        else if (p.endsWith(".webmanifest")) mime = "application/manifest+json";
        else mime = "application/octet-stream";
        try {
            Map<String,String> headers = new HashMap<>();
            headers.put("Content-Security-Policy", CSP);
            headers.put("X-Content-Type-Options", "nosniff");
            headers.put("Cache-Control", "no-store");
            return new WebResourceResponse(mime, mime.startsWith("text/") || mime.endsWith("json") ? "utf-8" : null,
                200, "OK", headers, getAssets().open("finance" + p));
        } catch (IOException e) { return blocked(404); }
    }

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        if(android.os.Build.VERSION.SDK_INT >= 29) getWindow().setStatusBarContrastEnforced(false);
        getWindow().setStatusBarColor(0xff141417);
        getWindow().setNavigationBarColor(0xff141417);
        view = new WebView(this);
        setContentView(view);
        WebSettings s = view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true); // User-selected SAF content URIs only; other requests are blocked by the client and CSP.
        s.setGeolocationEnabled(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(false);
        WebView.setWebContentsDebuggingEnabled(false);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_BASIC_USAGE) &&
            WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_SHOULD_INTERCEPT_REQUEST)) {
            ServiceWorkerControllerCompat.getInstance().setServiceWorkerClient(new ServiceWorkerClientCompat() {
                @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) { return serve(r); }
            });
        }
        view.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) { return serve(r); }
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
                String path = r.getUrl().getPath();
                return !local(r.getUrl()) || path == null || (!path.equals("/") && !path.equals("/index.html"));
            }
        });
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(view, "EonFinanceVoice", Collections.singleton(ORIGIN),
                (w, message, origin, main, reply) -> {
                    if (main && local(origin) && message.getType() == WebMessageCompat.TYPE_STRING)
                        voiceCommand(message.getData(), reply);
                });
            WebViewCompat.addWebMessageListener(view, "EonFinanceFiles", Collections.singleton(ORIGIN),
                (w, message, origin, main, reply) -> {
                    if (main && local(origin) && message.getType() == WebMessageCompat.TYPE_STRING) saveRequested(message.getData());
                });
            WebViewCompat.addWebMessageListener(view, "EonFinanceReminders", Collections.singleton(ORIGIN),
                (w, message, origin, main, reply) -> {
                    if (main && local(origin) && message.getType() == WebMessageCompat.TYPE_STRING) remindersRequested(message.getData());
                });
        }
        view.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest req) { runOnUiThread(() -> {
                if (!local(req.getOrigin()) || !Arrays.equals(req.getResources(), new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE})) {
                    req.deny(); return;
                }
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    req.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); return;
                }
                if (camera != null) { req.deny(); return; }
                camera = req;
                requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA);
            }); }
            @Override public void onPermissionRequestCanceled(PermissionRequest req) { if(camera == req) camera = null; }
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (pick != null || !local(Uri.parse(w.getUrl() == null ? "" : w.getUrl()))) {
                    cb.onReceiveValue(null); return true;
                }
                String accepted = String.join(",", params.getAcceptTypes()).toLowerCase(Locale.ROOT);
                boolean images = accepted.contains("image/");
                boolean json = accepted.contains(".json") || accepted.contains("application/json");
                if (!images && !json) { cb.onReceiveValue(null); return true; }
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(images ? "image/*" : "*/*");
                pick = cb;
                try { startActivityForResult(intent, IMPORT); }
                catch (RuntimeException e) { pick = null; cb.onReceiveValue(null); }
                return true;
            }
        });
        view.loadUrl(ORIGIN + "/");
        LocalTurkishSpeech.prepare(this); // model files are copied once, before the first microphone tap
        ReminderReceiver.schedule(this);
    }

    private void voiceCommand(String request, JavaScriptReplyProxy reply) {
        if (request == null || request.length() > 150) return;
        try {
            JSONObject j = new JSONObject(request);
            int id = j.getInt("id");
            String action = j.getString("action");
            if ("start".equals(action)) {
                String g = j.optString("grammar", "");
                voiceGrammar = g.matches("area|kind") ? g : null;
                // The page only sends start when it has no open session; a different id means a stale
                // session from a reloaded page. Close it instead of rejecting the new page forever.
                if (voiceId != 0 && id != voiceId && id > 0 && !awaitingMicPermission) finishVoice(null);
                if (voiceId != 0 || id <= 0 || !visible) {
                    if (id != voiceId) { voiceEvent(reply,id,"error","not-allowed",null,false); voiceEvent(reply,id,"end",null,null,false); }
                    return;
                }
                voiceId = id; voiceReply = reply;
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    if (awaitingMicPermission) { finishVoice("not-allowed"); return; }
                    awaitingMicPermission = true;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC);
                } else startVoice(id);
            } else if (id == voiceId && id > 0) {
                if ("abort".equals(action)) finishVoice(null);
                else if ("stop".equals(action)) {
                    if (speech == null) finishVoice(null);
                    else speech.stop();
                }
            }
        } catch (Exception e) { if (voiceReply == reply) finishVoice("audio-capture"); }
    }
    private void startVoice(int id) {
        if (id != voiceId || !visible || speech != null) return;
        try {
            final JavaScriptReplyProxy reply=voiceReply;
            voiceEvent(reply,id,"loading",null,null,false);
            speech=LocalTurkishSpeech.start(this,voiceGrammar,new LocalTurkishSpeech.Sink() {
                @Override public void emit(String kind,String text) {
                    if (id==voiceId && reply==voiceReply && visible) voiceEvent(reply,id,kind,null,text,false);
                }
                @Override public void ended(String text,String tentative,String error,double confidence) {
                    if (id!=voiceId || reply!=voiceReply) { voiceEvent(reply,id,"end",null,null,false); return; }
                    speech=null; voiceId=0; voiceReply=null;
                    if (visible){
                        if(!text.isEmpty()){
                            voiceEvent(reply,id,"speechEnd",null,null,false);
                            voiceEvent(reply,id,"result",null,text,true,confidence);
                        }else if(!tentative.isEmpty()){
                            voiceEvent(reply,id,"result",null,tentative,false,confidence);
                            voiceEvent(reply,id,"error","uncertain",null,false);
                        }else if(error!=null) voiceEvent(reply,id,"error",error,null,false);
                    }
                    voiceEvent(reply,id,"end",null,null,false);
                }
            });
        } catch (RuntimeException e) { finishVoice("audio-capture"); }
    }
    private void finishVoice(String error) {
        LocalTurkishSpeech.Session old=speech; speech=null;
        JavaScriptReplyProxy reply=voiceReply; voiceReply=null;
        int id=voiceId; voiceId=0;readyPermissionId=0;
        if (id==0 || reply==null) return;
        if (error!=null) voiceEvent(reply,id,"error",error,null,false);
        if(old!=null){old.abort();return;} // worker sends END only after recorder.release()
        voiceEvent(reply,id,"end",null,null,false);
    }
    private void startGrantedMicWhenVisible() {
        if(!visible || readyPermissionId==0)return;
        int id=readyPermissionId; readyPermissionId=0;
        if(id==voiceId)startVoice(id);
    }
    private static void voiceEvent(JavaScriptReplyProxy reply,int id,String kind,String error,String text,boolean finalResult) {
        voiceEvent(reply,id,kind,error,text,finalResult,Double.NaN);
    }
    private static void voiceEvent(JavaScriptReplyProxy reply,int id,String kind,String error,String text,boolean finalResult,double confidence) {
        try {
            JSONObject m = new JSONObject().put("id",id).put("kind",kind)
                .putOpt("error",error).putOpt("text",text).put("final",finalResult);
            if (!Double.isNaN(confidence)) m.put("conf", Math.round(confidence*100)/100.0);
            reply.postMessage(m.toString());
        }
        catch (Exception ignored) {}
    }

    /** Payment reminder digest from the page: stored privately, shown by ReminderReceiver at 09:00. */
    private void remindersRequested(String request) {
        if (request == null || request.length() > 20_000) return;
        try {
            if (!ReminderReceiver.store(this, request)) return;
            ReminderReceiver.schedule(this);
            if (Build.VERSION.SDK_INT >= 33 && ReminderReceiver.hasItems(request)
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                && visible && ReminderReceiver.firstPermissionAsk(this))
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFY);
        } catch (RuntimeException ignored) {}
    }

    private void saveRequested(String request) {
        if (pendingExport != null || request == null) return;
        if (request.length() > 6_000_000) { toast("Dosya çok büyük."); return; }
        try {
            JSONObject message = new JSONObject(request);
            String name = message.getString("name");
            if (!name.matches("eon-finans-(yedek|hareketler)-[0-9]{4}-[0-9]{2}-[0-9]{2}\\.(json|csv)")) return;
            final String type = name.endsWith(".json") ? "application/json" : "text/csv";
            pendingExport = message.getString("data").getBytes(StandardCharsets.UTF_8);
            if (pendingExport.length > 8_000_000) { pendingExport = null; toast("Dosya çok büyük."); return; }
            Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(type).putExtra(Intent.EXTRA_TITLE, name);
            startActivityForResult(save, EXPORT);
        } catch (Exception e) { pendingExport = null; toast("Dosya kaydedilemedi."); }
    }
    private void toast(String msg) { Toast.makeText(this, msg, Toast.LENGTH_SHORT).show(); }

    @Override public void onRequestPermissionsResult(int rc, String[] p, int[] grants) {
        super.onRequestPermissionsResult(rc,p,grants);
        if (rc == MIC) {
            awaitingMicPermission = false;
            if (voiceId != 0) {
                if (grants.length == 1 && grants[0] == PackageManager.PERMISSION_GRANTED) {
                    readyPermissionId=voiceId;
                    startGrantedMicWhenVisible();
                } else finishVoice("not-allowed");
            }
            return;
        }
        if (rc != CAMERA || camera == null) return;
        PermissionRequest req = camera; camera = null;
        if (grants.length == 1 && grants[0] == PackageManager.PERMISSION_GRANTED)
            req.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); else req.deny();
    }
    @Override protected void onActivityResult(int rc,int result,Intent data) {
        super.onActivityResult(rc,result,data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (rc == IMPORT && pick != null) {
            ValueCallback<Uri[]> cb = pick; pick = null;
            cb.onReceiveValue(uri == null ? null : new Uri[]{uri});
        }
        if (rc == EXPORT) {
            byte[] bytes = pendingExport; pendingExport = null;
            if (uri == null || bytes == null) return;
            final Uri dest = uri;
            new Thread(() -> {
                boolean ok = false;
                try (OutputStream out = getContentResolver().openOutputStream(dest,"wt")) {
                    if (out != null) { out.write(bytes); out.flush(); ok = true; }
                } catch (IOException | RuntimeException e) { ok = false; }
                final boolean saved = ok;
                runOnUiThread(() -> { if (!isDestroyed()) toast(saved ? "Dosya kaydedildi." : "Dosya kaydedilemedi."); });
            }, "eon-finans-save").start();
        }
    }
    @Override protected void onPause() { visible = false; if (!awaitingMicPermission && readyPermissionId == 0) finishVoice(null); view.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); visible = true; view.onResume(); startGrantedMicWhenVisible(); }
    @Override public void onBackPressed() { if (view.canGoBack()) view.goBack(); else super.onBackPressed(); }
    @Override protected void onDestroy() {
        if (camera != null) { camera.deny(); camera = null; }
        if (pick != null) { pick.onReceiveValue(null); pick = null; }
        finishVoice(null); view.destroy(); super.onDestroy();
    }
}
