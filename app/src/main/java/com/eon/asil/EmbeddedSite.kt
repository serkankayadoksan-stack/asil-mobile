package com.eon.asil

import android.content.Context
import android.net.Uri
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.io.FileNotFoundException

/**
 * Aşil'in sayfaları APK'nın içinden (assets/site, assets/asil-app) sunulur ama sunucunun gerçek adresiyle (https://<eon-url>/...) görünür.
 * Böylece Aşil'in sunucusundaki origin/giriş/kota kontrolleri değişmeden çalışır:
 *  - /api/...            → internet (Vercel: Groq, kota, giriş)
 *  - /asil-m1-engine/... → service worker önbelleği (M1 ses motoru)
 *  - geri kalan her şey  → telefondaki dosyalar (internetsiz açılır)
 */
class EmbeddedSite(private val ctx: Context, val host: String) {

    companion object {
        /** Aynı origin: şema https, host eşit, port yok ya da 443. */
        fun sameOrigin(url: Uri, host: String?): Boolean =
            host != null && url.scheme == "https" && url.host.equals(host, ignoreCase = true) && (url.port == -1 || url.port == 443)

        fun available(ctx: Context) = try { ctx.assets.open("site/index.html").close(); true } catch (e: Exception) { false }

        private val MIME = mapOf(
            "html" to "text/html", "js" to "text/javascript", "mjs" to "text/javascript", "css" to "text/css",
            "json" to "application/json", "webmanifest" to "application/manifest+json", "webp" to "image/webp",
            "png" to "image/png", "jpg" to "image/jpeg", "svg" to "image/svg+xml", "ico" to "image/x-icon",
            "woff2" to "font/woff2", "wasm" to "application/wasm", "onnx" to "application/octet-stream", "txt" to "text/plain"
        )
    }

    private val versionCode: Long = try {
        val pi = ctx.packageManager.getPackageInfo(ctx.packageName, 0)
        if (android.os.Build.VERSION.SDK_INT >= 28) pi.longVersionCode else @Suppress("DEPRECATION") pi.versionCode.toLong()
    } catch (e: Exception) { 0L }

    fun intercept(url: Uri, method: String = "GET"): WebResourceResponse? {
        if (!sameOrigin(url, host) || !method.equals("GET", true)) return null
        val path = url.path ?: "/"
        if (path.startsWith("/api/") || path.startsWith("/asil-m1-engine/")) return null

        val rel = (if (path.endsWith("/")) path + "index.html" else path).trimStart('/')
        if (rel.contains("..")) return notFound()
        val ext = rel.substringAfterLast('.', "").lowercase()
        val mime = MIME[ext] ?: "application/octet-stream"
        val text = mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("javascript")

        return try {
            // Aşil sohbet ekranı asil-app/, ortak dosyalar (gizlilik, ses akışı, M1 önbelleği, sw.js) site/ klasöründen
            val asset = if (rel.startsWith("asil-app/")) rel else "site/$rel"
            var bytes = ctx.assets.open(asset).use { it.readBytes() }
            if (rel == "sw.js") {
                // Her yeni APK'da service worker önbelleği yenilensin (M1 motor önbelleği ayrı, korunur)
                bytes = String(bytes, Charsets.UTF_8)
                    .replaceFirst(Regex("const cacheName = cachePrefix \\+ '([^']*)';"), "const cacheName = cachePrefix + '$1-apk$versionCode';")
                    .toByteArray(Charsets.UTF_8)
            }
            WebResourceResponse(mime, if (text) "utf-8" else null, 200, "OK",
                mapOf("Cache-Control" to "no-cache", "X-Content-Type-Options" to "nosniff", "Referrer-Policy" to "no-referrer"),
                ByteArrayInputStream(bytes))
        } catch (e: FileNotFoundException) {
            notFound()
        } catch (e: Exception) {
            notFound()
        }
    }

    private fun notFound() = WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
        mapOf("Cache-Control" to "no-store"), ByteArrayInputStream("Bulunamadı".toByteArray()))
}
