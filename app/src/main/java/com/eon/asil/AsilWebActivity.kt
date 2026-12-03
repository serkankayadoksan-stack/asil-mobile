package com.eon.asil

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import android.webkit.HttpAuthHandler
import androidx.webkit.ServiceWorkerClientCompat
import androidx.webkit.ServiceWorkerControllerCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

/**
 * Ortak WebView ekranı. ChatActivity (Aşil) bundan türer.
 * Aşil'in sayfaları APK'nın içinde (assets/site + assets/asil-app) gelir ve eon-url.txt'teki sunucu adresiyle açılır (bkz. EmbeddedSite).
 * Eon Finans bu APK'da yok; ayrı bir uygulama.
 * Aşil'in sunucu tarafı (/api: Groq, kota, giriş) Vercel'de kalır.
 * APK'da Eon dosyaları yoksa site doğrudan internetten açılır.
 * Her sayfaya asil-bridge.js enjekte edilir → Aşil telefona ulaşır (window.AsilNative / window.AsilPhone).
 */
abstract class AsilWebActivity : AppCompatActivity(), com.eon.asil.telefon.TelefonKoprusu.Ev {

    companion object {
        const val EXTRA_WAKE = "asil_wake"
        const val LOCAL_ORIGIN = "https://appassets.androidplatform.net"
        const val TEST_URL = "$LOCAL_ORIGIN/assets/www/telefon-testi.html"
        const val OFFLINE_URL = "$LOCAL_ORIGIN/assets/www/baglanti.html"
        private const val REQ_PERMS = 41
        private const val REQ_WEB_PERMS = 42

        @Volatile var current: AsilWebActivity? = null
        @Volatile var isResumedNow = false
    }

    /** Aşil Mobile tek ekranlı: ana sayfa sohbet ekranıdır. */
    val homeUrl: String get() = chatUrl
    val chatUrl: String get() = if (site != null) BuildConfig.EON_URL + "/asil-app/" else "$LOCAL_ORIGIN/assets/asil-app/index.html"
    private val eonHost: String? get() = Uri.parse(BuildConfig.EON_URL).host
    protected var site: EmbeddedSite? = null

    // ---- Tek origin kuralı: https + Eon host + varsayılan port (443) ----
    /** Eon adresi mi? Gömülü içerik, gezinme ve kimlik doğrulama bu tek kontrolü kullanır. */
    fun isEonOrigin(uri: Uri?): Boolean = uri != null && EmbeddedSite.sameOrigin(uri, eonHost)
    fun isEonHost(host: String?): Boolean = host != null && eonHost != null && host.equals(eonHost, ignoreCase = true)
    /** "https://host" (sonda / yok) ya da Eon adresi tanımlı değilse null */
    fun eonOrigin(): String? = eonHost?.let { "https://$it" }
    private fun isLocalOrigin(uri: Uri?): Boolean =
        uri != null && uri.scheme == "https" && uri.host == "appassets.androidplatform.net" && (uri.port == -1 || uri.port == 443)

    /** Bu ekranın açılış adresi. */
    abstract fun startUrl(): String

    lateinit var webView: WebView
        private set
    lateinit var speech: NativeSpeech
        private set

    private var pageReady = false
    private var pendingEvent: String? = null
    private var pendingDetail: String = "null"
    private var pendingWebPermission: PermissionRequest? = null
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private lateinit var bridgeJs: String

