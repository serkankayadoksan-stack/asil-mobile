package com.eon.asil

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.location.Geofence
import com.google.android.gms.location.GeofencingEvent
import com.google.android.gms.location.GeofencingRequest
import com.google.android.gms.location.LocationServices
import org.json.JSONArray
import org.json.JSONObject

/**
 * Aşama 9.2 — Konuma göre hatırlatma ("eve gelince çöpü hatırlat", "ofisten çıkınca anahtarları hatırlat").
 * Yerler ("burası evim") ve hatırlatmalar yalnız bu telefonda saklanır; konum hiçbir sunucuya gönderilmez.
 * Android'in pil dostu bölge (geofence) servisi kullanılır: sürekli GPS açık tutulmaz.
 */
object Konumlar {
    private const val PREF = "asil_konum"
    private const val CH = "asil_reminders"
    private const val YARICAP = 150f

    private fun p(c: Context) = c.getSharedPreferences(PREF, Context.MODE_PRIVATE)
    private fun yerlerJson(c: Context) = try { JSONObject(p(c).getString("yerler", "{}")) } catch (_: Exception) { JSONObject() }
    private fun liste(c: Context) = try { JSONArray(p(c).getString("hatirlatmalar", "[]")) } catch (_: Exception) { JSONArray() }
    private fun listeYaz(c: Context, a: JSONArray) = p(c).edit().putString("hatirlatmalar", a.toString()).apply()

    fun yerKaydet(c: Context, ad: String, lat: Double, lon: Double, acc: Double): String {
        val a = ad.trim().lowercase(java.util.Locale("tr")).take(40)
        if (a.isEmpty() || lat !in -90.0..90.0 || lon !in -180.0..180.0) return """{"ok":false}"""
        val y = yerlerJson(c).put(a, JSONObject().put("lat", lat).put("lon", lon).put("acc", acc).put("zaman", System.currentTimeMillis()))
        p(c).edit().putString("yerler", y.toString()).apply()
        yenidenKur(c)   // bu yere bağlı hatırlatmalar yeni konumla kurulur
        return JSONObject().put("ok", true).put("ad", a).toString()
    }

    fun yerSil(c: Context, ad: String): Boolean {
        val y = yerlerJson(c); if (!y.has(ad)) return false
        y.remove(ad); p(c).edit().putString("yerler", y.toString()).apply(); return true
    }

    /** {"ev":{...},"ofis":{...}} — koordinat JS'e verilmez, yalnız adlar */
    fun yerler(c: Context): String {
        val y = yerlerJson(c); val a = JSONArray()
        y.keys().forEach { a.put(it) }
        return a.toString()
    }

    fun gmsVar(c: Context) = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(c) == ConnectionResult.SUCCESS
    fun konumIzni(c: Context) = ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
    fun arkaPlanIzni(c: Context) = Build.VERSION.SDK_INT < 29 ||
        ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED

    /** j: {"yer":"ev","yon":"giris|cikis","metin":"...","tekrar":bool} */
    fun ekle(c: Context, j: String): String {
        val o = try { JSONObject(j) } catch (_: Exception) { return """{"ok":false}""" }
        val yer = o.optString("yer"); val metin = o.optString("metin").trim().take(200)
        if (metin.isEmpty()) return """{"ok":false,"error":"metin"}"""
        if (!yerlerJson(c).has(yer)) return JSONObject().put("ok", false).put("yerYok", true).toString()
        if (!gmsVar(c)) return JSONObject().put("ok", false).put("gms", false).toString()
        val id = "k" + java.lang.Long.toString(System.currentTimeMillis(), 36)
        val h = JSONObject().put("id", id).put("yer", yer).put("yon", if (o.optString("yon") == "cikis") "cikis" else "giris")
            .put("metin", metin).put("tekrar", o.optBoolean("tekrar"))
        val a = liste(c); if (a.length() >= 50) return """{"ok":false,"error":"full"}"""
        a.put(h); listeYaz(c, a)
        val kuruldu = kur(c, h)
        return JSONObject().put("ok", true).put("id", id).put("izin", konumIzni(c)).put("arkaPlan", arkaPlanIzni(c)).put("kuruldu", kuruldu).toString()
    }

