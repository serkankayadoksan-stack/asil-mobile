package com.eon.asil

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/**
 * Android WebView, tarayıcıdaki Web Speech API'yi (webkitSpeechRecognition / speechSynthesis)
 * desteklemez. Bu sınıf ikisinin yerini telefonun kendi ses tanıma ve TTS motoruyla doldurur.
 * asil-bridge.js bu sınıfı tarayıcı API'si gibi gösterir, Aşil kodu değişmeden çalışır.
 */
class NativeSpeech(private val act: AsilWebActivity) : TextToSpeech.OnInitListener {

    private val tr = Locale("tr", "TR")
    private var recognizer: SpeechRecognizer? = null
    private var listening = false
    private var speaking = false
    private var lastRms = 0L

    private val tts = TextToSpeech(act, this)
    private var ttsReady = false

    // ---------- Metinden sese (Aşil'in sesi) ----------

    override fun onInit(status: Int) {
        if (status != TextToSpeech.SUCCESS) return
        ttsReady = true
        tts.language = tr
        Prefs.voice(act)?.let { applyVoice(it) }
        tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String?) {
                speaking = true
                WakeWordService.instance?.pause() // kendi sesini "Aşil" diye duymasın
                act.emit("asil:tts-start", JSONObject.quote(id ?: ""))
            }
            override fun onDone(id: String?) { if (id == null || lastUtterance == null || id == lastUtterance) finishSpeaking(id) }
            @Deprecated("Deprecated in Java")
            override fun onError(id: String?) { finishSpeaking(id) }
            override fun onStop(id: String?, interrupted: Boolean) { finishSpeaking(id) }
        })
        act.emit("asil:tts-ready")
    }

    private fun finishSpeaking(id: String?) {
        speaking = false
        act.emit("asil:tts-end", JSONObject.quote(id ?: ""))
        if (!listening) WakeWordService.instance?.resume()
    }

    /** Uzun metni Android TTS sınırına (getMaxSpeechInputLength) göre cümle sınırından parçalara böler, sırayla okur. */
    fun speak(text: String, rate: Float, pitch: Float): String {
        if (!ttsReady) return ""
        val id = "asil-" + System.currentTimeMillis()
        tts.setSpeechRate(rate)
        tts.setPitch(pitch)
        val max = (TextToSpeech.getMaxSpeechInputLength() - 100).coerceAtLeast(500)
        val parts = mutableListOf<String>()
        var rest = text.trim()
        while (rest.length > max) {
            val cut = rest.lastIndexOfAny(charArrayOf('.', '!', '?', '\n'), max).let { if (it < max / 2) max else it + 1 }
            parts += rest.substring(0, cut).trim(); rest = rest.substring(cut).trim()
        }
        if (rest.isNotEmpty()) parts += rest
        lastUtterance = if (parts.size > 1) "$id-${parts.size - 1}" else id
        parts.forEachIndexed { i, p ->
            tts.speak(p, if (i == 0) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD, null, if (parts.size > 1) "$id-$i" else id)
        }
        return id
    }
    private var lastUtterance: String? = null

    fun stopSpeaking() { if (ttsReady) tts.stop() }
    fun isSpeaking() = speaking

    /** Telefondaki Türkçe sesler. Google TTS'te genelde birden fazla (kadın/erkek) ses vardır. */
    fun voicesJson(): String {
        val arr = JSONArray()
        if (!ttsReady) return arr.toString()
        tts.voices?.filter { it.locale.language == "tr" }?.sortedBy { it.name }?.forEach { v ->
            arr.put(JSONObject()
                .put("name", v.name)
                .put("quality", v.quality)
                .put("network", v.isNetworkConnectionRequired)
                .put("selected", tts.voice?.name == v.name))
        }
        return arr.toString()
    }

    fun setVoice(name: String): Boolean {
        val ok = applyVoice(name)
        if (ok) Prefs.setVoice(act, name)
        return ok
    }

    private fun applyVoice(name: String): Boolean {
        val v = tts.voices?.firstOrNull { it.name == name } ?: return false
        return tts.setVoice(v) == TextToSpeech.SUCCESS
    }

    // ---------- Sesten metne (komut dinleme) ----------

    // Gizlilik: önce cihaz içi tanıma (Android 12+). Yoksa sistem tanıyıcısı "çevrimdışı tercih" ile;
    // bu modda sağlayıcı (çoğunlukla Google) sesi internete gönderebilir — arayüz bunu gösterir.
    // "Sadece cihazda" ayarı açıksa cihaz içi tanıma yokken dinleme başlamaz, yazılı giriş önerilir.
    private var useOnDevice = true
    private var lastLang = "tr-TR"
    var mode = "none"
        private set

    fun onDeviceAvailable(): Boolean = Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(act)

    fun listen(lang: String) { act.runOnUiThread {
        lastLang = lang.ifBlank { "tr-TR" }
        WakeWordService.instance?.pause()
        if (ttsReady) tts.stop()
        val onDev = useOnDevice && onDeviceAvailable()
        if (!onDev && Prefs.asrStrict(act)) {
            act.emit("asil:speech-error", JSONObject().put("code", -2).put("error", "offline-unavailable").toString())
            listening = true; end(); return@runOnUiThread
        }
        if (!onDev && !SpeechRecognizer.isRecognitionAvailable(act)) {
            act.emit("asil:speech-error", JSONObject().put("code", -1).put("error", "not-available").toString())
            listening = true; end(); return@runOnUiThread
        }
        recognizer?.destroy()
        recognizer = (if (onDev && Build.VERSION.SDK_INT >= 31) SpeechRecognizer.createOnDeviceSpeechRecognizer(act)
                      else SpeechRecognizer.createSpeechRecognizer(act)).apply {
            setRecognitionListener(listener)
            startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, lastLang)
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
                putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            })
        }
        mode = if (onDev) "device" else "system"
        listening = true
        act.emit("asil:speech-mode", JSONObject.quote(mode))
    } }

    fun asrInfo(): String = JSONObject()
        .put("onDeviceAvailable", onDeviceAvailable())
        .put("mode", mode)
        .put("strict", Prefs.asrStrict(act))
        .put("sdk", Build.VERSION.SDK_INT)
        .toString()

    fun stopListening() = act.runOnUiThread { recognizer?.stopListening() }
    fun abortListening() = act.runOnUiThread { recognizer?.cancel(); end() }

    private fun end() {
        if (!listening) return
        listening = false
        act.emit("asil:speech-end")
        // Aşil cevap verecekse TTS başlayınca zaten tekrar duraklar; vermezse uyandırmaya dön
        act.webView.postDelayed({ if (!listening && !speaking) WakeWordService.instance?.resume() }, 1500)
    }

    private val listener = object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) { act.emit("asil:speech-start") }
        override fun onBeginningOfSpeech() { act.emit("asil:speech-begin") }
        override fun onRmsChanged(rmsdB: Float) {
            // Aşil animasyonu için ses seviyesi (saniyede ~12 kez)
            val now = System.currentTimeMillis()
            if (now - lastRms > 80) { lastRms = now; act.emit("asil:rms", rmsdB.toString()) }
        }
        override fun onBufferReceived(buffer: ByteArray?) {}
        override fun onEndOfSpeech() {}
        override fun onEvent(eventType: Int, params: Bundle?) {}

        override fun onPartialResults(partial: Bundle?) {
            val list = partial?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION) ?: return
            val text = list.firstOrNull() ?: return
            act.emit("asil:speech", JSONObject().put("text", text).put("final", false).toString())
        }

        override fun onResults(results: Bundle?) {
            val list = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION) ?: arrayListOf()
            act.emit("asil:speech", JSONObject()
                .put("text", list.firstOrNull() ?: "")
                .put("final", true)
                .put("alternatives", JSONArray(list)).toString())
            end()
        }

        override fun onError(error: Int) {
            if (mode == "device" && (error == 12 || error == 13) && !Prefs.asrStrict(act)) {
                // Cihaz içi motorda Türkçe yok → bu oturumda sistem tanıyıcısına geç (arayüz "internet olabilir" gösterir)
                useOnDevice = false
                act.webView.post { listen(lastLang) }
                return
            }
            act.emit("asil:speech-error", JSONObject().put("code", error).put("error", errorName(error)).toString())
            end()
        }
    }

    private fun errorName(code: Int) = when (code) {
        SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "no-speech"
        SpeechRecognizer.ERROR_AUDIO -> "audio-capture"
        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "not-allowed"
        SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "network"
        SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "busy"
        12, 13 -> "language-unavailable"
        else -> "aborted"
    }

    fun release() {
        recognizer?.destroy(); recognizer = null
        tts.stop(); tts.shutdown()
    }
}
