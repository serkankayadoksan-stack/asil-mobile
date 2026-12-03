package com.eon.asil

import android.Manifest
import android.app.SearchManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.CalendarContract
import android.provider.CallLog
import android.provider.AlarmClock
import android.provider.ContactsContract
import android.provider.MediaStore
import android.provider.Telephony
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/** Telefon komutları. Hepsi JSON döner: {"ok":true,...} veya {"ok":false,"error":"..."} */
class PhoneActions(private val ctx: Context) {

    private val tr = Locale("tr", "TR")

    // ---------- Kontrol (eylem yapmadan) ----------
    /** Rehberde kişiyi bulur, aramaz. Aşil önce cevabını söylesin diye kullanılır. */
    fun findContact(target: String): String {
        val c = resolve(target) ?: return fail("Rehberde “$target” bulunamadı", candidates(target))
        return JSONObject().put("ok", true).put("name", c.name).put("number", c.number).toString()
    }

    /** Aşil Mobile: aynı adlı kişiler için puanlı aday listesi (4 = tam ad, 3 = ad/soyad, 2 = başı, 1 = içinde). Seçimi Aşil sorar. */
    fun findContacts(target: String): String {
        val arr = JSONArray()
        scored(target).take(6).forEach { (s, c) -> arr.put(JSONObject().put("name", c.name).put("number", c.number).put("score", s)) }
        return JSONObject().put("ok", arr.length() > 0).put("list", arr).toString()
    }