    fun hatirlatmalar(c: Context): String = liste(c).toString()

    fun sil(c: Context, id: String): Boolean {
        val a = liste(c); val k = JSONArray(); var var_ = false
        for (i in 0 until a.length()) { val o = a.optJSONObject(i) ?: continue; if (o.optString("id") == id) var_ = true else k.put(o) }
        if (var_) { listeYaz(c, k); try { LocationServices.getGeofencingClient(c).removeGeofences(listOf(id)) } catch (_: Exception) {} }
        return var_
    }

    /** Açılışta, yeniden başlatmada ve izin verilince: tüm bölgeler yeniden kurulur */
    fun yenidenKur(c: Context) {
        if (!gmsVar(c) || !konumIzni(c) || !arkaPlanIzni(c)) return
        val a = liste(c)
        for (i in 0 until a.length()) a.optJSONObject(i)?.let { kur(c, it) }
    }

    private fun bekleyen(c: Context): PendingIntent {
        val f = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
        return PendingIntent.getBroadcast(c, 77, Intent(c, KonumAlici::class.java).setPackage(c.packageName), f)
    }

    private fun kur(c: Context, h: JSONObject): Boolean {
        if (!konumIzni(c) || !arkaPlanIzni(c) || !gmsVar(c)) return false
        val y = yerlerJson(c).optJSONObject(h.optString("yer")) ?: return false
        val g = Geofence.Builder()
            .setRequestId(h.optString("id"))
            .setCircularRegion(y.optDouble("lat"), y.optDouble("lon"), maxOf(YARICAP, y.optDouble("acc", 0.0).toFloat().coerceAtMost(400f)))
            .setExpirationDuration(Geofence.NEVER_EXPIRE)
            .setTransitionTypes(if (h.optString("yon") == "cikis") Geofence.GEOFENCE_TRANSITION_EXIT else Geofence.GEOFENCE_TRANSITION_ENTER)
            .build()
        // İlk tetikleme yok: evdeyken "eve gelince" kurulursa hemen çalmaz, çıkıp gelince çalar
        val r = GeofencingRequest.Builder().setInitialTrigger(0).addGeofence(g).build()
        return try { LocationServices.getGeofencingClient(c).addGeofences(r, bekleyen(c)); true } catch (_: SecurityException) { false }
    }

    fun tetiklendi(c: Context, ids: List<String>) {
        val a = liste(c); val k = JSONArray()
        for (i in 0 until a.length()) {
            val o = a.optJSONObject(i) ?: continue
            if (o.optString("id") in ids) {
                bildir(c, o)
                if (o.optBoolean("tekrar")) k.put(o) else try { LocationServices.getGeofencingClient(c).removeGeofences(listOf(o.optString("id"))) } catch (_: Exception) {}
            } else k.put(o)
        }
        listeYaz(c, k)
    }

    private fun bildir(c: Context, o: JSONObject) {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        if (Build.VERSION.SDK_INT >= 26) c.getSystemService(NotificationManager::class.java)
            .createNotificationChannel(NotificationChannel(CH, "Aşil hatırlatmaları", NotificationManager.IMPORTANCE_HIGH))
        val ac = PendingIntent.getActivity(c, 3, Intent(c, ChatActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = NotificationCompat.Builder(c, CH)
            .setSmallIcon(R.drawable.ic_stat_asil)
            .setContentTitle("Aşil hatırlatıyor")
            .setContentText(o.optString("metin"))
            .setStyle(NotificationCompat.BigTextStyle().bigText(o.optString("metin")))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setAutoCancel(true).setContentIntent(ac).build()
        try { NotificationManagerCompat.from(c).notify(o.optString("id"), 201, n) } catch (_: SecurityException) {}
    }
}

class KonumAlici : BroadcastReceiver() {
    override fun onReceive(c: Context, intent: Intent) {
        val e = GeofencingEvent.fromIntent(intent) ?: return
        if (e.hasError()) return
        val ids = e.triggeringGeofences?.map { it.requestId } ?: return
        Konumlar.tetiklendi(c, ids)
    }
}
