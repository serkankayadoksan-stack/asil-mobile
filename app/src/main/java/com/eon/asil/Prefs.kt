package com.eon.asil

import android.content.Context

object Prefs {
    private fun sp(c: Context) = c.getSharedPreferences("asil", Context.MODE_PRIVATE)
    fun wakeEnabled(c: Context) = sp(c).getBoolean("wake_enabled", true)
    fun setWakeEnabled(c: Context, v: Boolean) = sp(c).edit().putBoolean("wake_enabled", v).apply()
    /** "Sadece cihazda tanı": cihaz içi Türkçe tanıma yoksa ses tanıma başlamaz. */
    fun asrStrict(c: Context) = sp(c).getBoolean("asr_strict", false)
    fun setAsrStrict(c: Context, v: Boolean) = sp(c).edit().putBoolean("asr_strict", v).apply()
    fun voice(c: Context): String? = sp(c).getString("voice", null)
    fun setVoice(c: Context, v: String) = sp(c).edit().putString("voice", v).apply()
}
