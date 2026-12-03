package com.eon.asil

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent

/**
 * Aşil kısayolları (isteğe bağlı erişilebilirlik servisi). Yalnız sistem kısayollarını tetikler:
 * ekran görüntüsü, ekranı kilitle, ana ekran, son uygulamalar, bildirim paneli, hızlı ayarlar.
 * Ekran içeriği okunmaz (canRetrieveWindowContent=false), olaylar işlenmez, hiçbir şey kaydedilmez.
 */
class AsilErisim : AccessibilityService() {
    companion object {
        @Volatile var aktif: AsilErisim? = null
        fun acikMi(): Boolean = aktif != null
        /** ad: ekran_goruntusu | kilitle | ana_ekran | son_uygulamalar | bildirimler | hizli_ayarlar | geri */
        fun yap(ad: String): Boolean {
            val s = aktif ?: return false
            val e = when (ad) {
                "ekran_goruntusu" -> if (android.os.Build.VERSION.SDK_INT >= 28) GLOBAL_ACTION_TAKE_SCREENSHOT else return false
                "kilitle" -> if (android.os.Build.VERSION.SDK_INT >= 28) GLOBAL_ACTION_LOCK_SCREEN else return false
                "ana_ekran" -> GLOBAL_ACTION_HOME
                "son_uygulamalar" -> GLOBAL_ACTION_RECENTS
                "bildirimler" -> GLOBAL_ACTION_NOTIFICATIONS
                "hizli_ayarlar" -> GLOBAL_ACTION_QUICK_SETTINGS
                "geri" -> GLOBAL_ACTION_BACK
                else -> return false
            }
            return s.performGlobalAction(e)
        }
    }
    override fun onServiceConnected() { aktif = this }
    override fun onUnbind(intent: android.content.Intent?): Boolean { if (aktif === this) aktif = null; return super.onUnbind(intent) }
    override fun onDestroy() { if (aktif === this) aktif = null; super.onDestroy() }
    override fun onAccessibilityEvent(event: AccessibilityEvent?) { /* kullanılmaz */ }
    override fun onInterrupt() {}
}
