package com.eon.asil.telefon;

import android.Manifest;
import android.app.AlarmManager;
import android.app.SearchManager;
import android.app.role.RoleManager;
import android.content.ContentUris;
import android.content.ContentValues;
import android.media.AudioManager;
import android.os.PowerManager;
import android.provider.CalendarContract;
import java.util.TimeZone;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.AlarmClock;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.getcapacitor.annotation.ActivityCallback;
import androidx.activity.result.ActivityResult;
import android.app.Activity;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Aşil telefon eklentisi. Web tarafındaki telefon asistanı karar verir; bu sınıf yalnızca yürütür.
 * Hiçbir veri dış servise gönderilmez.
 */
@CapacitorPlugin(
    name = "AsilTelefon",
    permissions = {
        @Permission(alias = "mikrofon", strings = { Manifest.permission.RECORD_AUDIO }),
        @Permission(alias = "telefon", strings = { Manifest.permission.CALL_PHONE }),
        @Permission(alias = "kisiler", strings = { Manifest.permission.READ_CONTACTS }),
        @Permission(alias = "takvim", strings = { Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR }),
        @Permission(alias = "bildirim", strings = { "android.permission.POST_NOTIFICATIONS" }),
        // Derin arama (yalnızca APK sürümü: Google Play SMS/arama geçmişi okumayı varsayılan uygulamalara sınırlar)
        @Permission(alias = "sms", strings = { Manifest.permission.READ_SMS }),
        @Permission(alias = "aramaGecmisi", strings = { Manifest.permission.READ_CALL_LOG }),
        @Permission(alias = "medya", strings = { "android.permission.READ_MEDIA_IMAGES" }),
        @Permission(alias = "medyaEski", strings = { Manifest.permission.READ_EXTERNAL_STORAGE })
    }
)
public class AsilTelefonPlugin extends Plugin {

    static final String[] WHATSAPP_PAKETLERI = { "com.whatsapp", "com.whatsapp.w4b" };
    static final String YT_MUZIK = "com.google.android.apps.youtube.music";
    static final String HARITALAR = "com.google.android.apps.maps";
    static final String YOUTUBE = "com.google.android.youtube";

    private static volatile AsilTelefonPlugin aktif;
    static volatile boolean onPlanda = false;
    private SpeechRecognizer tanima;
    private PluginCall dinlemeCagrisi;

    // ---------------- Yaşam döngüsü ----------------

    @Override
    public void load() {
        aktif = this;
        uyanmaKontrol(getActivity() != null ? getActivity().getIntent() : null);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        uyanmaKontrol(intent);
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        onPlanda = true;
        // Uygulama öne geldiyse "Aşil seni duydu" yedek bildirimi gereksiz
        try { ((android.app.NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE)).cancel(DinlemeServisi.UYANDI_ID); } catch (Exception ignored) { }
    }

    @Override
    protected void handleOnPause() { super.handleOnPause(); onPlanda = false; }

    @Override
    protected void handleOnDestroy() {
        tanimaBitir(false);
        if (aktif == this) aktif = null;
        super.handleOnDestroy();
    }

    private void uyanmaKontrol(Intent i) {
        if (i != null && i.getBooleanExtra(DinlemeServisi.EKSTRA_UYANDI, false)) {
            i.removeExtra(DinlemeServisi.EKSTRA_UYANDI);
            JSObject o = new JSObject();
            o.put("kaynak", "arka_plan");
            notifyListeners("uyandi", o, true);
        }
    }

    /** Dinleme servisi uyanma kelimesini duyduğunda (uygulama ön plandaysa) çağırır. */
    static boolean uyandiBildir() {
        AsilTelefonPlugin p = aktif;
        if (p == null || !onPlanda || p.getActivity() == null) return false;
        p.getActivity().runOnUiThread(() -> {
            JSObject o = new JSObject();
            o.put("kaynak", "on_plan");
            p.notifyListeners("uyandi", o, true);
        });
        return true;
    }

    // ---------------- İzinler ve durum ----------------

    @PluginMethod
    public void durum(PluginCall call) {
        call.resolve(durumNesnesi());
    }

