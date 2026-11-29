package com.eon.asil

import android.app.AlertDialog
import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.text.InputType
import android.util.Base64
import android.util.Log
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.HttpAuthHandler
import android.widget.EditText
import android.widget.LinearLayout
import java.net.HttpURLConnection
import java.net.URL
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Aşil sohbet girişi (Vercel ASIL_APP_PASSWORD).
 * - Parola, Android Keystore'daki AES-GCM anahtarıyla şifrelenip saklanır (düz metin yok).
 * - Parola ve Basic auth başlığı JavaScript'e HİÇ verilmez. Oturum yenilemeyi yerel kod yapar:
 *   /api/asil-chat/status'a Basic auth gönderir, dönen asil_session çerezini WebView'e yazar.
 * - Yalnızca Eon adresine (https + host + 443) kimlik bilgisi gönderilir.
 */
object AuthStore {
    private const val TAG = "AsilAuth"
    private const val KEY_ALIAS = "asil_auth_key"
    private fun sp(c: Context) = c.getSharedPreferences("asil_auth", Context.MODE_PRIVATE)

    fun user(c: Context) = sp(c).getString("u", "eon") ?: "eon"

    // ---------------- Keystore ----------------
    private fun key(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getEntry(KEY_ALIAS, null) as? KeyStore.SecretKeyEntry)?.let { return it.secretKey }
        val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        gen.init(KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build())
        return gen.generateKey()
    }

    private fun encrypt(plain: String): String {
        val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key()) }
        val ct = c.doFinal(plain.toByteArray(Charsets.UTF_8))
        return Base64.encodeToString(c.iv, Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP)
    }

    private fun decrypt(stored: String): String? = try {
        val (iv, ct) = stored.split(":", limit = 2).map { Base64.decode(it, Base64.NO_WRAP) }
        val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, iv)) }
        String(c.doFinal(ct), Charsets.UTF_8)
    } catch (e: Exception) { null }

    fun pass(c: Context): String? {
        val prefs = sp(c)
        // Eski sürümden kalan düz metin parolayı şifreli hale taşı
        prefs.getString("p", null)?.let { old ->
            prefs.edit().remove("p").apply()
            try { prefs.edit().putString("pe", encrypt(old)).apply() } catch (_: Exception) {}
            return old
        }
        return prefs.getString("pe", null)?.let { decrypt(it) }
    }

    fun save(c: Context, u: String, p: String) {
        try { sp(c).edit().putString("u", u).putString("pe", encrypt(p)).remove("p").apply() }
        catch (e: Exception) { Log.w(TAG, "Parola saklanamadı") }
    }

    fun clear(c: Context) = sp(c).edit().remove("pe").remove("p").apply()

    private fun basic(u: String, p: String) = "Basic " + Base64.encodeToString("$u:$p".toByteArray(), Base64.NO_WRAP)

    // ---------------- WebView HTTP auth (sayfa gezintisi) ----------------
    /** Yalnızca Eon adresine parola verilir; başka host'lar reddedilir. */
    fun handle(act: AsilWebActivity, handler: HttpAuthHandler, host: String) {
        if (!act.isEonHost(host)) { handler.cancel(); return }
        val p = pass(act)
        if (p != null && handler.useHttpAuthUsernamePassword()) { handler.proceed(user(act), p); return }
        if (p != null) clear(act) // önceki deneme yanlıştı
        ask(act, { u, pw -> handler.proceed(u, pw) }, { handler.cancel() })
    }

    // ---------------- Oturum yenileme (JS'e parola vermeden) ----------------
    /**
     * asil_session çerezini yeniler. Kayıtlı parola yoksa veya yanlışsa kullanıcıya sorar.
     * done(true) → JS isteği başlıksız yeniden dener.
     */
    fun renew(act: AsilWebActivity, done: (Boolean) -> Unit) {
        val p = pass(act)
        if (p == null) { ask(act, { u, pw -> request(act, u, pw, done, retryOnFail = true) }, { done(false) }); return }
        request(act, user(act), p, done, retryOnFail = true)
    }

    private fun request(act: AsilWebActivity, u: String, p: String, done: (Boolean) -> Unit, retryOnFail: Boolean) {
        val base = act.eonOrigin() ?: run { done(false); return }
        Thread {
            var code = -1
            try {
                val conn = (URL("$base/api/asil-chat/status").openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"; connectTimeout = 10000; readTimeout = 10000
                    instanceFollowRedirects = false
                    setRequestProperty("Authorization", basic(u, p))
                    setRequestProperty("Cache-Control", "no-store")
                }
                code = conn.responseCode
                if (code == 200) {
                    val cm = CookieManager.getInstance()
                    conn.headerFields.filterKeys { it.equals("Set-Cookie", true) }.values.flatten()
                        .filter { it.startsWith("asil_session=") }
                        .forEach { cm.setCookie(base, it) }
                    cm.flush()
                }
                conn.disconnect()
            } catch (e: Exception) { Log.w(TAG, "Oturum yenilenemedi: ${e.javaClass.simpleName}") }
            act.runOnUiThread {
                when {
                    code == 200 -> { save(act, u, p); done(true) }
                    code == 401 && retryOnFail -> {
                        clear(act)
                        ask(act, { uu, pw -> request(act, uu, pw, done, retryOnFail = false) }, { done(false) })
                    }
                    else -> done(false)
                }
            }
        }.start()
    }

    // ---------------- Parola penceresi ----------------
    fun ask(act: AsilWebActivity, ok: (String, String) -> Unit, cancel: () -> Unit) = act.runOnUiThread {
        val pad = (20 * act.resources.displayMetrics.density).toInt()
        val box = LinearLayout(act).apply { orientation = LinearLayout.VERTICAL; setPadding(pad, pad / 2, pad, 0) }
        val u = EditText(act).apply { setText(user(act)); hint = "Kullanıcı adı"; inputType = InputType.TYPE_CLASS_TEXT }
        val pw = EditText(act).apply { hint = "Aşil parolası"; inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD }
        box.addView(u, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        box.addView(pw, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        var answered = false
        AlertDialog.Builder(act)
            .setTitle("Aşil sohbet girişi")
            .setMessage("Vercel'deki Aşil parolanı bir kez gir; telefon şifreli olarak saklar.")
            .setView(box)
            .setPositiveButton("Giriş") { _, _ ->
                answered = true
                val uu = u.text.toString().trim().ifBlank { "eon" }; val pp = pw.text.toString()
                if (pp.isNotEmpty()) ok(uu, pp) else cancel()
            }
            .setNegativeButton("Vazgeç") { _, _ -> answered = true; cancel() }
            .setOnDismissListener { if (!answered) cancel() }
            .show()
    }
}
