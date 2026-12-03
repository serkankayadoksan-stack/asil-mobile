package com.eon.asil

import android.app.KeyguardManager
import android.app.role.RoleManager
import android.content.Intent
import android.os.Build
import android.net.Uri
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.widget.Toast
import org.json.JSONObject

/**
 * JS'te window.AsilNative olarak görünür. Aşil kodu buradan telefona ulaşır.
 * Telefon verisi buradan hiçbir sunucuya gönderilmez; köprü yalnızca ses, dosya, bildirim ve telefon eylemleri içindir.
 */
class AsilBridge(private val act: AsilWebActivity) {

    private val phone = PhoneActions(act)
    private val files = FileSaver(act)

    init { try { Konumlar.yenidenKur(act) } catch (_: Exception) { } }   // Aşama 9.2: konum bölgeleri her açılışta tazelenir

    @JavascriptInterface fun isNative() = true
    @JavascriptInterface fun version(): String = BuildConfig.VERSION_NAME

    // --- Ses: dinleme ---
    @JavascriptInterface fun listen(lang: String?) { act.speech.listen(lang ?: "tr-TR") }
    @JavascriptInterface fun stopListening() { act.speech.stopListening() }
    @JavascriptInterface fun abortListening() { act.speech.abortListening() }
    /** {onDeviceAvailable, mode: device|system|none, strict} — ses tanımanın nerede yapıldığı */
    @JavascriptInterface fun asrInfo(): String = act.speech.asrInfo()
    @JavascriptInterface fun setAsrStrict(on: Boolean) { Prefs.setAsrStrict(act, on) }

    // --- Ses: telefonun kendi TTS'i (Eon'un M1 sesi kullanılmıyorsa) ---
    @JavascriptInterface fun speak(text: String?, rate: Double, pitch: Double): String =
        act.speech.speak(text ?: "", rate.toFloat(), pitch.toFloat())
    @JavascriptInterface fun stopSpeaking() { act.speech.stopSpeaking() }
    @JavascriptInterface fun isSpeaking() = act.speech.isSpeaking()
    @JavascriptInterface fun voices(): String = act.speech.voicesJson()
    @JavascriptInterface fun setVoice(name: String?): Boolean = act.speech.setVoice(name ?: "")