    /**
     * Çağrı geçmişi (yalnız okunur, hiçbir yere gönderilmez).
     * filter: hepsi | gelen | giden | cevapsiz ; since: bu zamandan sonrası (ms, 0 = sınırsız) ; who: ada/numaraya göre süz
     */
    fun callLog(filter: String, limit: Int, since: Long, who: String): String {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_CALL_LOG) != PackageManager.PERMISSION_GRANTED)
            return JSONObject().put("ok", false).put("izin", false).put("error", "Arama geçmişi izni yok").toString()
        val arr = JSONArray()
        val q = norm(who)
        val sec = StringBuilder(); val args = ArrayList<String>()
        if (since > 0) { sec.append(CallLog.Calls.DATE + " > ?"); args += since.toString() }
        when (filter) {
            "cevapsiz" -> { if (sec.isNotEmpty()) sec.append(" AND "); sec.append("(" + CallLog.Calls.TYPE + " = ? OR " + CallLog.Calls.TYPE + " = ?)"); args += CallLog.Calls.MISSED_TYPE.toString(); args += CallLog.Calls.REJECTED_TYPE.toString() }
            "gelen" -> { if (sec.isNotEmpty()) sec.append(" AND "); sec.append("(" + CallLog.Calls.TYPE + " = ? OR " + CallLog.Calls.TYPE + " = ? OR " + CallLog.Calls.TYPE + " = ?)"); args += CallLog.Calls.INCOMING_TYPE.toString(); args += CallLog.Calls.MISSED_TYPE.toString(); args += CallLog.Calls.REJECTED_TYPE.toString() }
            "giden" -> { if (sec.isNotEmpty()) sec.append(" AND "); sec.append(CallLog.Calls.TYPE + " = ?"); args += CallLog.Calls.OUTGOING_TYPE.toString() }
        }
        try {
            ctx.contentResolver.query(CallLog.Calls.CONTENT_URI,
                arrayOf(CallLog.Calls.NUMBER, CallLog.Calls.CACHED_NAME, CallLog.Calls.DATE, CallLog.Calls.TYPE, CallLog.Calls.DURATION),
                if (sec.isEmpty()) null else sec.toString(), if (args.isEmpty()) null else args.toTypedArray(), CallLog.Calls.DATE + " DESC")?.use { cur ->
                while (cur.moveToNext() && arr.length() < limit.coerceIn(1, 50)) {
                    val num = cur.getString(0) ?: ""
                    val name = cur.getString(1)
                    if (q.isNotBlank() && !(name != null && norm(name).split(' ').any { it.startsWith(q) || q.startsWith(it) && it.length >= 3 }) && !num.filter(Char::isDigit).endsWith(q.filter(Char::isDigit).ifBlank { "#" })) continue
                    val type = when (cur.getInt(3)) {
                        CallLog.Calls.OUTGOING_TYPE -> "giden"; CallLog.Calls.MISSED_TYPE -> "cevapsiz"; CallLog.Calls.REJECTED_TYPE -> "reddedilen"; else -> "gelen"
                    }
                    arr.put(JSONObject().put("name", name ?: JSONObject.NULL).put("number", num).put("time", cur.getLong(2)).put("type", type).put("duration", cur.getLong(4)))
                }
            }
        } catch (e: SecurityException) {
            return JSONObject().put("ok", false).put("izin", false).put("error", "Arama geçmişi izni yok").toString()
        }
        return JSONObject().put("ok", true).put("list", arr).toString()
    }

    /**
     * Gelen SMS'ler (yalnız okunur). since: ms (0 = sınırsız); who: ad/numara; query: metin içinde; unread: yalnız okunmamışlar.
     * Gönderenin adı rehberden bulunur (önbellekli). Banka/kurum SMS'lerinde gönderen başlığı (ör. "AKBANK") olduğu gibi kalır.
     */
    fun smsInbox(limit: Int, since: Long, who: String, query: String, unread: Boolean): String {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED)
            return JSONObject().put("ok", false).put("izin", false).put("error", "SMS izni yok").toString()
        val arr = JSONArray(); val q = norm(query); val w = norm(who); val adlar = HashMap<String, String?>()
        val sec = StringBuilder(); val args = ArrayList<String>()
        if (since > 0) { sec.append(Telephony.Sms.DATE + " > ?"); args += since.toString() }
        if (unread) { if (sec.isNotEmpty()) sec.append(" AND "); sec.append(Telephony.Sms.READ + " = 0") }
        try {
            ctx.contentResolver.query(Telephony.Sms.Inbox.CONTENT_URI, arrayOf(Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE, Telephony.Sms.READ),
                if (sec.isEmpty()) null else sec.toString(), if (args.isEmpty()) null else args.toTypedArray(), Telephony.Sms.DATE + " DESC")?.use { cur ->
                while (cur.moveToNext() && arr.length() < limit.coerceIn(1, 50)) {
                    val adres = cur.getString(0) ?: ""; val govde = cur.getString(1) ?: ""
                    val ad = adlar.getOrPut(adres) { kisiAdi(adres) }
                    if (w.isNotBlank() && !norm(ad ?: "").contains(w) && !norm(adres).contains(w)) continue
                    if (q.isNotBlank() && !norm(govde).contains(q)) continue
                    arr.put(JSONObject().put("kanal", "sms").put("kisi", ad ?: adres).put("sohbet", ad ?: adres).put("numara", adres)
                        .put("metin", govde).put("zaman", cur.getLong(2)).put("okunmamis", cur.getInt(3) == 0))
                }
            }
        } catch (e: SecurityException) {
            return JSONObject().put("ok", false).put("izin", false).put("error", "SMS izni yok").toString()
        }
        return JSONObject().put("ok", true).put("list", arr).toString()
    }

    private fun kisiAdi(numara: String): String? {
        if (numara.none(Char::isDigit) || ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) return null
        return try {
            ctx.contentResolver.query(Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(numara)),
                arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0) else null }
        } catch (e: Exception) { null }
    }

    // ---------- Aşama 5: takvim (okuma + onaylı taşıma / silme) ----------
    /** [since, until) aralığındaki etkinlikler (tekrarlananlar dahil, Instances). query: başlık/konum/açıklama içinde. */
    fun calendarEvents(since: Long, until: Long, query: String, limit: Int): String {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_CALENDAR) != PackageManager.PERMISSION_GRANTED)
            return JSONObject().put("ok", false).put("izin", false).put("error", "Takvim izni yok").toString()
        val arr = JSONArray(); val q = norm(query)
        val uri = CalendarContract.Instances.CONTENT_URI.buildUpon().also { android.content.ContentUris.appendId(it, since); android.content.ContentUris.appendId(it, until) }.build()
        try {
            ctx.contentResolver.query(uri, arrayOf(CalendarContract.Instances.EVENT_ID, CalendarContract.Instances.TITLE, CalendarContract.Instances.BEGIN,
                CalendarContract.Instances.END, CalendarContract.Instances.ALL_DAY, CalendarContract.Instances.EVENT_LOCATION, CalendarContract.Instances.DESCRIPTION),
                null, null, CalendarContract.Instances.BEGIN + " ASC")?.use { cur ->
                while (cur.moveToNext() && arr.length() < limit.coerceIn(1, 50)) {
                    val baslik = cur.getString(1) ?: "(başlıksız)"
                    val yer = cur.getString(5) ?: ""; val acik = cur.getString(6) ?: ""
                    val samanlik = norm("$baslik $yer $acik")
                    if (q.isNotBlank() && !q.split(' ').filter { it.length >= 2 }.all { samanlik.contains(it) }) continue
                    arr.put(JSONObject().put("id", cur.getLong(0)).put("baslik", baslik).put("bas", cur.getLong(2)).put("bit", cur.getLong(3))
                        .put("tumGun", cur.getInt(4) == 1).put("yer", yer))
                }
            }
        } catch (e: SecurityException) {
            return JSONObject().put("ok", false).put("izin", false).put("error", "Takvim izni yok").toString()
        }
        return JSONObject().put("ok", true).put("list", arr).toString()
    }

    /** Etkinliği yeni zamana taşır (süre korunur). Onayı Aşil önceden alır. */
    fun calendarMove(id: Long, newStart: Long): String {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.WRITE_CALENDAR) != PackageManager.PERMISSION_GRANTED)
            return JSONObject().put("ok", false).put("izin", false).toString()
        return try {
            val u = android.content.ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, id)
            var bas = 0L; var bit = 0L; var tz = java.util.TimeZone.getDefault().id
            ctx.contentResolver.query(u, arrayOf(CalendarContract.Events.DTSTART, CalendarContract.Events.DTEND, CalendarContract.Events.EVENT_TIMEZONE), null, null, null)?.use {
                if (it.moveToFirst()) { bas = it.getLong(0); bit = it.getLong(1); tz = it.getString(2) ?: tz }
            }
            val sure = if (bit > bas) bit - bas else 3_600_000L
            val v = android.content.ContentValues().apply {
                put(CalendarContract.Events.DTSTART, newStart); put(CalendarContract.Events.DTEND, newStart + sure); put(CalendarContract.Events.EVENT_TIMEZONE, tz)
            }
            val n = ctx.contentResolver.update(u, v, null, null)
            JSONObject().put("ok", n > 0).toString()
        } catch (e: Exception) { JSONObject().put("ok", false).put("error", e.message ?: "hata").toString() }
    }

    /** Etkinliği siler. Onayı Aşil önceden alır. */
    fun calendarDelete(id: Long): String {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.WRITE_CALENDAR) != PackageManager.PERMISSION_GRANTED)
            return JSONObject().put("ok", false).put("izin", false).toString()
        return try {
            val n = ctx.contentResolver.delete(android.content.ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, id), null, null)
            JSONObject().put("ok", n > 0).toString()
        } catch (e: Exception) { JSONObject().put("ok", false).put("error", e.message ?: "hata").toString() }
    }

    /** Etkinliği takvim uygulamasında açar */
    fun calendarOpen(id: Long): String =
        launch(Intent(Intent.ACTION_VIEW, android.content.ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, id)), JSONObject())

    // ---------- Aşama 8: bulunan dosyayı aç / paylaş / WhatsApp'ta kişiye gönder ----------
    fun openFile(uri: String): String {
        val u = Uri.parse(uri)
        val mime = try { ctx.contentResolver.getType(u) } catch (e: Exception) { null } ?: "*/*"
        val i = Intent(Intent.ACTION_VIEW).setDataAndType(u, mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        return launch(Intent.createChooser(i, "Aç").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), JSONObject())
    }
    /** number boşsa paylaşma menüsü; doluysa WhatsApp'ta o kişinin sohbeti dosya ekli açılır (göndere kullanıcı basar). */
    fun shareFile(uri: String, number: String): String {
        val u = Uri.parse(uri)
        val mime = try { ctx.contentResolver.getType(u) } catch (e: Exception) { null } ?: "*/*"
        val i = Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        if (number.isBlank()) return launch(Intent.createChooser(i, "Paylaş").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), JSONObject())
        var d = number.filter(Char::isDigit)
        if (d.startsWith("0")) d = "90" + d.drop(1) else if (d.length == 10) d = "90$d"
        val wp = Intent(i).setPackage("com.whatsapp").putExtra("jid", "$d@s.whatsapp.net")
        val r = JSONObject(launch(wp, JSONObject()))
        if (r.optBoolean("ok")) return r.toString()
        return launch(Intent(i).setPackage("com.whatsapp.w4b").putExtra("jid", "$d@s.whatsapp.net"), JSONObject())
    }

    // ---------- Aşama 5: alarm (saat uygulaması) ----------
    fun showAlarms(): String = launch(Intent(AlarmClock.ACTION_SHOW_ALARMS), JSONObject())
    /** Saat uygulamasındaki alarmı kapatır (saat+dakika ile ya da "sonraki"). Saat uygulaması onay ekranı gösterebilir. */
    fun dismissAlarm(hour: Int, minute: Int): String {
        val i = Intent(AlarmClock.ACTION_DISMISS_ALARM)
        if (hour >= 0) i.putExtra(AlarmClock.EXTRA_ALARM_SEARCH_MODE, AlarmClock.ALARM_SEARCH_MODE_TIME).putExtra(AlarmClock.EXTRA_HOUR, hour).putExtra(AlarmClock.EXTRA_MINUTES, minute.coerceAtLeast(0))
        else i.putExtra(AlarmClock.EXTRA_ALARM_SEARCH_MODE, AlarmClock.ALARM_SEARCH_MODE_NEXT)
        return launch(i, JSONObject())
    }

    /** Rehbere kişi ekleme ekranını doldurup açar; kaydetmeye kullanıcı dokunur (yazma izni gerekmez). */
    fun addContact(name: String, number: String): String {
        val i = Intent(ContactsContract.Intents.Insert.ACTION).setType(ContactsContract.RawContacts.CONTENT_TYPE)
            .putExtra(ContactsContract.Intents.Insert.NAME, name)
            .putExtra(ContactsContract.Intents.Insert.PHONE, number)
        return launch(i, JSONObject().put("name", name).put("number", number))
    }

    /** Uygulamayı bulur, açmaz. */
    fun findApp(name: String): String {
        val best = bestApp(name) ?: return fail("“$name” adında uygulama bulunamadı")
        return JSONObject().put("ok", true).put("app", best.second).put("package", best.third).toString()
    }

    // ---------- Arama ----------
    fun call(target: String): String {
        val c = resolve(target) ?: return fail("Rehberde “$target” bulunamadı", candidates(target))
        val canCall = ContextCompat.checkSelfPermission(ctx, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED
        val i = Intent(if (canCall) Intent.ACTION_CALL else Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(c.number)))
        return launch(i, JSONObject().put("name", c.name).put("number", c.number).put("direct", canCall))
    }

    // ---------- WhatsApp ----------
    fun whatsapp(target: String, text: String): String {
        if (target.isBlank()) {
            // Kişi belirtilmediyse: mesajı hazırla, WhatsApp'ta kişi seçtir
            val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
            for (pkg in WA_PACKAGES) if (installed(pkg)) return launch(Intent(send).setPackage(pkg), JSONObject())
            return fail("WhatsApp yüklü değil")
        }
        val c = resolve(target) ?: return fail("Rehberde “$target” bulunamadı", candidates(target))
        val phone = intl(c.number)
        val uri = Uri.parse("https://api.whatsapp.com/send?phone=$phone&text=" + Uri.encode(text))
        val extra = JSONObject().put("name", c.name).put("number", phone)
        for (pkg in WA_PACKAGES) if (installed(pkg)) return launch(Intent(Intent.ACTION_VIEW, uri).setPackage(pkg), extra)
        return launch(Intent(Intent.ACTION_VIEW, uri), extra)
    }

    // ---------- Uygulama açma ----------
    fun openApp(name: String): String {
        val best = bestApp(name) ?: return fail("“$name” adında uygulama bulunamadı")
        val i = ctx.packageManager.getLaunchIntentForPackage(best.third) ?: return fail("Uygulama açılamadı")
        return launch(i, JSONObject().put("app", best.second).put("package", best.third))
    }

    private fun bestApp(name: String): Triple<Int, String, String>? {
        val q = norm(name)
        if (q.isBlank()) return null
        val pm = ctx.packageManager
        val apps = pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
        val scored = apps.mapNotNull { ri ->
            val label = ri.loadLabel(pm).toString()
            val n = norm(label)
            val s = when {
                n == q -> 3
                n.startsWith(q) || n.split(' ').any { it.startsWith(q) } -> 2
                n.contains(q) -> 1
                else -> 0
            }
            if (s > 0) Triple(s, label, ri.activityInfo.packageName) else null
        }.sortedByDescending { it.first }
        return scored.firstOrNull()
    }

    // ---------- Rota ----------
    fun route(destination: String): String {
        val nav = Intent(Intent.ACTION_VIEW, Uri.parse("google.navigation:q=" + Uri.encode(destination)))
            .setPackage("com.google.android.apps.maps")
        if (installed("com.google.android.apps.maps")) return launch(nav, JSONObject().put("destination", destination))
        return launch(Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=" + Uri.encode(destination))), JSONObject().put("destination", destination))
    }

    // ---------- Müzik (YouTube Müzik) ----------
    fun music(query: String): String {
        val ytm = "com.google.android.apps.youtube.music"
        if (installed(ytm)) {
            val i = Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH)
                .setPackage(ytm)
                .putExtra(SearchManager.QUERY, query)
                .putExtra(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/*")
            val r = launch(i, JSONObject().put("query", query))
            if (JSONObject(r).optBoolean("ok")) return r
            return launch(Intent(Intent.ACTION_VIEW, Uri.parse("https://music.youtube.com/search?q=" + Uri.encode(query))).setPackage(ytm),
                JSONObject().put("query", query))
        }
        return launch(Intent(Intent.ACTION_VIEW, Uri.parse("https://music.youtube.com/search?q=" + Uri.encode(query))), JSONObject().put("query", query))
    }

    fun openUrl(url: String): String = launch(Intent(Intent.ACTION_VIEW, Uri.parse(url)), JSONObject().put("url", url))

    // ---------- Rehber ----------
    data class Contact(val name: String, val number: String)

    private fun isNumber(s: String) = s.replace(Regex("[\\s+\\-()]"), "").let { it.length >= 3 && it.all(Char::isDigit) }

    private fun resolve(target: String): Contact? {
        if (isNumber(target)) return Contact(target, target.replace(Regex("[\\s\\-()]"), ""))
        return search(target).firstOrNull()
    }

    private fun candidates(target: String): JSONArray =
        JSONArray().apply { search(target).take(5).forEach { put(JSONObject().put("name", it.name).put("number", it.number)) } }

    private fun search(target: String): List<Contact> = scored(target).map { it.second }

    private fun scored(target: String): List<Pair<Int, Contact>> {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) return emptyList()
        val q = norm(target)
        if (q.isBlank()) return emptyList()
        val out = mutableListOf<Pair<Int, Contact>>()
        val seen = HashSet<String>()
        ctx.contentResolver.query(
            ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
            arrayOf(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER),
            null, null, null
        )?.use { cur ->
            while (cur.moveToNext()) {
                val name = cur.getString(0) ?: continue
                val num = cur.getString(1) ?: continue
                val n = norm(name)
                val s = when {
                    n == q -> 4
                    n.startsWith("$q ") || n.startsWith(q) -> 3
                    n.split(' ').any { it == q } -> 3
                    n.split(' ').any { it.startsWith(q) } -> 2
                    n.contains(q) -> 1
                    else -> 0
                }
                if (s > 0 && seen.add(name + num.filter(Char::isDigit))) out += s to Contact(name, num)
            }
        }
        return out.sortedByDescending { it.first }
    }

    // ---------- Yardımcılar ----------
    private fun norm(s: String) = s.lowercase(tr)
        .replace('ç', 'c').replace('ğ', 'g').replace('ı', 'i').replace('ö', 'o').replace('ş', 's').replace('ü', 'u')
        .replace("̇", "")
        .replace(Regex("[^a-z0-9 ]"), " ").replace(Regex("\\s+"), " ").trim()

    /** 0532... / 532... / +90532... → 90532... */
    private fun intl(number: String): String {
        val d = number.filter(Char::isDigit)
        return when {
            d.startsWith("90") && d.length == 12 -> d
            d.startsWith("0") && d.length == 11 -> "9$d"
            d.length == 10 && d.startsWith("5") -> "90$d"
            else -> d
        }
    }

    private fun installed(pkg: String) = try { ctx.packageManager.getPackageInfo(pkg, 0); true } catch (e: Exception) { false }

    private fun launch(i: Intent, extra: JSONObject): String = try {
        ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        extra.put("ok", true).toString()
    } catch (e: Exception) {
        fail(e.message ?: "Açılamadı")
    }

    private fun fail(msg: String, candidates: JSONArray? = null) =
        JSONObject().put("ok", false).put("error", msg).apply { if (candidates != null && candidates.length() > 0) put("candidates", candidates) }.toString()

    companion object {
        private val WA_PACKAGES = listOf("com.whatsapp", "com.whatsapp.w4b")
    }
}
