package com.eon.asil

import android.content.ContentValues
import android.content.Context
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import org.json.JSONObject
import java.io.File

/** Uygulamanın "dışa aktar" ile ürettiği dosyaları (yedek JSON vb.) telefonun İndirilenler klasörüne yazar. */
class FileSaver(private val ctx: Context) {

    fun save(rawName: String, dataUrl: String): String = try {
        val comma = dataUrl.indexOf(',')
        val header = if (comma > 0) dataUrl.substring(0, comma) else ""
        val mime = Regex("^data:([^;,]+)").find(header)?.groupValues?.get(1) ?: "application/octet-stream"
        val payload = if (comma >= 0) dataUrl.substring(comma + 1) else dataUrl
        val bytes = if (header.contains(";base64")) Base64.decode(payload, Base64.DEFAULT) else java.net.URLDecoder.decode(payload, "UTF-8").toByteArray()
        val name = rawName.replace(Regex("[\\\\/:*?\"<>|]"), "_").ifBlank { "dosya" }

        if (Build.VERSION.SDK_INT >= 29) {
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, name)
                put(MediaStore.Downloads.MIME_TYPE, mime)
                put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Eon")
            }
            val uri = ctx.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                ?: throw IllegalStateException("insert")
            ctx.contentResolver.openOutputStream(uri)!!.use { it.write(bytes) }
        } else {
            val dir = File(ctx.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "Eon").apply { mkdirs() }
            File(dir, name).writeBytes(bytes)
        }
        JSONObject().put("ok", true).put("name", name).put("size", bytes.size).toString()
    } catch (e: Exception) {
        JSONObject().put("ok", false).put("error", e.message ?: "kaydedilemedi").toString()
    }
}
