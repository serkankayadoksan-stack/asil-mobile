package com.eon.asil

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.WindowManager

/**
 * Ana ekran simgesi "Aşil": ChatGPT benzeri sohbet ekranı.
 * Dijital asistan olarak seçildiğinde güç tuşuna uzun basınca (ACTION_ASSIST) açılır, kilit ekranının üstünde de çalışır.
 * Kilitliyken finans, rehber ve geçmiş sohbetler sayfa tarafında gizlenir.
 */
class ChatActivity : AsilWebActivity() {

    private var voiceOnStart = false

    override fun onCreate(savedInstanceState: Bundle?) {
        voiceOnStart = isVoiceLaunch(intent)
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true) }
        else @Suppress("DEPRECATION") window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        super.onCreate(savedInstanceState)
    }

    override fun startUrl(): String = chatUrl + if (voiceOnStart) "?voice=1" else ""

    private fun isVoiceLaunch(i: Intent?): Boolean = i != null && (
        i.action == Intent.ACTION_ASSIST || i.action == Intent.ACTION_VOICE_COMMAND ||
        i.action == "android.intent.action.SEARCH_LONG_PRESS" || i.getBooleanExtra(AsilWebActivity.EXTRA_WAKE, false))

    override fun handleIntent(intent: Intent?) {
        if (intent == null) return
        if (intent.getBooleanExtra(AsilWebActivity.EXTRA_WAKE, false)) {
            intent.removeExtra(AsilWebActivity.EXTRA_WAKE)
            if (!voiceOnStart) onWakeWord()
            voiceOnStart = false
            return
        }
        if (isVoiceLaunch(intent)) {
            if (!voiceOnStart) emitWhenReady("asil:assist")
            voiceOnStart = false
        }
    }

    override fun onNewIntent(intent: Intent) {
        voiceOnStart = false
        super.onNewIntent(intent)
    }
}