    private JSObject durumNesnesi() {
        Context c = getContext();
        JSObject o = new JSObject();
        o.put("dinliyor", DinlemeServisi.calisiyor);
        o.put("mikrofon", getPermissionState("mikrofon").toString());
        o.put("telefon", getPermissionState("telefon").toString());
        o.put("kisiler", getPermissionState("kisiler").toString());
        o.put("bildirim", Build.VERSION.SDK_INT >= 33 ? getPermissionState("bildirim").toString() : "granted");
        o.put("ustteGosterme", Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c));
        o.put("erisilebilirlik", WhatsAppGonderici.etkinMi(c));
        o.put("bildirimErisimi", BildirimDinleyici.erisimVarMi(c));
        o.put("konusmaTanima", SpeechRecognizer.isRecognitionAvailable(c));
        o.put("whatsapp", whatsappPaketi() != null);
        o.put("takvim", getPermissionState("takvim").toString());
        o.put("sdk", Build.VERSION.SDK_INT);
        o.put("uretici", Build.MANUFACTURER);
        o.put("model", Build.MODEL);
        o.put("hyperOs", hyperOsMu());
        o.put("rolAsistan", asistanRoluVar(c));
        o.put("asistanServisi", AsilEtkilesimServisi.hazir);
        o.put("tanimaHedefi", TanimaSecici.hedef(c) != null ? TanimaSecici.hedef(c).getPackageName() : null);
        o.put("pilMuaf", pilMuaf(c));
        o.put("tamAlarm", tamAlarmIzni(c));
        PackageManager pm = c.getPackageManager();
        o.put("smsUygulama", new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:")).resolveActivity(pm) != null);
        o.put("saatUygulamasi", new Intent(AlarmClock.ACTION_SET_ALARM).resolveActivity(pm) != null);
        o.put("harita", paketVar(HARITALAR));
        o.put("ytMuzik", paketVar(YT_MUZIK));
        o.put("youtube", paketVar(YOUTUBE));
        o.put("fenerVar", fenerVarMi());
        o.put("sms", getPermissionState("sms").toString());
        o.put("aramaGecmisi", getPermissionState("aramaGecmisi").toString());
        o.put("medya", Dizinleyici.medyaIzni(c) ? "granted" : "prompt");
        try {
            JSObject dz = AramaDizini.al(c).ozet();
            dz.put("klasorSayisi", Dizinleyici.klasorler(c).length());
            o.put("dizin", dz);
        } catch (Exception ignored) { }
        return o;
    }

    private boolean paketVar(String p) {
        try { getContext().getPackageManager().getPackageInfo(p, 0); return true; } catch (PackageManager.NameNotFoundException e) { return false; }
    }

    static boolean hyperOsMu() {
        String u = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.toLowerCase(java.util.Locale.ROOT);
        String inc = Build.VERSION.INCREMENTAL == null ? "" : Build.VERSION.INCREMENTAL;
        return (u.contains("xiaomi") || u.contains("redmi") || u.contains("poco")) && inc.startsWith("OS");
    }

    private static boolean asistanRoluVar(Context c) {
        if (Build.VERSION.SDK_INT < 29) return false;
        try {
            RoleManager rm = c.getSystemService(RoleManager.class);
            return rm != null && rm.isRoleAvailable(RoleManager.ROLE_ASSISTANT) && rm.isRoleHeld(RoleManager.ROLE_ASSISTANT);
        } catch (Exception e) { return false; }
    }

    private static boolean pilMuaf(Context c) {
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        return pm != null && pm.isIgnoringBatteryOptimizations(c.getPackageName());
    }

    static boolean tamAlarmIzni(Context c) {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        return am != null && am.canScheduleExactAlarms();
    }

    private boolean fenerVarMi() {
        try {
            CameraManager cm = (CameraManager) getContext().getSystemService(Context.CAMERA_SERVICE);
            for (String id : cm.getCameraIdList()) {
                if (Boolean.TRUE.equals(cm.getCameraCharacteristics(id).get(CameraCharacteristics.FLASH_INFO_AVAILABLE))) return true;
            }
        } catch (Exception ignored) { }
        return false;
    }

    @PluginMethod
    public void izinIste(PluginCall call) {
        JSArray dizi = call.getArray("izinler");
        List<String> liste = new ArrayList<>();
        try {
            if (dizi != null) for (Object x : dizi.toList()) {
                String a = String.valueOf(x);
                if ("bildirim".equals(a) && Build.VERSION.SDK_INT < 33) continue;
                if ("medya".equals(a) && Build.VERSION.SDK_INT < 33) a = "medyaEski";
                if (getPermissionState(a) != PermissionState.GRANTED) liste.add(a);
            }
        } catch (Exception e) {
            call.reject("Geçersiz izin listesi", "gecersiz");
            return;
        }
        if (liste.isEmpty()) { call.resolve(durumNesnesi()); return; }
        requestPermissionForAliases(liste.toArray(new String[0]), call, "izinSonucu");
    }

    @PermissionCallback
    private void izinSonucu(PluginCall call) {
        call.resolve(durumNesnesi());
    }

