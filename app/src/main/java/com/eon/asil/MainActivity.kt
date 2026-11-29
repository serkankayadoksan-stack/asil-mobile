package com.eon.asil

/** Ana ekran simgesi "Eon Finans": doğrudan finans uygulamasını açar. */
class MainActivity : AsilWebActivity() {
    override fun startUrl(): String = homeUrl
}
