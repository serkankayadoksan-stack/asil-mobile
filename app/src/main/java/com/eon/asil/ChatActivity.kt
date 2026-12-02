package com.eon.asil

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.WindowManager

/**
 * Ana ekran simgesi "Aşil": ChatGPT benzeri sohbet ekranı.
 * Dijital asistan olarak seçildiğinde güç tuşuna uzun basınca (ACTION_ASSIST) açılır, kilit ekranının üstünde de çalışır.
 * Kilitliyken finans, rehber ve geçmiş sohbetler gizlenir (sayfa + yerel köprü).
 *
 * Sesli açılış her zaman sayfaya olay olarak gönderilir ("asil:assist" / "asil:wake").
 * İşlendiği savedInstanceState'e yazılır: Android uygulamayı yeniden oluşturursa
 * (süreç kapanmış olsa bile) yeni bir açılış atlanmaz, son kullanılanlardan dönüşte de tekrar tetiklenmez.
 */
class ChatActivity : AsilWebActivity() {

    companion object { private const val KEY_HANDLED = "asil_voice_handled" }

    private var voiceHandled = false

    override fun onCreate(savedInstanceState: Bundle?) {
        voiceHandled = savedInstanceState?.getBoolean(KEY_HANDLED, false) ?: false
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true) }
        else @Suppress("DEPRECATION") window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        super.onCreate(savedInstanceState)
        Thread { try { Reminders.reschedule(applicationContext) } catch (_: Exception) {} }.start()
    }

    override fun startUrl(): String = chatUrl

    private fun isAssist(i: Intent): Boolean =
        i.action == Intent.ACTION_ASSIST || i.action == Intent.ACTION_VOICE_COMMAND || i.action == "android.intent.action.SEARCH_LONG_PRESS"

    override fun handleIntent(intent: Intent?) {
        if (intent == null) return
        // Zamanlı mesaj bildirimi: komut sohbete yazılır, Aşil mesajı hazırlar ve göndermeden önce sorar
        intent.getStringExtra(Reminders.EXTRA_KOMUT)?.let { k ->
            intent.removeExtra(Reminders.EXTRA_KOMUT)
            emitWhenReady("asil:komut", org.json.JSONObject().put("komut", k).toString())
            return
        }
        val wake = intent.getBooleanExtra(AsilWebActivity.EXTRA_WAKE, false)
        if (wake) intent.removeExtra(AsilWebActivity.EXTRA_WAKE)
        if (!wake && !isAssist(intent)) return
        if (!voiceHandled) emitWhenReady(if (wake) "asil:wake" else "asil:assist")
        voiceHandled = true
    }

    override fun onNewIntent(intent: Intent) {
        voiceHandled = false   // yeni bir güç tuşu / "Hey Aşil" çağrısı
        setIntent(intent)
        super.onNewIntent(intent)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putBoolean(KEY_HANDLED, voiceHandled)
    }
}