    /** Kullanıcının elle açması gereken özel izin ekranları. */
    @PluginMethod
    public void ayarAc(PluginCall call) {
        String tur = call.getString("tur", "");
        Context c = getContext();
        Intent i;
        switch (tur) {
            case "ustte_gosterme":
                i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + c.getPackageName()));
                break;
            case "erisilebilirlik":
                i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
                break;
            case "bildirim_erisimi":
                i = new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS");
                break;
            case "pil":
                i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + c.getPackageName()));
                break;
            case "asistan":
                // Varsayılan dijital asistan seçimi: Android, asistan rolünün uygulama tarafından istenmesine izin vermez; kullanıcı seçer
                i = new Intent("android.settings.MANAGE_DEFAULT_APPS_SETTINGS");
                if (i.resolveActivity(c.getPackageManager()) == null) i = new Intent(Settings.ACTION_VOICE_INPUT_SETTINGS);
                break;
            case "tam_alarm":
                i = Build.VERSION.SDK_INT >= 31
                    ? new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + c.getPackageName()))
                    : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
                break;
            case "hyperos_izinler":
                // HyperOS/MIUI: "Arka planda çalışırken açılır pencereleri göster" ve diğer Xiaomi'ye özel izinler
                i = new Intent("miui.intent.action.APP_PERM_EDITOR")
                    .setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
                    .putExtra("extra_pkgname", c.getPackageName());
                break;
            case "hyperos_otobaslat":
                i = new Intent().setClassName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity");
                break;
            default:
                i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
        }
        // Üreticiye özel ekran bu sürümde yoksa uygulama ayrıntılarına düş
        if (i.resolveActivity(c.getPackageManager()) == null) i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
        baslat(call, i, null);
    }

    // ---------------- Hey Aşil dinleme ----------------

    @PluginMethod
    public void dinlemeBaslat(PluginCall call) {
        if (getPermissionState("mikrofon") != PermissionState.GRANTED) { call.reject("Mikrofon izni yok", "izin_yok"); return; }
        Intent i = new Intent(getContext(), DinlemeServisi.class).setAction(DinlemeServisi.EYLEM_BASLAT);
        JSArray ifadeler = call.getArray("ifadeler");
        if (ifadeler != null) {
            try {
                List<String> l = ifadeler.toList();
                i.putExtra(DinlemeServisi.EKSTRA_IFADELER, l.toArray(new String[0]));
            } catch (Exception ignored) { }
        }
        try {
            ContextCompat.startForegroundService(getContext(), i);
            call.resolve(durumNesnesi());
        } catch (Exception e) {
            call.reject("Dinleme başlatılamadı: " + e.getMessage(), "servis");
        }
    }

    @PluginMethod
    public void dinlemeDurdur(PluginCall call) {
        servisEylemi(DinlemeServisi.EYLEM_DURDUR);
        call.resolve();
    }

    @PluginMethod
    public void dinlemeyeDevam(PluginCall call) {
        servisEylemi(DinlemeServisi.EYLEM_DEVAM);
        call.resolve();
    }

    private void servisEylemi(String eylem) {
        if (!DinlemeServisi.calisiyor) return;
        try {
            getContext().startService(new Intent(getContext(), DinlemeServisi.class).setAction(eylem));
        } catch (Exception ignored) { }
    }

    // ---------------- Komut dinleme (Android konuşma tanıma) ----------------

    @PluginMethod
    public void komutDinle(PluginCall call) {
        if (getPermissionState("mikrofon") != PermissionState.GRANTED) { call.reject("Mikrofon izni yok", "izin_yok"); return; }
        if (!SpeechRecognizer.isRecognitionAvailable(getContext())) { call.reject("Bu telefonda konuşma tanıma yok", "tanima_yok"); return; }
        final String dil = call.getString("dil", "tr-TR");
        getActivity().runOnUiThread(() -> {
            tanimaBitir(false);
            servisEylemi(DinlemeServisi.EYLEM_DURAKLAT); // mikrofonu bırak
            dinlemeCagrisi = call;
            tanima = TanimaSecici.olustur(getContext());
            tanima.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle params) { notifyListeners("dinlemeHazir", new JSObject()); }
                @Override public void onBeginningOfSpeech() { }
                @Override public void onRmsChanged(float rmsdB) { }
                @Override public void onBufferReceived(byte[] buffer) { }
                @Override public void onEndOfSpeech() { }
                @Override public void onPartialResults(Bundle partialResults) { }
                @Override public void onEvent(int eventType, Bundle params) { }
                @Override public void onError(int error) {
                    PluginCall c = dinlemeCagrisi; dinlemeCagrisi = null;
                    if (c != null) c.reject(tanimaHatasi(error), "tanima_" + error);
                    tanimaBitir(true);
                }
                @Override public void onResults(Bundle results) {
                    PluginCall c = dinlemeCagrisi; dinlemeCagrisi = null;
                    ArrayList<String> r = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (c != null) {
                        if (r == null || r.isEmpty()) c.reject("Ne dediğini anlayamadım", "tanima_bos");
                        else {
                            JSObject o = new JSObject();
                            o.put("metin", r.get(0));
                            JSArray alt = new JSArray();
                            for (String s : r) alt.put(s);
                            o.put("alternatifler", alt);
                            c.resolve(o);
                        }
                    }
                    tanimaBitir(true);
                }
            });
            Intent ri = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            ri.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            ri.putExtra(RecognizerIntent.EXTRA_LANGUAGE, dil);
            ri.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, dil);
            ri.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
            ri.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
            // Hey Aşil servisi mikrofonu tutuyorsa duraklatma isteği eşzamansızdır; hemen başlarsak tanıma "meşgul" hatası verebilir
            final SpeechRecognizer t = tanima;
            Runnable basla = () -> {
                if (tanima != t || dinlemeCagrisi != call) return; // bu arada iptal edildi
                try {
                    t.startListening(ri);
                } catch (Exception e) {
                    PluginCall c = dinlemeCagrisi; dinlemeCagrisi = null;
                    if (c != null) c.reject("Konuşma tanıma başlatılamadı", "tanima_baslatma");
                    tanimaBitir(true);
                }
            };
            if (DinlemeServisi.calisiyor) new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(basla, 400);
            else basla.run();
        });
    }

    @PluginMethod
    public void komutDinlemeIptal(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            PluginCall c = dinlemeCagrisi; dinlemeCagrisi = null;
            if (c != null) c.reject("İptal edildi", "iptal");
            tanimaBitir(true);
            call.resolve();
        });
    }

    private void tanimaBitir(boolean dinlemeyeDon) {
        if (tanima != null) {
            try { tanima.cancel(); tanima.destroy(); } catch (Exception ignored) { }
            tanima = null;
        }
        if (dinlemeyeDon) servisEylemi(DinlemeServisi.EYLEM_DEVAM);
    }

    private static String tanimaHatasi(int kod) {
        switch (kod) {
            case SpeechRecognizer.ERROR_NO_MATCH: return "Ne dediğini anlayamadım";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "Bir şey duymadım";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: return "Konuşma tanıma için internet gerekiyor";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "Mikrofon izni yok";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: return "Konuşma tanıma meşgul";
            default: return "Konuşma tanıma hatası (" + kod + ")";
        }
    }

    // ---------------- Rehber ----------------

    @PluginMethod
    public void kisileriGetir(PluginCall call) {
        if (getPermissionState("kisiler") != PermissionState.GRANTED) { call.reject("Rehber izni yok", "izin_yok"); return; }
        new Thread(() -> {
            Map<String, JSArray> harita = new LinkedHashMap<>();
            ContentResolver cr = getContext().getContentResolver();
            String[] sutun = { ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER };
            try (Cursor c = cr.query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI, sutun, null, null,
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC")) {
                if (c != null) {
                    while (c.moveToNext()) {
                        String ad = c.getString(0); String no = c.getString(1);
                        if (ad == null || no == null) continue;
                        JSArray nos = harita.get(ad);
                        if (nos == null) { nos = new JSArray(); harita.put(ad, nos); }
                        nos.put(no);
                    }
                }
            } catch (Exception e) {
                call.reject("Rehber okunamadı", "rehber");
                return;
            }
            JSArray kisiler = new JSArray();
            for (Map.Entry<String, JSArray> e : harita.entrySet()) {
                JSObject k = new JSObject();
                k.put("ad", e.getKey());
                k.put("numaralar", e.getValue());
                kisiler.put(k);
            }
            JSObject o = new JSObject();
            o.put("kisiler", kisiler);
            call.resolve(o);
        }).start();
    }

    // ---------------- Arama ----------------

    @PluginMethod
    public void ara(PluginCall call) {
        String no = call.getString("numara");
        if (no == null || no.isEmpty()) { call.reject("Numara yok", "gecersiz"); return; }
        boolean dogrudan = getPermissionState("telefon") == PermissionState.GRANTED;
        Intent i = new Intent(dogrudan ? Intent.ACTION_CALL : Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(no.startsWith("90") ? "+" + no : no)));
        JSObject o = new JSObject();
        o.put("dogrudan", dogrudan);
        baslat(call, i, o);
    }

    // ---------------- WhatsApp ----------------

    private String whatsappPaketi() {
        PackageManager pm = getContext().getPackageManager();
        for (String p : WHATSAPP_PAKETLERI) {
            try { pm.getPackageInfo(p, 0); return p; } catch (PackageManager.NameNotFoundException ignored) { }
        }
        return null;
    }

    @PluginMethod
    public void whatsappMesaj(PluginCall call) {
        String no = call.getString("numara");
        String metin = call.getString("metin", "");
        boolean otomatik = Boolean.TRUE.equals(call.getBoolean("otomatikGonder", false));
        String paket = whatsappPaketi();
        if (paket == null) { call.reject("WhatsApp yüklü değil", "whatsapp_yok"); return; }
        if (no == null || !no.matches("\\d{8,15}")) { call.reject("Geçersiz numara", "gecersiz"); return; }
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://api.whatsapp.com/send?phone=" + no + "&text=" + Uri.encode(metin)));
        i.setPackage(paket);
        boolean otomatikEtkin = otomatik && WhatsAppGonderici.etkinMi(getContext());
        if (otomatikEtkin) WhatsAppGonderici.gonderimIste(metin);
        JSObject o = new JSObject();
        o.put("otomatik", otomatikEtkin);
        o.put("erisilebilirlikGerekli", otomatik && !otomatikEtkin);
        baslat(call, i, o);
    }

    @PluginMethod
    public void whatsappSohbetAc(PluginCall call) {
        String no = call.getString("numara");
        String paket = whatsappPaketi();
        if (paket == null) { call.reject("WhatsApp yüklü değil", "whatsapp_yok"); return; }
        if (no == null || !no.matches("\\d{8,15}")) { call.reject("Geçersiz numara", "gecersiz"); return; }
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://api.whatsapp.com/send?phone=" + no));
        i.setPackage(paket);
        baslat(call, i, null);
    }

    @PluginMethod
    public void bildirimdeAra(PluginCall call) {
        JSObject o = new JSObject();
        if (!BildirimDinleyici.erisimVarMi(getContext())) {
            o.put("erisim", false);
            o.put("sonuclar", new JSArray());
            call.resolve(o);
            return;
        }
        String kisi = call.getString("kisi");
        String sorgu = call.getString("sorgu");
        int limit = call.getInt("limit", 5);
        new Thread(() -> {
            o.put("erisim", true);
            o.put("sonuclar", BildirimDeposu.ara(getContext(), kisi, sorgu, limit));
            call.resolve(o);
        }).start();
    }

    // ---------------- Uygulamalar, müzik, rota ----------------

    @PluginMethod
    public void uygulamalariGetir(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        Intent ana = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        List<ResolveInfo> liste = pm.queryIntentActivities(ana, 0);
        JSArray dizi = new JSArray();
        for (ResolveInfo r : liste) {
            JSObject u = new JSObject();
            u.put("ad", String.valueOf(r.loadLabel(pm)));
            u.put("paket", r.activityInfo.packageName);
            dizi.put(u);
        }
        JSObject o = new JSObject();
        o.put("uygulamalar", dizi);
        call.resolve(o);
    }

    @PluginMethod
    public void uygulamaAc(PluginCall call) {
        String paket = call.getString("paket");
        Intent i = paket == null ? null : getContext().getPackageManager().getLaunchIntentForPackage(paket);
        if (i == null) { call.reject("Uygulama bulunamadı", "uygulama_yok"); return; }
        baslat(call, i, null);
    }

    @PluginMethod
    public void muzikCal(PluginCall call) {
        String sorgu = call.getString("sorgu", "");
        if (sorgu == null) sorgu = "";
        PackageManager pm = getContext().getPackageManager();
        Intent i = new Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH);
        i.putExtra(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/*");
        i.putExtra(SearchManager.QUERY, sorgu);
        i.setPackage(YT_MUZIK);
        if (i.resolveActivity(pm) == null) {
            i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://music.youtube.com/search?q=" + Uri.encode(sorgu)));
        }
        baslat(call, i, null);
    }

    @PluginMethod
    public void rota(PluginCall call) {
        String hedef = call.getString("hedef");
        String mod = call.getString("mod", "d");
        if (hedef == null || hedef.isEmpty()) { call.reject("Hedef yok", "gecersiz"); return; }
        if (!"d".equals(mod) && !"w".equals(mod) && !"b".equals(mod)) mod = "d";
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("google.navigation:q=" + Uri.encode(hedef) + "&mode=" + mod));
        i.setPackage(HARITALAR);
        if (i.resolveActivity(getContext().getPackageManager()) == null) {
            i = new Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=" + Uri.encode(hedef)));
        }
        baslat(call, i, null);
    }

    // ---------------- Alarm, zamanlayıcı, fener ----------------

    @PluginMethod
    public void alarmKur(PluginCall call) {
        Integer saat = call.getInt("saat"); Integer dakika = call.getInt("dakika", 0);
        if (saat == null || saat < 0 || saat > 23 || dakika == null || dakika < 0 || dakika > 59) { call.reject("Geçersiz saat", "gecersiz"); return; }
        Intent i = new Intent(AlarmClock.ACTION_SET_ALARM)
            .putExtra(AlarmClock.EXTRA_HOUR, saat)
            .putExtra(AlarmClock.EXTRA_MINUTES, dakika)
            .putExtra(AlarmClock.EXTRA_MESSAGE, call.getString("etiket", "Aşil"))
            .putExtra(AlarmClock.EXTRA_SKIP_UI, true);
        baslat(call, i, null);
    }

    @PluginMethod
    public void zamanlayici(PluginCall call) {
        Integer sn = call.getInt("saniye");
        if (sn == null || sn < 1 || sn > 86400) { call.reject("Geçersiz süre", "gecersiz"); return; }
        Intent i = new Intent(AlarmClock.ACTION_SET_TIMER)
            .putExtra(AlarmClock.EXTRA_LENGTH, sn)
            .putExtra(AlarmClock.EXTRA_MESSAGE, call.getString("etiket", "Aşil"))
            .putExtra(AlarmClock.EXTRA_SKIP_UI, true);
        baslat(call, i, null);
    }

    @PluginMethod
    public void fener(PluginCall call) {
        boolean acik = Boolean.TRUE.equals(call.getBoolean("acik", true));
        try {
            CameraManager cm = (CameraManager) getContext().getSystemService(Context.CAMERA_SERVICE);
            for (String id : cm.getCameraIdList()) {
                Boolean flas = cm.getCameraCharacteristics(id).get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                if (Boolean.TRUE.equals(flas)) { cm.setTorchMode(id, acik); call.resolve(); return; }
            }
            call.reject("Bu telefonda fener yok", "uygulama_yok");
        } catch (Exception e) {
            call.reject("Fener kullanılamadı", "fener");
        }
    }

    // ---------------- Takvim ----------------

    @PluginMethod
    public void takvimEkle(PluginCall call) {
        String baslik = call.getString("baslik", "Etkinlik");
        long bas = call.getData().optLong("baslangicMs", -1L);
        long bit = call.getData().optLong("bitisMs", -1L);
        if (bas <= 0) { call.reject("Başlangıç zamanı yok", "gecersiz"); return; }
        if (bit <= bas) bit = bas + 3600000L;
        if (getPermissionState("takvim") != PermissionState.GRANTED) {
            // İzin yok: takvim ekranını doldurulmuş aç; kaydetmeyi kullanıcı yapar (başarı iddia edilmez)
            Intent i = new Intent(Intent.ACTION_INSERT, CalendarContract.Events.CONTENT_URI)
                .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, bas)
                .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, bit)
                .putExtra(CalendarContract.Events.TITLE, baslik);
            JSObject o = new JSObject();
            o.put("dogrudan", false);
            baslat(call, i, o);
            return;
        }
        final long basF = bas; final long bitF = bit;
        new Thread(() -> {
            try {
                long takvimId = yazilabilirTakvim();
                if (takvimId < 0) { call.reject("Yazılabilir takvim yok", "takvim_yok"); return; }
                ContentValues v = new ContentValues();
                v.put(CalendarContract.Events.DTSTART, basF);
                v.put(CalendarContract.Events.DTEND, bitF);
                v.put(CalendarContract.Events.TITLE, baslik);
                v.put(CalendarContract.Events.CALENDAR_ID, takvimId);
                v.put(CalendarContract.Events.EVENT_TIMEZONE, TimeZone.getDefault().getID());
                Uri u = getContext().getContentResolver().insert(CalendarContract.Events.CONTENT_URI, v);
                if (u == null) { call.reject("Takvime eklenemedi", "takvim"); return; }
                long id = ContentUris.parseId(u);
                ContentValues r = new ContentValues();
                r.put(CalendarContract.Reminders.EVENT_ID, id);
                r.put(CalendarContract.Reminders.MINUTES, 10);
                r.put(CalendarContract.Reminders.METHOD, CalendarContract.Reminders.METHOD_ALERT);
                try { getContext().getContentResolver().insert(CalendarContract.Reminders.CONTENT_URI, r); } catch (Exception ignored) { }
                JSObject o = new JSObject();
                o.put("dogrudan", true);
                o.put("id", id);
                call.resolve(o);
            } catch (SecurityException e) {
                call.reject("Takvim izni yok", "izin_yok");
            } catch (Exception e) {
                call.reject("Takvime eklenemedi", "takvim");
            }
        }).start();
    }

    private long yazilabilirTakvim() {
        String[] sutun = { CalendarContract.Calendars._ID, CalendarContract.Calendars.IS_PRIMARY };
        String secim = CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL + ">=? AND " + CalendarContract.Calendars.VISIBLE + "=1";
        String[] arg = { String.valueOf(CalendarContract.Calendars.CAL_ACCESS_CONTRIBUTOR) };
        long ilk = -1;
        try (Cursor c = getContext().getContentResolver().query(CalendarContract.Calendars.CONTENT_URI, sutun, secim, arg, null)) {
            if (c != null) while (c.moveToNext()) {
                long id = c.getLong(0);
                if (ilk < 0) ilk = id;
                if (c.getInt(1) == 1) return id;
            }
        }
        return ilk;
    }

    @PluginMethod
    public void takvimSil(PluginCall call) {
        long id = call.getData().optLong("id", -1L);
        if (id < 0) { call.reject("Kayıt yok", "gecersiz"); return; }
        if (getPermissionState("takvim") != PermissionState.GRANTED) { call.reject("Takvim izni yok", "izin_yok"); return; }
        try {
            int n = getContext().getContentResolver().delete(ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, id), null, null);
            JSObject o = new JSObject();
            o.put("ok", n > 0);
            call.resolve(o);
        } catch (Exception e) {
            call.reject("Silinemedi", "takvim");
        }
    }

    // ---------------- Hatırlatıcı (Aşil bildirimi) ----------------

    @PluginMethod
    public void hatirlaticiKur(PluginCall call) {
        Integer id = call.getInt("id");
        String baslik = call.getString("baslik", "Hatırlatma");
        long zaman = call.getData().optLong("zamanMs", -1L);
        if (id == null || zaman <= System.currentTimeMillis()) { call.reject("Geçersiz zaman", "gecersiz"); return; }
        boolean tam = HatirlaticiAlici.kur(getContext(), id, baslik, zaman);
        HatirlaticiAlici.kaydet(getContext(), id, baslik, zaman);
        JSObject o = new JSObject();
        o.put("tam", tam);
        o.put("ok", true);
        call.resolve(o);
    }

    @PluginMethod
    public void hatirlaticiIptal(PluginCall call) {
        Integer id = call.getInt("id");
        if (id == null) { call.reject("Kayıt yok", "gecersiz"); return; }
        HatirlaticiAlici.iptal(getContext(), id);
        JSObject o = new JSObject();
        o.put("ok", true);
        call.resolve(o);
    }

    // ---------------- YouTube, SMS ----------------

    @PluginMethod
    public void youtubeAra(PluginCall call) {
        String sorgu = call.getString("sorgu", "");
        if (sorgu == null) sorgu = "";
        PackageManager pm = getContext().getPackageManager();
        Intent i;
        if (sorgu.isEmpty()) {
            i = pm.getLaunchIntentForPackage(YOUTUBE);
            if (i == null) i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com"));
        } else {
            i = new Intent(Intent.ACTION_SEARCH).setPackage(YOUTUBE).putExtra("query", sorgu);
            if (i.resolveActivity(pm) == null) i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/results?search_query=" + Uri.encode(sorgu)));
        }
        baslat(call, i, null);
    }

    @PluginMethod
    public void smsHazirla(PluginCall call) {
        String no = call.getString("numara");
        String metin = call.getString("metin", "");
        if (no == null || !no.matches("\\d{8,15}")) { call.reject("Geçersiz numara", "gecersiz"); return; }
        Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:+" + no)).putExtra("sms_body", metin);
        baslat(call, i, null);
    }

    // ---------------- Ses seviyesi ve ayar panelleri ----------------

    @PluginMethod
    public void sesSeviyesi(PluginCall call) {
        String yon = call.getString("yon", "ac");
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (am == null) { call.reject("Ses servisi yok", "uygulama_yok"); return; }
        try {
            int bayrak = AudioManager.FLAG_SHOW_UI;
            switch (yon == null ? "ac" : yon) {
                case "artir": am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE, bayrak); break;
                case "azalt": am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER, bayrak); break;
                case "sessiz": am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_MUTE, bayrak); break;
                default:
                    am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_UNMUTE, 0);
                    int azami = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                    if (am.getStreamVolume(AudioManager.STREAM_MUSIC) < azami / 3) am.setStreamVolume(AudioManager.STREAM_MUSIC, azami / 2, bayrak);
            }
            JSObject o = new JSObject();
            o.put("seviye", am.getStreamVolume(AudioManager.STREAM_MUSIC));
            o.put("azami", am.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
            call.resolve(o);
        } catch (SecurityException e) {
            call.reject("Rahatsız Etmeyin modu sesi değiştirmeye izin vermiyor", "izin_yok");
        }
    }

    @PluginMethod
    public void ayarPaneli(PluginCall call) {
        String tur = call.getString("tur", "wifi");
        Intent i;
        if ("bluetooth".equals(tur)) i = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);
        else if ("internet".equals(tur)) i = Build.VERSION.SDK_INT >= 29 ? new Intent(Settings.Panel.ACTION_INTERNET_CONNECTIVITY) : new Intent(Settings.ACTION_WIRELESS_SETTINGS);
        else i = Build.VERSION.SDK_INT >= 29 ? new Intent(Settings.Panel.ACTION_WIFI) : new Intent(Settings.ACTION_WIFI_SETTINGS);
        baslat(call, i, null);
    }

    // ---------------- Derin arama ----------------

    private volatile long sonGuncelleme = 0;
    private static final long GUNCELLEME_ARALIGI = 5 * 60 * 1000;

    @PluginMethod
    public void dizinDurumu(PluginCall call) {
        new Thread(() -> {
            JSObject o = AramaDizini.al(getContext()).ozet();
            o.put("klasorSayisi", Dizinleyici.klasorler(getContext()).length());
            call.resolve(o);
        }).start();
    }

    /** Dizini şimdi günceller (artımlı). */
    @PluginMethod
    public void dizinle(PluginCall call) {
        new Thread(() -> {
            JSObject o = new JSObject();
            o.put("kaynakDurumu", Dizinleyici.guncelle(getContext()));
            sonGuncelleme = System.currentTimeMillis();
            o.put("ozet", AramaDizini.al(getContext()).ozet());
            call.resolve(o);
        }).start();
    }

    /** {fts, kaynaklar[], baslangicMs, bitisMs, kisiNumaralari[], kisiAdlari[], yon, limit} -> {sonuclar[], kaynakDurumu} */
    @PluginMethod
    public void aramaYap(PluginCall call) {
        String fts = call.getString("fts", "");
        List<String> kaynaklar = liste(call.getArray("kaynaklar"));
        List<String> numaralar = liste(call.getArray("kisiNumaralari"));
        List<String> adlar = liste(call.getArray("kisiAdlari"));
        Long bas = call.getData().isNull("baslangicMs") || !call.getData().has("baslangicMs") ? null : call.getData().optLong("baslangicMs");
        Long bit = call.getData().isNull("bitisMs") || !call.getData().has("bitisMs") ? null : call.getData().optLong("bitisMs");
        String yon = call.getData().isNull("yon") ? null : call.getString("yon");
        int limit = call.getInt("limit", 20);
        new Thread(() -> {
            try {
                JSObject durum = null;
                if (System.currentTimeMillis() - sonGuncelleme > GUNCELLEME_ARALIGI) {
                    durum = Dizinleyici.guncelle(getContext());
                    sonGuncelleme = System.currentTimeMillis();
                }
                JSObject o = new JSObject();
                o.put("sonuclar", AramaDizini.al(getContext()).ara(fts, kaynaklar, bas, bit, numaralar, adlar, yon, limit));
                if (durum != null) o.put("kaynakDurumu", durum);
                else {
                    JSObject wp = new JSObject(); wp.put("erisim", true); wp.put("kapsam", "bildirim");
                    JSObject d = new JSObject(); d.put("whatsapp", wp); o.put("kaynakDurumu", d);
                }
                call.resolve(o);
            } catch (Exception e) {
                call.reject("Arama yapılamadı: " + e.getMessage(), "arama_hatasi");
            }
        }).start();
    }

    private static List<String> liste(JSArray a) {
        List<String> l = new ArrayList<>();
        if (a == null) return l;
        try { for (Object x : a.toList()) if (x != null) l.add(String.valueOf(x)); } catch (Exception ignored) { }
        return l;
    }

    /** WhatsApp > Sohbeti dışa aktar ile kaydedilen .txt/.zip dosyasını seçtirip dizine ekler. */
    @PluginMethod
    public void whatsappSohbetIceAktar(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        i.putExtra(Intent.EXTRA_MIME_TYPES, new String[] { "text/plain", "application/zip", "application/x-zip-compressed" });
        startActivityForResult(call, i, "sohbetSecildi");
    }

    @ActivityCallback
    private void sohbetSecildi(PluginCall call, ActivityResult r) {
        if (call == null) return;
        if (r.getResultCode() != Activity.RESULT_OK || r.getData() == null || r.getData().getData() == null) { call.reject("Dosya seçilmedi", "iptal"); return; }
        Uri u = r.getData().getData();
        new Thread(() -> {
            try { call.resolve(Dizinleyici.sohbetIceAktar(getContext(), u)); }
            catch (Exception e) { call.reject("Sohbet dosyası okunamadı: " + e.getMessage(), "okunamadi"); }
        }).start();
    }

    /** Aranacak klasörü kullanıcıya seçtirir (Android tüm dosyalara erişimi kısıtlar; MANAGE_EXTERNAL_STORAGE kullanılmaz). */
    @PluginMethod
    public void klasorEkle(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        startActivityForResult(call, i, "klasorSecildi");
    }

    @ActivityCallback
    private void klasorSecildi(PluginCall call, ActivityResult r) {
        if (call == null) return;
        if (r.getResultCode() != Activity.RESULT_OK || r.getData() == null || r.getData().getData() == null) { call.reject("Klasör seçilmedi", "iptal"); return; }
        Uri u = r.getData().getData();
        try {
            getContext().getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (SecurityException e) { call.reject("Klasör izni alınamadı", "izin_yok"); return; }
        Dizinleyici.klasorEkle(getContext(), u.toString());
        sonGuncelleme = 0; // sonraki aramada klasör taransın
        JSObject o = new JSObject();
        o.put("klasorSayisi", Dizinleyici.klasorler(getContext()).length());
        call.resolve(o);
    }

    /** Dizini ve seçili klasör listesini tamamen siler (orijinal mesajlara/dosyalara dokunmaz). */
    @PluginMethod
    public void dizinSil(PluginCall call) {
        Context c = getContext();
        AramaDizini.al(c).hepsiniSil(c);
        try {
            org.json.JSONArray a = Dizinleyici.klasorler(c);
            for (int i = 0; i < a.length(); i++) {
                try { c.getContentResolver().releasePersistableUriPermission(Uri.parse(a.optString(i)), Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (Exception ignored) { }
            }
        } catch (Exception ignored) { }
        c.getSharedPreferences(Dizinleyici.TERCIH, Context.MODE_PRIVATE).edit().clear().apply();
        sonGuncelleme = 0;
        call.resolve(new JSObject());
    }

    // ---------------- Ortak ----------------

    private void baslat(PluginCall call, Intent i, JSObject sonuc) {
        try {
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve(sonuc != null ? sonuc : new JSObject());
        } catch (ActivityNotFoundException e) {
            call.reject("Bu işlemi yapacak uygulama bulunamadı", "uygulama_yok");
        } catch (SecurityException e) {
            call.reject("Bu işlem için izin yok", "izin_yok");
        }
    }
}
