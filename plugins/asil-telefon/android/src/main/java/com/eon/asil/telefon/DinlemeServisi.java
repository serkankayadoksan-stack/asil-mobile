package com.eon.asil.telefon;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;

import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;
import org.vosk.android.RecognitionListener;
import org.vosk.android.SpeechService;
import org.vosk.android.StorageService;

import java.util.Locale;

/**
 * "Hey Aşil" dinleme servisi: tamamen cihazda çalışan Vosk Türkçe modeliyle yalnızca uyanma ifadelerini arar.
 * Ses kaydedilmez, hiçbir yere gönderilmez. Bildirim çubuğunda sürekli "Aşil dinliyor" görünür (Android kuralı).
 *
 * Android 14+: mikrofonlu ön plan servisi yalnızca uygulama açıkken başlatılabilir; telefon yeniden başlayınca
 * uygulamayı bir kez açmak gerekir.
 */
public class DinlemeServisi extends Service implements RecognitionListener {

    static final String EYLEM_BASLAT = "com.eon.asil.telefon.BASLAT";
    static final String EYLEM_DURAKLAT = "com.eon.asil.telefon.DURAKLAT";
    static final String EYLEM_DEVAM = "com.eon.asil.telefon.DEVAM";
    static final String EYLEM_DURDUR = "com.eon.asil.telefon.DURDUR";
    static final String EKSTRA_IFADELER = "ifadeler";
    static final String EKSTRA_UYANDI = "asil_uyandi";

    private static final String ETIKET = "AsilDinleme";
    private static final String KANAL = "asil_dinleme";
    private static final String KANAL_UYARI = "asil_uyandi";
    private static final int BILDIRIM_ID = 7101;
    static final int UYANDI_ID = 7102;
    private static final float ORNEK_HIZI = 16000.0f;
    private static final long OTOMATIK_DEVAM_MS = 25000;

    static volatile boolean calisiyor = false;

