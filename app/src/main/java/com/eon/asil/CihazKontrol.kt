package com.eon.asil

import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.net.Uri
import android.os.BatteryManager
import android.os.Environment
import android.os.StatFs
import android.provider.MediaStore
import android.provider.Settings
import android.view.KeyEvent
import org.json.JSONObject

/**
 * Aşama 6 — telefon kontrolü. Hepsi telefonda; hiçbir veri dışarı gitmez.
 * Parlaklık ve rahatsız etme, kullanıcının ayrıca açtığı özel izinlere bağlıdır (yoksa ayar ekranı açılır).
 */
object CihazKontrol {

    // ---------------- Durum: pil + depolama + bellek ----------------
    fun durum(ctx: Context): String {
        val o = JSONObject()
        val bm = ctx.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager
        val b = ctx.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val seviye = bm?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY) ?: -1
        val durum = b?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val sarjda = durum == BatteryManager.BATTERY_STATUS_CHARGING || durum == BatteryManager.BATTERY_STATUS_FULL
        val tak = b?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0
        o.put("pil", seviye).put("sarjda", sarjda).put("dolu", durum == BatteryManager.BATTERY_STATUS_FULL)
            .put("kablosuz", tak == BatteryManager.BATTERY_PLUGGED_WIRELESS)
            .put("sicaklik", (b?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0) / 10.0)
        if (android.os.Build.VERSION.SDK_INT >= 28 && sarjda) { val k = bm?.computeChargeTimeRemaining() ?: -1L; if (k > 0) o.put("dolumaKalanMs", k) }
        val pm = ctx.getSystemService(Context.POWER_SERVICE) as? android.os.PowerManager
        o.put("tasarruf", pm?.isPowerSaveMode == true)
        try {
            val st = StatFs(Environment.getDataDirectory().path)
            o.put("depoToplam", st.totalBytes).put("depoBos", st.availableBytes)
        } catch (_: Exception) { }
        val am = ctx.getSystemService(Context.ACTIVITY_SERVICE) as? android.app.ActivityManager
        val mi = android.app.ActivityManager.MemoryInfo(); am?.getMemoryInfo(mi)
        o.put("ramToplam", mi.totalMem).put("ramBos", mi.availMem)
        return o.put("ok", true).toString()
    }

    // ---------------- Parlaklık (WRITE_SETTINGS) ----------------
    /** mod: seviye (deger 0-100) | artir | azalt | en_yuksek | en_dusuk | otomatik_ac | otomatik_kapat */
    fun parlaklik(ctx: Context, mod: String, deger: Int): String {
        if (!Settings.System.canWrite(ctx)) return JSONObject().put("ok", false).put("izin", false).toString()
        val cr = ctx.contentResolver
        return try {
            when (mod) {
                "otomatik_ac" -> Settings.System.putInt(cr, Settings.System.SCREEN_BRIGHTNESS_MODE, Settings.System.SCREEN_BRIGHTNESS_MODE_AUTOMATIC)
                "otomatik_kapat" -> Settings.System.putInt(cr, Settings.System.SCREEN_BRIGHTNESS_MODE, Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL)
                else -> {
                    Settings.System.putInt(cr, Settings.System.SCREEN_BRIGHTNESS_MODE, Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL)
                    val simdi = Settings.System.getInt(cr, Settings.System.SCREEN_BRIGHTNESS, 128) * 100 / 255
                    val yuzde = when (mod) {
                        "artir" -> simdi + 20; "azalt" -> simdi - 20; "en_yuksek" -> 100; "en_dusuk" -> 3; else -> deger
                    }.coerceIn(1, 100)
                    Settings.System.putInt(cr, Settings.System.SCREEN_BRIGHTNESS, yuzde * 255 / 100)
                    return JSONObject().put("ok", true).put("yuzde", yuzde).toString()
                }
            }
            JSONObject().put("ok", true).toString()
        } catch (e: Exception) { JSONObject().put("ok", false).put("error", e.message ?: "hata").toString() }
    }

    // ---------------- Rahatsız etme (ACCESS_NOTIFICATION_POLICY) ----------------
    fun rahatsizEtme(ctx: Context, ac: Boolean): String {
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (!nm.isNotificationPolicyAccessGranted) return JSONObject().put("ok", false).put("izin", false).toString()
        return try {
            nm.setInterruptionFilter(if (ac) NotificationManager.INTERRUPTION_FILTER_PRIORITY else NotificationManager.INTERRUPTION_FILTER_ALL)
            JSONObject().put("ok", true).toString()
        } catch (e: Exception) { JSONObject().put("ok", false).put("error", e.message ?: "hata").toString() }
    }

    // ---------------- Müzik: medya tuşları + çalan şarkı ----------------
    /** tus: oynat | duraklat | oynat_duraklat | sonraki | onceki | dur */
    fun medyaTusu(ctx: Context, tus: String): String {
        val kod = when (tus) {
            "oynat" -> KeyEvent.KEYCODE_MEDIA_PLAY; "duraklat" -> KeyEvent.KEYCODE_MEDIA_PAUSE; "sonraki" -> KeyEvent.KEYCODE_MEDIA_NEXT
            "onceki" -> KeyEvent.KEYCODE_MEDIA_PREVIOUS; "dur" -> KeyEvent.KEYCODE_MEDIA_STOP; else -> KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE
        }
        val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, kod))
        am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, kod))
        return JSONObject().put("ok", true).put("caliyordu", am.isMusicActive).toString()
    }

    /** Çalan şarkı (bildirim erişimi açıksa medya oturumundan). */
    fun calanSarki(ctx: Context): String {
        val o = JSONObject()
        if (!com.eon.asil.telefon.BildirimDinleyici.erisimVarMi(ctx)) return o.put("ok", false).put("erisim", false).toString()
        return try {
            val msm = ctx.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
            val oturumlar = msm.getActiveSessions(ComponentName(ctx, com.eon.asil.telefon.BildirimDinleyici::class.java))
            val c = oturumlar.firstOrNull { it.playbackState?.state == PlaybackState.STATE_PLAYING } ?: oturumlar.firstOrNull()
            if (c == null) return o.put("ok", true).put("yok", true).toString()
            val md = c.metadata
            o.put("ok", true).put("baslik", md?.getString(MediaMetadata.METADATA_KEY_TITLE) ?: JSONObject.NULL)
                .put("sanatci", md?.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: md?.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST) ?: JSONObject.NULL)
                .put("uygulama", try { ctx.packageManager.getApplicationLabel(ctx.packageManager.getApplicationInfo(c.packageName, 0)).toString() } catch (_: Exception) { c.packageName })
                .put("caliyor", c.playbackState?.state == PlaybackState.STATE_PLAYING).toString()
        } catch (e: SecurityException) { o.put("ok", false).put("erisim", false).toString() }
    }

    // ---------------- Kamera ----------------
    /** mod: foto | selfie | video. Kamera uygulaması açılır; çekime kullanıcı basar. */
    fun kamera(ctx: Context, mod: String): Intent {
        val i = Intent(if (mod == "video") MediaStore.INTENT_ACTION_VIDEO_CAMERA else MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA)
        if (mod == "selfie") {
            // Üreticiye göre değişen ön kamera ipuçları (Xiaomi dahil); desteklemeyen uygulama arka kamerayla açılır
            i.putExtra("android.intent.extras.CAMERA_FACING", 1).putExtra("android.intent.extras.LENS_FACING_FRONT", 1)
                .putExtra("android.intent.extra.USE_FRONT_CAMERA", true).putExtra("camerafacing", "front")
        }
        return i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }

    // ---------------- İzin / ayar ekranları ----------------
    fun ayarEkrani(ctx: Context, ad: String): Intent = when (ad) {
        "parlaklik_izni" -> Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS, Uri.parse("package:" + ctx.packageName))
        "rahatsiz_izni" -> Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)
        "erisilebilirlik" -> Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
        "pil" -> Intent(Intent.ACTION_POWER_USAGE_SUMMARY)
        "depolama" -> Intent(Settings.ACTION_INTERNAL_STORAGE_SETTINGS)
        else -> Intent(Settings.ACTION_SETTINGS)
    }.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
}
