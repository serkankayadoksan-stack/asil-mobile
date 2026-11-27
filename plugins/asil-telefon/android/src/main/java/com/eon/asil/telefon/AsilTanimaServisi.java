package com.eon.asil.telefon;

import android.content.Intent;
import android.os.Bundle;
import android.os.RemoteException;
import android.speech.RecognitionListener;
import android.speech.RecognitionService;
import android.speech.SpeechRecognizer;
import android.util.Log;

/**
 * Vekil konuşma tanıma servisi. Android, VoiceInteractionService için bir RecognitionService ister ve Aşil asistan seçilince
 * bunu telefonun varsayılan sesli giriş servisi yapar. Bu servis kendi tanıma yapmaz: isteği Google'ın tanıma servisine iletir
 * ve sonuçları aynen geri verir. Böylece diğer uygulamalardaki sesle yazma bozulmaz. Ses kaydedilmez, saklanmaz.
 */
public class AsilTanimaServisi extends RecognitionService {
    private static final String ETIKET = "AsilTanima";
    private SpeechRecognizer hedef;

    @Override
    protected void onStartListening(Intent istek, Callback cb) {
        bitir();
        if (TanimaSecici.hedef(this) == null) {
            hataVer(cb, SpeechRecognizer.ERROR_CLIENT);
            return;
        }
        hedef = TanimaSecici.olustur(this);
        hedef.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle p) { try { cb.readyForSpeech(p); } catch (RemoteException ignored) { } }
            @Override public void onBeginningOfSpeech() { try { cb.beginningOfSpeech(); } catch (RemoteException ignored) { } }
            @Override public void onRmsChanged(float r) { try { cb.rmsChanged(r); } catch (RemoteException ignored) { } }
            @Override public void onBufferReceived(byte[] b) { try { cb.bufferReceived(b); } catch (RemoteException ignored) { } }
            @Override public void onEndOfSpeech() { try { cb.endOfSpeech(); } catch (RemoteException ignored) { } }
            @Override public void onError(int e) { hataVer(cb, e); bitir(); }
            @Override public void onResults(Bundle r) { try { cb.results(r); } catch (RemoteException ignored) { } bitir(); }
            @Override public void onPartialResults(Bundle r) { try { cb.partialResults(r); } catch (RemoteException ignored) { } }
            @Override public void onEvent(int t, Bundle p) { }
        });
        try {
            hedef.startListening(istek);
        } catch (Exception e) {
            Log.w(ETIKET, "İletilemedi", e);
            hataVer(cb, SpeechRecognizer.ERROR_CLIENT);
            bitir();
        }
    }

    @Override
    protected void onStopListening(Callback cb) { if (hedef != null) hedef.stopListening(); }

    @Override
    protected void onCancel(Callback cb) { bitir(); }

    @Override
    public void onDestroy() { bitir(); super.onDestroy(); }

    private void hataVer(Callback cb, int e) { try { cb.error(e); } catch (RemoteException ignored) { } }

    private void bitir() {
        if (hedef != null) { try { hedef.cancel(); hedef.destroy(); } catch (Exception ignored) { } hedef = null; }
    }
}
