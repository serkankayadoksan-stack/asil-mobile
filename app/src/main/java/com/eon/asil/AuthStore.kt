package com.eon.asil

import android.app.AlertDialog
import android.content.Context
import android.text.InputType
import android.util.Base64
import android.view.ViewGroup
import android.webkit.HttpAuthHandler
import android.widget.EditText
import android.widget.LinearLayout

/**
 * Aşil sohbet girişi (Vercel ASIL_APP_PASSWORD). Tarayıcıdaki "kullanıcı adı / parola" penceresinin
 * uygulama içi karşılığı. Parola yalnızca bu telefonda, uygulamanın kendi alanında saklanır.
 */
object AuthStore {
    private fun sp(c: Context) = c.getSharedPreferences("asil_auth", Context.MODE_PRIVATE)
    fun user(c: Context) = sp(c).getString("u", "eon") ?: "eon"
    fun pass(c: Context): String? = sp(c).getString("p", null)
    fun save(c: Context, u: String, p: String) = sp(c).edit().putString("u", u).putString("p", p).apply()
    fun clear(c: Context) = sp(c).edit().remove("p").apply()

    fun header(c: Context): String {
        val p = pass(c) ?: return ""
        return "Basic " + Base64.encodeToString("${user(c)}:$p".toByteArray(), Base64.NO_WRAP)
    }

    /** WebView'in Basic auth isteği: kayıtlı parola varsa sessizce kullan, yoksa/yanlışsa sor. */
    fun handle(act: AsilWebActivity, handler: HttpAuthHandler) {
        val p = pass(act)
        if (p != null && handler.useHttpAuthUsernamePassword()) { handler.proceed(user(act), p); return }
        if (p != null && !handler.useHttpAuthUsernamePassword()) clear(act) // önceki deneme yanlıştı
        ask(act, { u, pw -> handler.proceed(u, pw) }, { handler.cancel() })
    }

    fun ask(act: AsilWebActivity, ok: (String, String) -> Unit, cancel: () -> Unit) = act.runOnUiThread {
        val pad = (20 * act.resources.displayMetrics.density).toInt()
        val box = LinearLayout(act).apply { orientation = LinearLayout.VERTICAL; setPadding(pad, pad / 2, pad, 0) }
        val u = EditText(act).apply { setText(user(act)); hint = "Kullanıcı adı"; inputType = InputType.TYPE_CLASS_TEXT }
        val pw = EditText(act).apply { hint = "Aşil parolası"; inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD }
        box.addView(u, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        box.addView(pw, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        AlertDialog.Builder(act)
            .setTitle("Aşil sohbet girişi")
            .setMessage("Vercel'deki Aşil parolanı bir kez gir; telefon hatırlar.")
            .setView(box)
            .setPositiveButton("Giriş") { _, _ ->
                val uu = u.text.toString().trim().ifBlank { "eon" }; val pp = pw.text.toString()
                if (pp.isNotEmpty()) { save(act, uu, pp); ok(uu, pp) } else cancel()
            }
            .setNegativeButton("Vazgeç") { _, _ -> cancel() }
            .setOnCancelListener { cancel() }
            .show()
    }
}
