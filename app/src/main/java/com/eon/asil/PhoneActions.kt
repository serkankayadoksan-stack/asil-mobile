package com.eon.asil

import android.Manifest
import android.app.SearchManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import android.provider.MediaStore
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

    private fun search(target: String): List<Contact> {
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
        return out.sortedByDescending { it.first }.map { it.second }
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