    // ---- Aşil Mobile telefon işlemleri: izin isteme ve sonuç bekleyen ekranlar (dosya/klasör seçimi) ----
    private var permThen: Runnable? = null
    private val permLauncher = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        val r = permThen; permThen = null; r?.run()   // r yeni bir izin isteyebilir (ön plan → arka plan konumu)
    }
    private var docThen: com.eon.asil.telefon.TelefonKoprusu.SonucDinleyici? = null
    private val docLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        docThen?.sonuc(res.resultCode, res.data); docThen = null
    }
    override fun etkinlik(): android.app.Activity = this
    override fun izinIste(izinler: Array<String>, sonra: Runnable) {
        runOnUiThread {
            permThen?.run()   // yarım kalan önceki istek: durumla sonuçlansın
            permThen = sonra
            try { permLauncher.launch(izinler) } catch (_: Exception) { permThen = null; sonra.run() }
        }
    }
    override fun sonucIcinBaslat(i: Intent, d: com.eon.asil.telefon.TelefonKoprusu.SonucDinleyici) {
        runOnUiThread {
            docThen?.sonuc(android.app.Activity.RESULT_CANCELED, null)
            docThen = d
            try { docLauncher.launch(i) } catch (_: Exception) { docThen = null; d.sonuc(android.app.Activity.RESULT_CANCELED, null) }
        }
    }
    val telefon by lazy { com.eon.asil.telefon.TelefonKoprusu(this) }

    private val filePicker = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res.resultCode, res.data))
        fileCallback = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        current = this
        WebView.setWebContentsDebuggingEnabled(true) // chrome://inspect ile hata ayıklama

        webView = WebView(this)
        setContentView(webView)
        speech = NativeSpeech(this)
        bridgeJs = assets.open("www/asil-bridge.js").bufferedReader().use { it.readText() }

        eonHost?.let { if (EmbeddedSite.available(this)) site = EmbeddedSite(this, it) }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_BASIC_USAGE) &&
            WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_SHOULD_INTERCEPT_REQUEST)) {
            ServiceWorkerControllerCompat.getInstance().setServiceWorkerClient(object : ServiceWorkerClientCompat() {
                override fun shouldInterceptRequest(request: WebResourceRequest): WebResourceResponse? =
                    site?.intercept(request.url, request.method)
            })
        }

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true          // localStorage: finans kayıtları telefonda kalır
            setGeolocationEnabled(true)       // "hava nasıl": yaklaşık konum, yalnız Aşil sayfasına
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
            userAgentString = "$userAgentString EonAsil/${BuildConfig.VERSION_NAME}"
        }

        // Köprüyü her sayfa yüklenmeden önce ekle (yalnızca Eon adresi ve yerel sayfalar)
        val origins = mutableSetOf(LOCAL_ORIGIN)
        eonHost?.let { origins += "https://$it" }
        val docStart = WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)
        if (docStart) WebViewCompat.addDocumentStartJavaScript(webView, bridgeJs, origins)

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                site?.intercept(request.url, request.method) ?: loader.shouldInterceptRequest(request.url)

            override fun onReceivedHttpAuthRequest(view: WebView, handler: HttpAuthHandler, host: String, realm: String) {
                AuthStore.handle(this@AsilWebActivity, handler, host)
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (isLocalOrigin(request.url) || isEonOrigin(request.url)) return false
                // Dış bağlantılar (wa.me, haritalar, tel: ...) sistemde açılsın
                return try { startActivity(Intent(Intent.ACTION_VIEW, request.url)); true } catch (e: Exception) { true }
            }

            override fun onPageStarted(view: WebView, url: String, favicon: android.graphics.Bitmap?) {
                pageReady = false
                if (!docStart) injectBridge()
            }

            override fun onPageFinished(view: WebView, url: String) {
                if (!docStart) injectBridge()
                pageReady = true
                pendingEvent?.let { pendingEvent = null; emit(it, pendingDetail); pendingDetail = "null" }
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                // İnternet yoksa ve sayfa önbellekte de yoksa bağlantı sayfasını göster
                if (request.isForMainFrame && request.url.host != "appassets.androidplatform.net") view.loadUrl(OFFLINE_URL)
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) = runOnUiThread { handleWebPermission(request) }
            override fun onGeolocationPermissionsShowPrompt(origin: String?, callback: android.webkit.GeolocationPermissions.Callback?) {
                val ok = origin != null && (isEonOrigin(Uri.parse(origin)) || isLocalOrigin(Uri.parse(origin)))
                if (!ok) { callback?.invoke(origin, false, false); return }
                // Hava için yaklaşık konum yeter; konum paylaşımı (Aşama 4.3) için kesin konum da istenir — kullanıcı seçer
                val p = Manifest.permission.ACCESS_COARSE_LOCATION; val f = Manifest.permission.ACCESS_FINE_LOCATION
                if (hasPerm(p) || hasPerm(f)) callback?.invoke(origin, true, false)
                else izinIste(arrayOf(f, p), Runnable { callback?.invoke(origin, hasPerm(p) || hasPerm(f), false) })
            }

            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                return try {
                    val pick = params.createIntent()
                    val chooser = Intent.createChooser(pick, "Dosya seç")
                    filePicker.launch(chooser); true
                } catch (e: Exception) { fileCallback = null; false }
            }
        }

        webView.setDownloadListener { url, _, _, _, _ ->
            if (url.startsWith("http")) try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (_: Exception) {}
        }

        webView.addJavascriptInterface(AsilBridge(this), "AsilNative")

        onBeforeLoad()
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) webView.goBack() else moveTaskToBack(true)
            }
        })

        if (savedInstanceState == null) webView.loadUrl(startUrl()) else webView.restoreState(savedInstanceState)
        handleIntent(intent)
        requestStartupPermissions()
    }

    protected open fun onBeforeLoad() {}

    private fun injectBridge() {
        webView.evaluateJavascript("if(!window.AsilPhone){$bridgeJs}", null)
    }

    fun loadHome() = runOnUiThread { webView.loadUrl(startUrl()) }
    fun loadTest() = runOnUiThread { webView.loadUrl(TEST_URL) }

    // ---- Web izinleri (mikrofon / kamera) ----
    private fun handleWebPermission(request: PermissionRequest) {
        val needed = request.resources.mapNotNull {
            when (it) {
                PermissionRequest.RESOURCE_AUDIO_CAPTURE -> Manifest.permission.RECORD_AUDIO
                PermissionRequest.RESOURCE_VIDEO_CAPTURE -> Manifest.permission.CAMERA
                else -> null
            }
        }
        val missing = needed.filter { !hasPerm(it) }
        if (missing.isEmpty()) { request.grant(request.resources); return }
        pendingWebPermission?.deny()
        pendingWebPermission = request
        ActivityCompat.requestPermissions(this, missing.toTypedArray(), REQ_WEB_PERMS)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    protected open fun handleIntent(intent: Intent?) {
        if (intent != null && intent.getBooleanExtra(EXTRA_WAKE, false)) {
            intent.removeExtra(EXTRA_WAKE)
            onWakeWord()
        }
    }

    /** "Hey Aşil" duyulduğunda çağrılır. */
    fun onWakeWord() = emitWhenReady("asil:wake")

    /** Sayfa hazırsa hemen, değilse yüklenince olay gönder. */
    fun emitWhenReady(event: String, detailJson: String = "null") {
        runOnUiThread { if (pageReady) emit(event, detailJson) else { pendingEvent = event; pendingDetail = detailJson } }
    }

    /** JS tarafına olay gönderir: window.addEventListener('asil:xxx', e => e.detail) */
    fun emit(event: String, detailJson: String = "null") {
        runOnUiThread {
            if (!::webView.isInitialized) return@runOnUiThread
            webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent(${JSONObject.quote(event)},{detail:$detailJson}));", null
            )
        }
    }

    fun hasPerm(p: String) = ContextCompat.checkSelfPermission(this, p) == PackageManager.PERMISSION_GRANTED

    private fun requestStartupPermissions() {
        val wanted = mutableListOf(
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.CALL_PHONE,
            Manifest.permission.READ_CONTACTS
        )
        if (Build.VERSION.SDK_INT >= 33) wanted += Manifest.permission.POST_NOTIFICATIONS
        val missing = wanted.filter { !hasPerm(it) }
        if (missing.isEmpty()) maybeStartWake()
        else ActivityCompat.requestPermissions(this, missing.toTypedArray(), REQ_PERMS)
    }

    fun maybeStartWake() {
        if (hasPerm(Manifest.permission.RECORD_AUDIO) && Prefs.wakeEnabled(this)) WakeWordService.start(this)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        when (requestCode) {
            REQ_WEB_PERMS -> pendingWebPermission?.let { req ->
                val ok = req.resources.all {
                    when (it) {
                        PermissionRequest.RESOURCE_AUDIO_CAPTURE -> hasPerm(Manifest.permission.RECORD_AUDIO)
                        PermissionRequest.RESOURCE_VIDEO_CAPTURE -> hasPerm(Manifest.permission.CAMERA)
                        else -> true
                    }
                }
                if (ok) req.grant(req.resources) else req.deny()
                pendingWebPermission = null
            }
            REQ_PERMS -> maybeStartWake()
        }
    }

    override fun onResume() { super.onResume(); current = this; isResumedNow = true; webView.onResume(); emit("asil:resume") }
    override fun onPause() { if (current === this) isResumedNow = false; webView.onPause(); super.onPause() }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        if (current === this) current = null
        speech.release()
        super.onDestroy()
    }
}