    private Model model;
    private SpeechService konusma;
    private String[] ifadeler = { "hey aşil", "aşil" };
    private final Handler ana = new Handler(Looper.getMainLooper());
    private final Runnable otomatikDevam = this::dinle;
    private boolean duraklatildi = false;

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String eylem = intent != null ? intent.getAction() : EYLEM_BASLAT;
        if (eylem == null) eylem = EYLEM_BASLAT;
        switch (eylem) {
            case EYLEM_DURDUR:
                tamamenDurdur();
                return START_NOT_STICKY;
            case EYLEM_DURAKLAT:
                duraklat();
                ana.removeCallbacks(otomatikDevam);
                ana.postDelayed(otomatikDevam, OTOMATIK_DEVAM_MS); // web tarafı devam demeyi unutursa
                return START_STICKY;
            case EYLEM_DEVAM:
                ana.removeCallbacks(otomatikDevam);
                dinle();
                return START_STICKY;
            default:
                if (intent != null && intent.hasExtra(EKSTRA_IFADELER)) {
                    String[] yeni = intent.getStringArrayExtra(EKSTRA_IFADELER);
                    if (yeni != null && yeni.length > 0) ifadeler = yeni;
                }
                onPlanaAl();
                calisiyor = true;
                if (model == null) modelYukle(); else dinle();
                return START_STICKY;
        }
    }

    private void onPlanaAl() {
        kanallariOlustur();
        Intent ac = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent pAc = ac == null ? null : PendingIntent.getActivity(this, 1, ac, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent pDur = PendingIntent.getService(this, 2,
            new Intent(this, DinlemeServisi.class).setAction(EYLEM_DURDUR), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new NotificationCompat.Builder(this, KANAL)
            .setContentTitle("Aşil dinliyor")
            .setContentText("\"Hey Aşil\" dediğinde seni duyar. Ses telefonda işlenir.")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(pAc)
            .addAction(android.R.drawable.ic_media_pause, "Durdur", pDur)
            .build();
        // FOREGROUND_SERVICE_TYPE_MICROPHONE API 30 ile geldi; 29 ve altında tür manifestten okunur
        if (Build.VERSION.SDK_INT >= 30) startForeground(BILDIRIM_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
        else startForeground(BILDIRIM_ID, n);
    }

    private void kanallariOlustur() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(KANAL, "Aşil dinleme", NotificationManager.IMPORTANCE_LOW));
        nm.createNotificationChannel(new NotificationChannel(KANAL_UYARI, "Aşil seni duydu", NotificationManager.IMPORTANCE_HIGH));
    }

    private void modelYukle() {
        // Model APK içindeki assets/model-tr klasöründen ilk açılışta uygulama deposuna açılır
        StorageService.unpack(this, "model-tr", "model",
            (m) -> { model = m; dinle(); },
            (e) -> { Log.e(ETIKET, "Model açılamadı", e); tamamenDurdur(); });
    }

    private String dilbilgisi() {
        JSONArray a = new JSONArray();
        for (String s : ifadeler) a.put(s.toLowerCase(new Locale("tr", "TR")));
        a.put("[unk]");
        return a.toString();
    }

    private synchronized void dinle() {
        if (model == null || !calisiyor) return;
        if (konusma != null) return;
        duraklatildi = false;
        try {
            Recognizer r = new Recognizer(model, ORNEK_HIZI, dilbilgisi());
            konusma = new SpeechService(r, ORNEK_HIZI);
            konusma.startListening(this);
        } catch (Exception e) {
            Log.e(ETIKET, "Dinleme başlatılamadı", e);
            konusma = null;
            ana.postDelayed(this::dinle, 3000);
        }
    }

    private synchronized void duraklat() {
        duraklatildi = true;
        if (konusma != null) {
            try { konusma.stop(); konusma.shutdown(); } catch (Exception ignored) { }
            konusma = null;
        }
    }

    private void tamamenDurdur() {
        ana.removeCallbacksAndMessages(null);
        duraklat();
        calisiyor = false;
        if (model != null) { try { model.close(); } catch (Exception ignored) { } model = null; }
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
        stopSelf();
    }

    // ---------------- Vosk dinleyicisi ----------------

    @Override public void onPartialResult(String hipotez) { }

    @Override public void onResult(String hipotez) { kontrolEt(hipotez); }

    @Override public void onFinalResult(String hipotez) { kontrolEt(hipotez); }

    @Override public void onError(Exception e) {
        Log.e(ETIKET, "Vosk hatası", e);
        duraklat();
        ana.postDelayed(this::dinle, 2000);
    }

    @Override public void onTimeout() { duraklat(); ana.post(this::dinle); }

    private static String katla(String s) {
        return s.toLowerCase(new Locale("tr", "TR"))
            .replace('ş', 's').replace('ı', 'i').replace('ğ', 'g').replace('ü', 'u').replace('ö', 'o').replace('ç', 'c');
    }

    private void kontrolEt(String hipotez) {
        if (duraklatildi || hipotez == null) return;
        String metin;
        try { metin = new JSONObject(hipotez).optString("text", ""); } catch (Exception e) { return; }
        if (metin.isEmpty()) return;
        String k = katla(metin);
        for (String ifade : ifadeler) {
            if (k.contains(katla(ifade))) { ana.post(this::uyandi); return; }
        }
    }

    private void uyandi() {
        duraklat(); // mikrofonu komut tanımaya bırak
        ana.removeCallbacks(otomatikDevam);
        ana.postDelayed(otomatikDevam, OTOMATIK_DEVAM_MS);
        if (AsilTelefonPlugin.uyandiBildir()) return; // uygulama zaten açık
        Intent ac = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (ac == null) return;
        ac.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        ac.putExtra(EKSTRA_UYANDI, true);
        boolean ustte = Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(this);
        // HyperOS/MIUI "arka planda açılır pencere" izni kapalıysa startActivity hata VERMEDEN engellenir.
        // Bu yüzden HyperOS'ta bildirim de gösterilir; uygulama gerçekten öne gelirse bildirim kapatılır (handleOnResume).
        boolean hyper = AsilTelefonPlugin.hyperOsMu();
        if (ustte) {
            try { startActivity(ac); if (!hyper) return; } catch (Exception e) { Log.w(ETIKET, "Arka plandan açılamadı", e); }
        }
        // "Diğer uygulamaların üzerinde göster" izni yoksa (veya HyperOS'ta yedek olarak): dokunulabilir bildirim
        PendingIntent p = PendingIntent.getActivity(this, 3, ac, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new NotificationCompat.Builder(this, KANAL_UYARI)
            .setContentTitle("Aşil seni duydu")
            .setContentText("Komutunu söylemek için dokun.")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(p)
            .build();
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        nm.notify(UYANDI_ID, n);
    }

    @Override
    public void onDestroy() {
        ana.removeCallbacksAndMessages(null);
        duraklat();
        calisiyor = false;
        super.onDestroy();
    }
}
