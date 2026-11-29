package com.eon.asil

/** Ana ekran simgesi "Eon Finans": doğrudan finans uygulamasını açar. */
class MainActivity : AsilWebActivity() {
    companion object { @Volatile var needsReload = false }

    override fun startUrl(): String = homeUrl

    override fun onResume() {
        super.onResume()
        if (needsReload) { needsReload = false; webView.reload() }
    }
}