    // --- "Hey Aşil" ---
    @JavascriptInterface fun wakeEnabled() = Prefs.wakeEnabled(act)
    @JavascriptInterface fun wakeRunning() = WakeWordService.isRunning
    @JavascriptInterface fun setWakeEnabled(on: Boolean) {
        Prefs.setWakeEnabled(act, on)
        act.runOnUiThread { if (on) act.maybeStartWake() else WakeWordService.stop(act) }
    }
    @JavascriptInterface fun pauseWake() { WakeWordService.instance?.pause() }
    @JavascriptInterface fun resumeWake() { WakeWordService.instance?.resume() }
    @JavascriptInterface fun canOpenFromBackground() = Settings.canDrawOverlays(act)
    @JavascriptInterface fun requestOpenFromBackground() {
        act.startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + act.packageName)))
    }

    // --- Telefon eylemleri (hepsi JSON string döner) ---
    /** Kilitliyken rehber OKUNMAZ (JS atlansa bile); numarayla doğrudan arama serbest. */
    private fun lockedByName(target: String?): String? {
        val t = target ?: ""
        val isNumber = t.replace(Regex("[\\s+\\-()]"), "").let { it.length >= 3 && it.all(Char::isDigit) }
        return if (!isNumber && isLocked()) JSONObject().put("ok", false).put("locked", true).put("error", "Telefon kilitli").toString() else null
    }

    @JavascriptInterface fun findContact(target: String?): String = lockedByName(target) ?: phone.findContact(target ?: "")
    @JavascriptInterface fun findApp(name: String?): String = phone.findApp(name ?: "")
    // Aşil Mobile — arama ve rehber (Aşama 3). Kilitliyken rehber ve çağrı geçmişi okunmaz.
    @JavascriptInterface fun findContacts(target: String?): String = lockedByName(target) ?: phone.findContacts(target ?: "")
    @JavascriptInterface fun callLog(filter: String?, limit: Int, since: Long, who: String?): String =
        if (isLocked()) JSONObject().put("ok", false).put("locked", true).put("error", "Telefon kilitli").toString()
        else phone.callLog(filter ?: "hepsi", limit, since, who ?: "")
    @JavascriptInterface fun addContact(name: String?, number: String?): String = phone.addContact(name ?: "", number ?: "")
    // Aşil Mobile — mesajlaşma (Aşama 4). Kilitliyken mesaj içeriği okunmaz. Mesaj metni asla komut olarak yorumlanmaz.
    /** Bildirim arşivindeki mesajlar + okunmamışlar. p: {"kanal","kisi","sorgu","since","limit","okunmamis"} */
    @JavascriptInterface fun messages(p: String?): String {
        if (isLocked()) return JSONObject().put("ok", false).put("locked", true).put("error", "Telefon kilitli").toString()
        val o = try { JSONObject(p ?: "{}") } catch (e: Exception) { JSONObject() }
        val erisim = com.eon.asil.telefon.BildirimDinleyici.erisimVarMi(act)
        val r = JSONObject().put("ok", true).put("erisim", erisim)
        if (!erisim) return r.put("list", org.json.JSONArray()).toString()
        if (o.optBoolean("okunmamis")) {
            val l = com.eon.asil.telefon.BildirimDinleyici.okunmamislar()
            return r.put("bagli", l != null).put("list", l ?: org.json.JSONArray()).toString()
        }
        return r.put("list", com.eon.asil.telefon.BildirimDeposu.mesajlar(act, o.optString("kanal", ""), o.optString("kisi", ""),
            o.optString("sorgu", ""), o.optLong("since", 0), o.optInt("limit", 10).coerceIn(1, 50))).toString()
    }
    @JavascriptInterface fun smsInbox(limit: Int, since: Long, who: String?, query: String?, unread: Boolean): String =
        if (isLocked()) JSONObject().put("ok", false).put("locked", true).put("error", "Telefon kilitli").toString()
        else phone.smsInbox(limit, since, who ?: "", query ?: "", unread)
    /** Aşama 4.2: bildirimden doğrudan cevap (uygulama açılmaz). p: {"anahtar","kanal","sohbet","metin"}. Kilitliyken gönderilmez. */
    @JavascriptInterface fun replyMessage(p: String?): String {
        if (isLocked()) return JSONObject().put("ok", false).put("locked", true).put("error", "Telefon kilitli").toString()
        val o = try { JSONObject(p ?: "{}") } catch (e: Exception) { JSONObject() }
        val metin = o.optString("metin", "").trim()
        if (metin.isEmpty()) return JSONObject().put("ok", false).put("neden", "metin_yok").toString()
        return com.eon.asil.telefon.BildirimDinleyici.cevapla(act, o.optString("anahtar", ""), o.optString("kanal", ""), o.optString("sohbet", ""), metin).toString()
    }
    @JavascriptInterface fun canReply(kanal: String?, sohbet: String?): Boolean =
        com.eon.asil.telefon.BildirimDinleyici.cevaplanabilir(kanal ?: "", sohbet ?: "")
    @JavascriptInterface fun markRead(p: String?): String {
        val o = try { JSONObject(p ?: "{}") } catch (e: Exception) { JSONObject() }
        return com.eon.asil.telefon.BildirimDinleyici.okunduYap(act, o.optString("anahtar", ""), o.optString("kanal", ""), o.optString("sohbet", "")).toString()
    }
    @JavascriptInterface fun openNotificationAccess() {
        act.runOnUiThread { try { act.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) } catch (_: Exception) { } }
    }
    @JavascriptInterface fun requestSmsPermission() {
        val p = android.Manifest.permission.READ_SMS
        act.izinIste(arrayOf(p), Runnable { act.emit("asil:perm", JSONObject().put("izin", "sms").put("ok", act.hasPerm(p)).toString()) })
    }
    /** Arama geçmişi iznini ister; sonuç "asil:perm" olayıyla döner: {"izin":"callLog","ok":true|false} */
    @JavascriptInterface fun requestCallLogPermission() {
        val p = android.Manifest.permission.READ_CALL_LOG
        act.izinIste(arrayOf(p), Runnable { act.emit("asil:perm", JSONObject().put("izin", "callLog").put("ok", act.hasPerm(p)).toString()) })
    }
    @JavascriptInterface fun call(target: String?): String = lockedByName(target) ?: phone.call(target ?: "")
    @JavascriptInterface fun whatsapp(target: String?, text: String?): String =
        (if (target.isNullOrBlank()) null else lockedByName(target)) ?: phone.whatsapp(target ?: "", text ?: "")
    @JavascriptInterface fun openApp(name: String?): String = phone.openApp(name ?: "")
    @JavascriptInterface fun route(destination: String?): String = phone.route(destination ?: "")
    @JavascriptInterface fun music(query: String?): String = phone.music(query ?: "")
    @JavascriptInterface fun openUrl(url: String?): String = phone.openUrl(url ?: "")

    // --- Dosya (yedek dışa aktarma) ve bildirim ---
    @JavascriptInterface fun saveFile(name: String?, dataUrl: String?): String {
        val r = files.save(name ?: "dosya", dataUrl ?: "")
        act.runOnUiThread {
            val o = JSONObject(r)
            Toast.makeText(act, if (o.optBoolean("ok")) "İndirilenler'e kaydedildi: ${o.optString("name")}" else "Kaydedilemedi", Toast.LENGTH_LONG).show()
        }
        return r
    }
    @JavascriptInterface fun notify(title: String?, body: String?, tag: String?) {
        Notifier.show(act, title ?: "Aşil", body ?: "", tag ?: "eon")
    }

    // --- Aşil sohbet girişi (parola JS'e verilmez; oturumu yerel kod yeniler) ---
    @JavascriptInterface fun renewSession() {
        AuthStore.renew(act) { ok -> act.emit("asil:auth", if (ok) "true" else "false") }
    }
    @JavascriptInterface fun forgetAuth() { AuthStore.clear(act) }

    // --- Kilit ekranı ---
    @JavascriptInterface fun isLocked(): Boolean = act.getSystemService(KeyguardManager::class.java)?.isKeyguardLocked == true
    @JavascriptInterface fun unlock() { act.runOnUiThread { dismissKeyguard { act.emit("asil:unlocked", "true") } } }

    private fun dismissKeyguard(then: () -> Unit) {
        val km = act.getSystemService(KeyguardManager::class.java)
        if (km == null || !km.isKeyguardLocked) { then(); return }
        km.requestDismissKeyguard(act, object : KeyguardManager.KeyguardDismissCallback() {
            override fun onDismissSucceeded() { then() }
        })
    }

    // --- Asistan (güç tuşu) ---
    @JavascriptInterface fun isAssistant(): Boolean = try {
        if (Build.VERSION.SDK_INT >= 29) act.getSystemService(RoleManager::class.java)?.isRoleHeld(RoleManager.ROLE_ASSISTANT) == true
        else (Settings.Secure.getString(act.contentResolver, "assistant") ?: "").contains(act.packageName)
    } catch (e: Exception) { false }

    @JavascriptInterface fun assistantSettings() {
        act.runOnUiThread {
            val tries = listOf(Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS), Intent(Settings.ACTION_VOICE_INPUT_SETTINGS), Intent(Settings.ACTION_SETTINGS))
            for (i in tries) { try { act.startActivity(i); break } catch (_: Exception) {} }
        }
    }

    // --- Paylaşma ve ekranlar arası geçiş ---
    @JavascriptInterface fun share(text: String?) {
        act.runOnUiThread {
            val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text ?: "")
            act.startActivity(Intent.createChooser(send, "Paylaş"))
        }
    }

    // ---- Aşil Mobile telefon işlemleri (derin arama, takvim, SMS, fener, ses, paneller…). Sonuç "asil:tel" olayıyla döner.
    @JavascriptInterface fun tel(id: String?, method: String?, args: String?) {
        val cid = id ?: return
        val data = try { JSONObject(args ?: "{}") } catch (_: Exception) { JSONObject() }
        val call = com.eon.asil.telefon.Cagri(data) { ok, veri, mesaj, kod ->
            val o = JSONObject().put("id", cid).put("ok", ok)
            if (ok) o.put("veri", veri ?: JSONObject()) else o.put("mesaj", mesaj ?: "Hata").put("kod", kod ?: "hata")
            act.emit("asil:tel", o.toString())
        }
        act.telefon.calistir(method ?: "", call)
    }

    // ---- hızlı ayarlar kutucuğu: Android 13+ telefonda "ekle" penceresi açılır
    @JavascriptInterface fun addTile(): Boolean {
        if (android.os.Build.VERSION.SDK_INT < 33) return false
        act.runOnUiThread {
            try {
                val sbm = act.getSystemService(android.app.StatusBarManager::class.java)
                sbm.requestAddTileService(android.content.ComponentName(act, AsilTileService::class.java), "Aşil",
                    android.graphics.drawable.Icon.createWithResource(act, R.drawable.ic_stat_asil), act.mainExecutor) { code ->
                    act.emit("asil:tile", code.toString())
                }
            } catch (_: Exception) { act.emit("asil:tile", "-1") }
        }
        return true
    }

    // ---- hatırlatma ve alarm (telefonda saklanır)
    @JavascriptInterface fun addReminder(at: Double, text: String?): String = Reminders.add(act, at.toLong(), text ?: "")
    @JavascriptInterface fun listReminders(): String = Reminders.list(act)
    // Aşama 9.2: konuma göre hatırlatma. Koordinatlar JS'e ve sunucuya verilmez; yalnız yer adları.
    @JavascriptInterface fun savePlace(ad: String?, lat: Double, lon: Double, acc: Double): String = Konumlar.yerKaydet(act, ad ?: "", lat, lon, acc)
    @JavascriptInterface fun deletePlace(ad: String?): Boolean = Konumlar.yerSil(act, ad ?: "")
    @JavascriptInterface fun places(): String = Konumlar.yerler(act)
    @JavascriptInterface fun addPlaceReminder(j: String?): String = Konumlar.ekle(act, j ?: "{}")
    @JavascriptInterface fun listPlaceReminders(): String = Konumlar.hatirlatmalar(act)
    @JavascriptInterface fun cancelPlaceReminder(id: String?): Boolean = Konumlar.sil(act, id ?: "")
    @JavascriptInterface fun requestBackgroundLocation() {
        val f = android.Manifest.permission.ACCESS_FINE_LOCATION
        val sonra = Runnable {
            Konumlar.yenidenKur(act)
            act.emit("asil:perm", JSONObject().put("izin", "arkaKonum").put("ok", Konumlar.konumIzni(act) && Konumlar.arkaPlanIzni(act)).toString())
        }
        val arka = Runnable {
            if (android.os.Build.VERSION.SDK_INT >= 29 && act.hasPerm(f) && !Konumlar.arkaPlanIzni(act))
                act.izinIste(arrayOf(android.Manifest.permission.ACCESS_BACKGROUND_LOCATION), sonra)
            else sonra.run()
        }
        if (!act.hasPerm(f)) act.izinIste(arrayOf(f, android.Manifest.permission.ACCESS_COARSE_LOCATION), arka) else arka.run()
    }
    // Aşama 9: tekrarlayan hatırlatma ve rutinler (tekrar: gunluk | haftaici | haftasonu | haftalik | aylik:G)
    @JavascriptInterface fun addRepeating(at: Double, text: String?, tekrar: String?): String = Reminders.add(act, at.toLong(), text ?: "", tekrar ?: "")
    @JavascriptInterface fun cancelReminder(id: String?): Boolean = Reminders.cancel(act, id ?: "")
    @JavascriptInterface fun moveReminder(id: String?, at: Double): String = Reminders.move(act, id ?: "", at.toLong())
    @JavascriptInterface fun lastFiredReminder(): String = Reminders.lastFired(act)
    // Aşama 5 — takvim ve alarm. Kilitliyken takvim içeriği okunmaz, değiştirilmez.
    @JavascriptInterface fun calendarEvents(since: Double, until: Double, query: String?, limit: Int): String =
        if (isLocked()) JSONObject().put("ok", false).put("locked", true).toString() else phone.calendarEvents(since.toLong(), until.toLong(), query ?: "", limit)
    @JavascriptInterface fun calendarMove(id: Double, start: Double): String =
        if (isLocked()) JSONObject().put("ok", false).put("locked", true).toString() else phone.calendarMove(id.toLong(), start.toLong())
    @JavascriptInterface fun calendarDelete(id: Double): String =
        if (isLocked()) JSONObject().put("ok", false).put("locked", true).toString() else phone.calendarDelete(id.toLong())
    @JavascriptInterface fun calendarOpen(id: Double): String = phone.calendarOpen(id.toLong())
    @JavascriptInterface fun requestCalendarPermission() {
        val r = android.Manifest.permission.READ_CALENDAR; val w = android.Manifest.permission.WRITE_CALENDAR
        act.izinIste(arrayOf(r, w), Runnable { act.emit("asil:perm", JSONObject().put("izin", "takvim").put("ok", act.hasPerm(r)).toString()) })
    }
    @JavascriptInterface fun showAlarms(): String = phone.showAlarms()
    @JavascriptInterface fun openFile(uri: String?): String = phone.openFile(uri ?: "")
    @JavascriptInterface fun shareFile(uri: String?, number: String?): String = phone.shareFile(uri ?: "", number ?: "")
    // Aşama 6 — telefon kontrolü
    @JavascriptInterface fun deviceStatus(): String = CihazKontrol.durum(act)
    @JavascriptInterface fun setBrightness(mod: String?, deger: Int): String = CihazKontrol.parlaklik(act, mod ?: "seviye", deger)
    @JavascriptInterface fun setDnd(ac: Boolean): String = CihazKontrol.rahatsizEtme(act, ac)
    @JavascriptInterface fun mediaKey(tus: String?): String = CihazKontrol.medyaTusu(act, tus ?: "oynat_duraklat")
    @JavascriptInterface fun nowPlaying(): String = CihazKontrol.calanSarki(act)
    @JavascriptInterface fun openCamera(mod: String?): String {
        act.runOnUiThread { try { act.startActivity(CihazKontrol.kamera(act, mod ?: "foto")) } catch (_: Exception) { act.emit("asil:toast", "\"Kamera açılamadı\"") } }
        return JSONObject().put("ok", true).toString()
    }
    /** Aşil kısayolları (erişilebilirlik). Kapalıysa {ok:false, erisim:false}. Ekranı kilitle kilitliyken de çalışır; diğerleri kilitte reddedilir. */
    @JavascriptInterface fun globalAction(ad: String?): String {
        val a = ad ?: ""
        if (!AsilErisim.acikMi()) return JSONObject().put("ok", false).put("erisim", false).toString()
        if (a != "kilitle" && isLocked()) return JSONObject().put("ok", false).put("locked", true).toString()
        // Ekran görüntüsü Aşil'in kendi ekranını değil, arkadaki uygulamayı çeksin: Aşil önce arkaya çekilir
        if (a == "ekran_goruntusu") {
            act.runOnUiThread { act.moveTaskToBack(true); android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({ AsilErisim.yap(a) }, 900) }
            return JSONObject().put("ok", true).toString()
        }
        var ok = false
        val l = java.util.concurrent.CountDownLatch(1)
        act.runOnUiThread { ok = AsilErisim.yap(a); l.countDown() }
        try { l.await(1, java.util.concurrent.TimeUnit.SECONDS) } catch (_: Exception) { }
        return JSONObject().put("ok", ok).toString()
    }
    @JavascriptInterface fun openSystemSettings(ad: String?) {
        act.runOnUiThread { try { act.startActivity(CihazKontrol.ayarEkrani(act, ad ?: "")) } catch (_: Exception) { try { act.startActivity(Intent(Settings.ACTION_SETTINGS)) } catch (_: Exception) { } } }
    }
    @JavascriptInterface fun dismissAlarm(hour: Int, minute: Int): String = phone.dismissAlarm(hour, minute)
    @JavascriptInterface fun setAlarm(hour: Int, minute: Int, label: String?): String = Reminders.setAlarm(act, hour, minute, label ?: "Aşil")
    @JavascriptInterface fun openChat() {
        act.runOnUiThread { act.startActivity(Intent(act, ChatActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)) }
    }

    // --- Gezinme ---
    @JavascriptInterface fun openHome() { act.loadHome() }
    @JavascriptInterface fun openTest() { act.loadTest() }
    @JavascriptInterface fun homeUrl(): String = act.homeUrl

    @JavascriptInterface fun capabilities(): String = JSONObject()
        .put("speech", true).put("tts", true).put("wake", true)
        .put("call", true).put("whatsapp", true).put("openApp", true)
        .put("route", true).put("music", true).put("files", true).put("notify", true).put("embedded", true).put("chat", true).put("assistant", true)
        .toString()
}
