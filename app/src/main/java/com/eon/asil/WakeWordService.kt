package com.eon.asil

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer
import org.vosk.android.RecognitionListener
import org.vosk.android.SpeechService
import org.vosk.android.StorageService
import java.util.Locale

/**
 * Arka planda sürekli açık "Hey Aşil" dinleyicisi.
 * Tamamen cihaz üzerinde (Vosk, Türkçe küçük model) çalışır; ses hiçbir yere gönderilmez.
 * Mikrofonu, Aşil konuşurken / komut dinlerken bırakır (pause/resume).
 */
class WakeWordService : Service(), RecognitionListener {

    companion object {
        private const val TAG = "AsilWake"
        private const val CH_WAKE = "asil_wake"
        private const val CH_ALERT = "asil_alert"
        private const val NOTIF_ID = 7
        private const val ALERT_ID = 8
        private const val AUTO_RESUME_MS = 30_000L

        /** "aşil / asil / aşıl / haşil", önünde isteğe bağlı "hey/hay/ey". Gerekirse burada ayarlanır. */
        private val WAKE_RE = Regex("""(^|\s)((hey|hay|ey|hi)\s+)?(a[sş][iı]l|ha[sş][iı]l)(\s|$)""")

        @Volatile var instance: WakeWordService? = null
            private set

        fun start(ctx: Context) {
            ContextCompat.startForegroundService(ctx, Intent(ctx, WakeWordService::class.java))
        }
        fun stop(ctx: Context) {
            ctx.stopService(Intent(ctx, WakeWordService::class.java))
        }
        val isRunning get() = instance != null
    }

    private val main = Handler(Looper.getMainLooper())
    private var model: Model? = null
    private var speechService: SpeechService? = null
    private var paused = false
    private var lastWake = 0L
    private val autoResume = Runnable { resume() }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        instance = this
        createChannels()
        val type = if (Build.VERSION.SDK_INT >= 30) ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE else 0
        try {
            ServiceCompat.startForeground(this, NOTIF_ID, statusNotification("Hazırlanıyor…"), type)
        } catch (e: Exception) {
            // Android 14+: mikrofon servisi arka plandan başlatılamaz; uygulama açılınca yeniden başlar
            Log.w(TAG, "Ön plan servisi başlatılamadı", e); stopSelf(); return
        }

        StorageService.unpack(this, "model-tr", "model",
            { m -> model = m; updateStatus("“Hey Aşil” deyin"); startRecognition() },
            { e -> Log.e(TAG, "Model açılamadı", e); updateStatus("Ses modeli bulunamadı") })
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int = START_STICKY

    // ---- Dinleme ----

    private fun startRecognition() {
        val m = model ?: return
        if (paused || speechService != null) return
        try {
            val rec = Recognizer(m, 16000f)
            speechService = SpeechService(rec, 16000f).also { it.startListening(this) }
        } catch (e: Exception) {
            Log.e(TAG, "Dinleme başlatılamadı", e)
            main.postDelayed({ startRecognition() }, 3000)
        }
    }

    private fun stopRecognition() {
        speechService?.let { it.stop(); it.shutdown() }
        speechService = null
    }

    /** Mikrofonu bırak (Aşil dinlerken/konuşurken). Her thread'den çağrılabilir. */
    fun pause() {
        main.post {
            paused = true
            stopRecognition()
            main.removeCallbacks(autoResume)
            main.postDelayed(autoResume, AUTO_RESUME_MS) // güvenlik: unutulursa kendiliğinden geri aç
        }
    }

    /** Uyandırma dinlemesine geri dön. */
    fun resume() {
        main.post {
            main.removeCallbacks(autoResume)
            paused = false
            startRecognition()
        }
    }

    private fun check(text: String) {
        if (text.isBlank()) return
        val t = text.lowercase(Locale("tr", "TR")).replace("\u0307", "")
        if (WAKE_RE.containsMatchIn(t)) {
            val now = System.currentTimeMillis()
            if (now - lastWake < 2500) return
            lastWake = now
            Log.i(TAG, "wake") // tanınan metin kaydedilmez
            onWake()
        }
    }

    private fun onWake() {
        pause() // mikrofonu komut dinleme için bırak
        val act = AsilWebActivity.current
        val open = Intent(this, ChatActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
            .putExtra(AsilWebActivity.EXTRA_WAKE, true)
        when {
            act is ChatActivity && AsilWebActivity.isResumedNow -> act.onWakeWord()
            Settings.canDrawOverlays(this) -> startActivity(open)   // "Diğer uygulamaların üzerinde göster" izni varsa direkt açılır
            else -> showWakeAlert(open)                             // yoksa dokunulacak bildirim
        }
    }

    // Vosk geri çağrıları (ana thread)
    override fun onPartialResult(hypothesis: String?) { check(field(hypothesis, "partial")) }
    override fun onResult(hypothesis: String?) { check(field(hypothesis, "text")) }
    override fun onFinalResult(hypothesis: String?) { check(field(hypothesis, "text")) }
    override fun onError(exception: Exception?) {
        Log.e(TAG, "Vosk hata", exception)
        stopRecognition(); main.postDelayed({ startRecognition() }, 2000)
    }
    override fun onTimeout() { stopRecognition(); startRecognition() }

    private fun field(json: String?, key: String) = try { JSONObject(json ?: "{}").optString(key) } catch (e: Exception) { "" }

    // ---- Bildirimler ----

    private fun createChannels() {
        if (Build.VERSION.SDK_INT < 26) return
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CH_WAKE, "Aşil dinleme", NotificationManager.IMPORTANCE_MIN))
        nm.createNotificationChannel(NotificationChannel(CH_ALERT, "Aşil çağrıldı", NotificationManager.IMPORTANCE_HIGH))
    }

    private fun contentIntent(i: Intent, req: Int) =
        PendingIntent.getActivity(this, req, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    private fun statusNotification(text: String): Notification =
        NotificationCompat.Builder(this, CH_WAKE)
            .setSmallIcon(R.drawable.ic_stat_asil)
            .setContentTitle("Aşil")
            .setContentText(text)
            .setOngoing(true)
            .setContentIntent(contentIntent(Intent(this, ChatActivity::class.java), 0))
            .build()

    private fun updateStatus(text: String) {
        getSystemService(NotificationManager::class.java).notify(NOTIF_ID, statusNotification(text))
    }

    private fun showWakeAlert(open: Intent) {
        val n = NotificationCompat.Builder(this, CH_ALERT)
            .setSmallIcon(R.drawable.ic_stat_asil)
            .setContentTitle("Aşil burada")
            .setContentText("Dokun ve konuş")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setAutoCancel(true)
            .setTimeoutAfter(15_000)
            .setContentIntent(contentIntent(open, 1))
            .build()
        getSystemService(NotificationManager::class.java).notify(ALERT_ID, n)
        main.postDelayed({ resume() }, 15_000)
    }

    override fun onDestroy() {
        main.removeCallbacksAndMessages(null)
        stopRecognition()
        model?.close(); model = null
        instance = null
        super.onDestroy()
    }
}
