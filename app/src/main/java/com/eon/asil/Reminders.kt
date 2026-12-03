package com.eon.asil

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.AlarmClock
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject

/**
 * Aşil hatırlatmaları: telefonda saklanır (SharedPreferences), AlarmManager ile tam zamanında bildirim olarak gelir,
 * telefon yeniden başlayınca yeniden kurulur. Hiçbir hatırlatma sunucuya gitmez.
 */
object Reminders {
    private const val PREF = "asil_reminders"
    private const val KEY = "list"
    private const val CH = "asil_reminders"
    const val EXTRA_ID = "rid"
    const val EXTRA_KOMUT = "asil_komut"

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE)

    private fun load(ctx: Context): JSONArray = try { JSONArray(prefs(ctx).getString(KEY, "[]")) } catch (_: Exception) { JSONArray() }
    private fun store(ctx: Context, a: JSONArray) { prefs(ctx).edit().putString(KEY, a.toString()).apply() }

    /** Yeni hatırlatma; dönüş {"ok":true,"id":..,"at":..,"exact":bool} */
    fun add(ctx: Context, at: Long, text: String, tekrar: String = "", sabitId: String? = null): String {
        val now = System.currentTimeMillis()
        if (at < now - 60_000 || at > now + 400L * 86_400_000) return """{"ok":false,"error":"time"}"""
        val clean = text.trim().take(200)
        if (clean.isEmpty()) return """{"ok":false,"error":"text"}"""
        if (tekrar.isNotEmpty() && sonraki(at - 1, tekrar, 0) < 0) return """{"ok":false,"error":"tekrar"}"""
        val id = sabitId ?: (java.lang.Long.toString(now, 36) + (1000..9999).random())
        val a = load(ctx)
        if (a.length() >= 200) return """{"ok":false,"error":"full"}"""
        val o = JSONObject().put("id", id).put("at", at).put("text", clean)
        if (tekrar.isNotEmpty()) o.put("tekrar", tekrar)
        a.put(o)
        store(ctx, a)
        val exact = schedule(ctx, id, at)
        return JSONObject().put("ok", true).put("id", id).put("at", at).put("exact", exact).toString()
    }

    /** Gelecekteki hatırlatmalar, zamana göre sıralı */
    fun list(ctx: Context): String {
        val a = load(ctx); val out = mutableListOf<JSONObject>()
        for (i in 0 until a.length()) a.optJSONObject(i)?.let { out.add(it) }
        out.sortBy { it.optLong("at") }
        return JSONArray(out).toString()
    }

    /** Hatırlatmayı yeni zamana taşır (erteleme). Metin aynı kalır. */
    fun move(ctx: Context, id: String, at: Long): String {
        val a = load(ctx); var text: String? = null; var tekrar = ""
        for (i in 0 until a.length()) { val o = a.optJSONObject(i) ?: continue; if (o.optString("id") == id) { text = o.optString("text"); tekrar = o.optString("tekrar") } }
        val t = text ?: return """{"ok":false,"error":"yok"}"""
        cancel(ctx, id)
        return add(ctx, at, t, tekrar)
    }

    fun lastFired(ctx: Context): String {
        val p = ctx.getSharedPreferences("asil_reminders", Context.MODE_PRIVATE)
        return JSONObject().put("text", p.getString("son_metin", null) ?: JSONObject.NULL).put("at", p.getLong("son_zaman", 0)).toString()
    }

    fun cancel(ctx: Context, id: String): Boolean {
        val a = load(ctx); val keep = JSONArray(); var hit = false
        for (i in 0 until a.length()) { val o = a.optJSONObject(i) ?: continue; if (o.optString("id") == id) hit = true else keep.put(o) }
        if (hit) { store(ctx, keep); alarm(ctx).cancel(pending(ctx, id)) }
        return hit
    }

    /** Açılışta ve yeniden başlatmada: geçmiş olanları bildir, gelecektekileri yeniden kur */
    fun reschedule(ctx: Context) {
        val a = load(ctx); val now = System.currentTimeMillis()
        for (i in 0 until a.length()) {
            val o = a.optJSONObject(i) ?: continue
            val at = o.optLong("at")
            if (at <= now) fire(ctx, o.optString("id")) else schedule(ctx, o.optString("id"), at)
        }
    }

    fun fire(ctx: Context, id: String) {
        val a = load(ctx); val keep = JSONArray(); var item: JSONObject? = null
        for (i in 0 until a.length()) { val o = a.optJSONObject(i) ?: continue; if (o.optString("id") == id) item = o else keep.put(o) }
        store(ctx, keep)
        val kayit = item ?: return
        val text = kayit.optString("text")
        // Aşama 9: tekrarlayan hatırlatma / rutin → bir sonraki zamana aynı kimlikle yeniden kurulur
        val tekrar = kayit.optString("tekrar")
        val now = System.currentTimeMillis()
        if (tekrar.isNotEmpty()) {
            val sonra = sonraki(kayit.optLong("at"), tekrar, now)
            if (sonra > 0) add(ctx, sonra, text, tekrar, id)
            // Telefon kapalıyken kaçan rutin geç gelmesin (2 saatten eski özet anlamsız)
            if (now - kayit.optLong("at") > 2 * 3_600_000L) return
        }
        // "🔕" = süreli rahatsız etme bitti (Aşama 6): modu kapat, kısa bildirim ver
        if (text.startsWith("🔕")) {
            CihazKontrol.rahatsizEtme(ctx, false)
            notify(ctx, id, "Rahatsız etme modu kapandı; bildirimler yeniden açık.")
            return
        }
        // "10 dakika ertele" için son çalan hatırlatma (yalnız bu telefonda)
        ctx.getSharedPreferences("asil_reminders", Context.MODE_PRIVATE).edit()
            .putString("son_metin", text).putLong("son_zaman", System.currentTimeMillis()).apply()
        notify(ctx, id, text)
    }

    private fun alarm(ctx: Context) = ctx.getSystemService(AlarmManager::class.java)

    private fun pending(ctx: Context, id: String): PendingIntent =
        PendingIntent.getBroadcast(ctx, id.hashCode(), Intent(ctx, ReminderReceiver::class.java).putExtra(EXTRA_ID, id).setPackage(ctx.packageName),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    /** Tam zamanlı kurabildiyse true; izin yoksa birkaç dakika sapabilen kurulum (false) */
    private fun schedule(ctx: Context, id: String, at: Long): Boolean {
        val am = alarm(ctx); val pi = pending(ctx, id)
        val exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()
        try {
            if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        } catch (_: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi); return false
        }
        return exact
    }

    private fun notify(ctx: Context, id: String, text: String) {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        if (Build.VERSION.SDK_INT >= 26) {
            ctx.getSystemService(NotificationManager::class.java)
                .createNotificationChannel(NotificationChannel(CH, "Aşil hatırlatmaları", NotificationManager.IMPORTANCE_HIGH))
        }
        // "📨 komut" = zamanlı mesaj (Aşama 4.3): dokununca Aşil mesajı hazırlar
        val rutin = text.startsWith("🌅") || text.startsWith("🌙")
        val komut = if (text.startsWith("📨 ")) text.removePrefix("📨 ").trim() else if (rutin) text.drop(2).trim() else null
        val acIntent = Intent(ctx, ChatActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        if (komut != null) acIntent.putExtra(EXTRA_KOMUT, komut)
        val open = PendingIntent.getActivity(ctx, if (komut != null) id.hashCode() else 3, acIntent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val baslik = if (text.startsWith("🌅")) "Günaydın" else if (text.startsWith("🌙")) "Yarının özeti" else if (komut != null) "Mesaj zamanı" else "Aşil hatırlatıyor"
        val govde = if (rutin) gunOzeti(ctx, text.startsWith("🌙")) + " Dokun, ayrıntısını okuyayım."
                    else if (komut != null) "Dokun, Aşil hazırlasın: $komut" else text
        val n = NotificationCompat.Builder(ctx, CH)
            .setSmallIcon(R.drawable.ic_stat_asil)
            .setContentTitle(baslik)
            .setContentText(govde)
            .setStyle(NotificationCompat.BigTextStyle().bigText(govde))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setContentIntent(open)
            .build()
        try { NotificationManagerCompat.from(ctx).notify(id, 200, n) } catch (_: SecurityException) {}
    }

    /** Tekrar kuralına göre [at]'tan sonraki ilk zaman (> now); kural bozuksa -1. Saat dilimi telefonunki. */
    fun sonraki(at: Long, tekrar: String, now: Long): Long {
        val c = java.util.Calendar.getInstance(); c.timeInMillis = at
        val D = java.util.Calendar.DAY_OF_WEEK
        fun haftaSonu() = c.get(D) == java.util.Calendar.SATURDAY || c.get(D) == java.util.Calendar.SUNDAY
        var n = 0
        do {
            when {
                tekrar == "gunluk" -> c.add(java.util.Calendar.DAY_OF_MONTH, 1)
                tekrar == "haftaici" -> do c.add(java.util.Calendar.DAY_OF_MONTH, 1) while (haftaSonu())
                tekrar == "haftasonu" -> do c.add(java.util.Calendar.DAY_OF_MONTH, 1) while (!haftaSonu())
                tekrar == "haftalik" -> c.add(java.util.Calendar.DAY_OF_MONTH, 7)
                tekrar.startsWith("aylik:") -> {
                    val g = tekrar.removePrefix("aylik:").toIntOrNull() ?: return -1
                    if (g !in 1..31) return -1
                    c.set(java.util.Calendar.DAY_OF_MONTH, 1); c.add(java.util.Calendar.MONTH, 1)
                    c.set(java.util.Calendar.DAY_OF_MONTH, minOf(g, c.getActualMaximum(java.util.Calendar.DAY_OF_MONTH)))
                }
                else -> return -1
            }
        } while (c.timeInMillis <= now && ++n < 2000)
        return c.timeInMillis
    }

    /** Bildirimde görünen kısa özet (telefonda hazırlanır): bugünün / yarının etkinlikleri ve hatırlatmaları */
    private fun gunOzeti(ctx: Context, yarin: Boolean): String {
        val c = java.util.Calendar.getInstance()
        c.set(java.util.Calendar.HOUR_OF_DAY, 0); c.set(java.util.Calendar.MINUTE, 0); c.set(java.util.Calendar.SECOND, 0); c.set(java.util.Calendar.MILLISECOND, 0)
        if (yarin) c.add(java.util.Calendar.DAY_OF_MONTH, 1)
        val bas = c.timeInMillis; val bit = bas + 86_400_000L
        val gun = if (yarin) "Yarın" else "Bugün"
        val par = mutableListOf<String>()
        try {
            val r = JSONObject(PhoneActions(ctx).calendarEvents(bas, bit, "", 20))
            val l = r.optJSONArray("list")
            if (r.optBoolean("ok") && l != null) {
                if (l.length() == 0) par.add("takviminde bir şey yok")
                else {
                    val e = l.getJSONObject(0)
                    val saat = if (e.optBoolean("tumGun")) "gün boyu" else java.text.SimpleDateFormat("HH:mm", java.util.Locale("tr")).format(java.util.Date(e.optLong("bas")))
                    par.add("${l.length()} etkinliğin var; ilki $saat ${e.optString("baslik")}")
                }
            }
        } catch (_: Exception) {}
        var hn = 0; val a = load(ctx)
        for (i in 0 until a.length()) { val o = a.optJSONObject(i) ?: continue; val t = o.optString("text"); if (o.optLong("at") in bas until bit && !t.startsWith("🌅") && !t.startsWith("🌙")) hn++ }
        if (hn > 0) par.add("$hn hatırlatman var")
        return if (par.isEmpty()) "$gun için özetin hazır." else "$gun ${par.joinToString("; ")}."
    }

    /** Saat uygulamasında alarm kurar (arayüz açılmadan). */
    fun setAlarm(ctx: Context, hour: Int, minute: Int, label: String): String {
        if (hour !in 0..23 || minute !in 0..59) return """{"ok":false,"error":"time"}"""
        val i = Intent(AlarmClock.ACTION_SET_ALARM)
            .putExtra(AlarmClock.EXTRA_HOUR, hour).putExtra(AlarmClock.EXTRA_MINUTES, minute)
            .putExtra(AlarmClock.EXTRA_MESSAGE, label.take(60)).putExtra(AlarmClock.EXTRA_SKIP_UI, true)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return try { ctx.startActivity(i); """{"ok":true}""" } catch (_: Exception) { """{"ok":false,"error":"noapp"}""" }
    }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val id = intent.getStringExtra(Reminders.EXTRA_ID) ?: return
        Reminders.fire(ctx, id)
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) { Reminders.reschedule(ctx); try { Konumlar.yenidenKur(ctx) } catch (_: Exception) {} }
    }
}
