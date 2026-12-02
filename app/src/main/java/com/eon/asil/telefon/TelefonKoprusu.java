package com.eon.asil.telefon;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.SearchManager;
import android.app.role.RoleManager;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.AlarmClock;
import android.provider.CalendarContract;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.provider.Settings;
import android.speech.SpeechRecognizer;

import androidx.core.content.ContextCompat;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TimeZone;

/**
 * Aşil Mobile telefon işlemleri (rehber, arama, WhatsApp, takvim, SMS, fener, ses, paneller, derin arama dizini).
 * Sayfadaki telefon asistanı karar verir; bu sınıf yalnızca yürütür. Hiçbir veri dış servise gönderilmez.
 * (Aşil Mobile v0.4 AsilTelefonPlugin'den Capacitor'suz uyarlandı.)
 */
public final class TelefonKoprusu {

    /** Etkinlik tarafı: izin isteme ve sonuç bekleyen ekran açma. */
    public interface Ev {
        Activity etkinlik();
        void izinIste(String[] izinler, Runnable sonra);
        void sonucIcinBaslat(Intent i, SonucDinleyici d);
    }
    public interface SonucDinleyici { void sonuc(int kod, Intent veri); }

    static final String[] WHATSAPP_PAKETLERI = { "com.whatsapp", "com.whatsapp.w4b" };
    static final String YT_MUZIK = "com.google.android.apps.youtube.music";
    static final String HARITALAR = "com.google.android.apps.maps";
    static final String YOUTUBE = "com.google.android.youtube";
    private static final long GUNCELLEME_ARALIGI = 5 * 60 * 1000;
    private static volatile long sonGuncelleme = 0;

    private final Ev ev;
    private final Context ctx;

    public TelefonKoprusu(Ev ev) { this.ev = ev; this.ctx = ev.etkinlik().getApplicationContext(); }

    private Context getContext() { return ctx; }

    // ---------------- izinler ----------------
    private static String[] izinler(String alias) {
        switch (alias) {
            case "mikrofon": return new String[] { Manifest.permission.RECORD_AUDIO };
            case "telefon": return new String[] { Manifest.permission.CALL_PHONE };
            case "kisiler": return new String[] { Manifest.permission.READ_CONTACTS };
            case "takvim": return new String[] { Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR };
            case "bildirim": return Build.VERSION.SDK_INT >= 33 ? new String[] { "android.permission.POST_NOTIFICATIONS" } : new String[0];
            case "sms": return new String[] { Manifest.permission.READ_SMS };
            case "aramaGecmisi": return new String[] { Manifest.permission.READ_CALL_LOG };
            case "konum": return new String[] { Manifest.permission.ACCESS_COARSE_LOCATION };
            case "medya": return Build.VERSION.SDK_INT >= 33 ? new String[] { "android.permission.READ_MEDIA_IMAGES" } : new String[] { Manifest.permission.READ_EXTERNAL_STORAGE };
            default: return new String[0];
        }
    }
    private boolean izinVar(String alias) {
        for (String p : izinler(alias)) if (ContextCompat.checkSelfPermission(ctx, p) != PackageManager.PERMISSION_GRANTED) return false;
        return true;
    }
    private String izinDurumu(String alias) { return izinVar(alias) ? "granted" : "prompt"; }

    /** Tek giriş noktası. Bilinmeyen yöntem reddedilir. */
    public void calistir(String yontem, Cagri call) {
        try {
            switch (yontem) {
                case "durum": call.resolve(durumNesnesi()); break;
                case "izinIste": izinIste(call); break;
                case "ayarAc": ayarAc(call); break;
                case "kisileriGetir": kisileriGetir(call); break;
                case "ara": ara(call); break;
                case "whatsappMesaj": whatsappMesaj(call); break;
                case "whatsappSohbetAc": whatsappSohbetAc(call); break;
                case "bildirimdeAra": bildirimdeAra(call); break;
                case "uygulamalariGetir": uygulamalariGetir(call); break;
                case "uygulamaAc": uygulamaAc(call); break;
                case "muzikCal": muzikCal(call); break;
                case "rota": rota(call); break;
                case "alarmKur": alarmKur(call); break;
                case "zamanlayici": zamanlayici(call); break;
                case "fener": fener(call); break;
                case "takvimEkle": takvimEkle(call); break;
                case "takvimSil": takvimSil(call); break;
                case "youtubeAra": youtubeAra(call); break;
                case "smsHazirla": smsHazirla(call); break;
                case "sesSeviyesi": sesSeviyesi(call); break;
                case "ayarPaneli": ayarPaneli(call); break;
                case "dizinDurumu": dizinDurumu(call); break;
                case "dizinle": dizinle(call); break;
                case "aramaYap": aramaYap(call); break;
                case "whatsappSohbetIceAktar": whatsappSohbetIceAktar(call); break;
                case "klasorEkle": klasorEkle(call); break;
                case "dizinSil": dizinSil(call); break;
                default: call.reject("Bilinmeyen işlem: " + yontem, "gecersiz");
            }
        } catch (Exception e) {
            call.reject("İşlem yapılamadı", "hata");
        }
    }

    // ---------------- durum ----------------
    private JSObject durumNesnesi() {
        Context c = getContext();
        JSObject o = new JSObject();
        o.put("mikrofon", izinDurumu("mikrofon"));
        o.put("telefon", izinDurumu("telefon"));
        o.put("kisiler", izinDurumu("kisiler"));
        o.put("bildirim", izinDurumu("bildirim"));
        o.put("ustteGosterme", Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c));
        o.put("erisilebilirlik", false);
        o.put("bildirimErisimi", BildirimDinleyici.erisimVarMi(c));
        o.put("konusmaTanima", SpeechRecognizer.isRecognitionAvailable(c));
        o.put("whatsapp", whatsappPaketi() != null);
        o.put("takvim", izinDurumu("takvim"));
        o.put("konum", izinDurumu("konum"));
        o.put("sdk", Build.VERSION.SDK_INT);
        o.put("uretici", Build.MANUFACTURER);
        o.put("model", Build.MODEL);
        o.put("hyperOs", hyperOsMu());
        o.put("rolAsistan", asistanRoluVar(c));
        o.put("asistanServisi", asistanRoluVar(c));
        o.put("pilMuaf", pilMuaf(c));
        o.put("tamAlarm", tamAlarmIzni(c));
        PackageManager pm = c.getPackageManager();
        o.put("smsUygulama", new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:")).resolveActivity(pm) != null);
        o.put("saatUygulamasi", new Intent(AlarmClock.ACTION_SET_ALARM).resolveActivity(pm) != null);
        o.put("harita", paketVar(HARITALAR));
        o.put("ytMuzik", paketVar(YT_MUZIK));
        o.put("youtube", paketVar(YOUTUBE));
        o.put("fenerVar", fenerVarMi());
        o.put("sms", izinDurumu("sms"));
        o.put("aramaGecmisi", izinDurumu("aramaGecmisi"));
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

    private void izinIste(Cagri call) {
        JSArray dizi = call.getArray("izinler");
        List<String> liste = new ArrayList<>();
        if (dizi != null) for (Object x : dizi.toList()) {
            String a = String.valueOf(x);
            if (izinVar(a)) continue;
            for (String p : izinler(a)) liste.add(p);
        }
        if (liste.isEmpty()) { call.resolve(durumNesnesi()); return; }
        ev.izinIste(liste.toArray(new String[0]), () -> call.resolve(durumNesnesi()));
    }

    /** Kullanıcının elle açması gereken özel izin ekranları. */
    private void ayarAc(Cagri call) {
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
                i = new Intent("android.settings.MANAGE_DEFAULT_APPS_SETTINGS");
                if (i.resolveActivity(c.getPackageManager()) == null) i = new Intent(Settings.ACTION_VOICE_INPUT_SETTINGS);
                break;
            case "tam_alarm":
                i = Build.VERSION.SDK_INT >= 31
                    ? new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + c.getPackageName()))
                    : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
                break;
            case "hyperos_izinler":
                i = new Intent("miui.intent.action.APP_PERM_EDITOR")
                    .setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
                    .putExtra("extra_pkgname", c.getPackageName());
                break;
            case "hyperos_otobaslat":
                i = new Intent().setClassName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity");
                break;
            case "klasor_ekle":
                klasorEkle(call);
                return;
            default:
                i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
        }
        if (i.resolveActivity(c.getPackageManager()) == null) i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
        baslat(call, i, null);
    }

    // ---------------- Rehber ----------------
    private void kisileriGetir(Cagri call) {
        if (!izinVar("kisiler")) { call.reject("Rehber izni yok", "izin_yok"); return; }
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
    private void ara(Cagri call) {
        String no = call.getString("numara");
        if (no == null || no.isEmpty()) { call.reject("Numara yok", "gecersiz"); return; }
        boolean dogrudan = izinVar("telefon");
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

    private void whatsappMesaj(Cagri call) {
        String no = call.getString("numara");
        String metin = call.getString("metin", "");
        String paket = whatsappPaketi();
        if (paket == null) { call.reject("WhatsApp yüklü değil", "whatsapp_yok"); return; }
        if (no == null || !no.matches("\\d{8,15}")) { call.reject("Geçersiz numara", "gecersiz"); return; }
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://api.whatsapp.com/send?phone=" + no + "&text=" + Uri.encode(metin)));
        i.setPackage(paket);
        JSObject o = new JSObject();
        o.put("otomatik", false);   // otomatik gönderim (erişilebilirlik) bu sürümde yok: Gönder'e kullanıcı basar
        baslat(call, i, o);
    }

    private void whatsappSohbetAc(Cagri call) {
        String no = call.getString("numara");
        String paket = whatsappPaketi();
        if (paket == null) { call.reject("WhatsApp yüklü değil", "whatsapp_yok"); return; }
        if (no == null || !no.matches("\\d{8,15}")) { call.reject("Geçersiz numara", "gecersiz"); return; }
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://api.whatsapp.com/send?phone=" + no));
        i.setPackage(paket);
        baslat(call, i, null);
    }

    private void bildirimdeAra(Cagri call) {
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
    private void uygulamalariGetir(Cagri call) {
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

    private void uygulamaAc(Cagri call) {
        String paket = call.getString("paket");
        Intent i = paket == null ? null : getContext().getPackageManager().getLaunchIntentForPackage(paket);
        if (i == null) { call.reject("Uygulama bulunamadı", "uygulama_yok"); return; }
        baslat(call, i, null);
    }

    private void muzikCal(Cagri call) {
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

    private void rota(Cagri call) {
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
    private void alarmKur(Cagri call) {
        Integer saat = call.getInt("saat"); Integer dakika = call.getInt("dakika", 0);
        if (saat == null || saat < 0 || saat > 23 || dakika == null || dakika < 0 || dakika > 59) { call.reject("Geçersiz saat", "gecersiz"); return; }
        Intent i = new Intent(AlarmClock.ACTION_SET_ALARM)
            .putExtra(AlarmClock.EXTRA_HOUR, saat)
            .putExtra(AlarmClock.EXTRA_MINUTES, dakika)
            .putExtra(AlarmClock.EXTRA_MESSAGE, call.getString("etiket", "Aşil"))
            .putExtra(AlarmClock.EXTRA_SKIP_UI, true);
        baslat(call, i, null);
    }

    private void zamanlayici(Cagri call) {
        Integer sn = call.getInt("saniye");
        if (sn == null || sn < 1 || sn > 86400) { call.reject("Geçersiz süre", "gecersiz"); return; }
        Intent i = new Intent(AlarmClock.ACTION_SET_TIMER)
            .putExtra(AlarmClock.EXTRA_LENGTH, sn)
            .putExtra(AlarmClock.EXTRA_MESSAGE, call.getString("etiket", "Aşil"))
            .putExtra(AlarmClock.EXTRA_SKIP_UI, true);
        baslat(call, i, null);
    }

    private void fener(Cagri call) {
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
    private void takvimEkle(Cagri call) {
        String baslik = call.getString("baslik", "Etkinlik");
        long bas = call.getData().optLong("baslangicMs", -1L);
        long bit = call.getData().optLong("bitisMs", -1L);
        if (bas <= 0) { call.reject("Başlangıç zamanı yok", "gecersiz"); return; }
        if (bit <= bas) bit = bas + 3600000L;
        if (!izinVar("takvim")) {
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

    private void takvimSil(Cagri call) {
        long id = call.getData().optLong("id", -1L);
        if (id < 0) { call.reject("Kayıt yok", "gecersiz"); return; }
        if (!izinVar("takvim")) { call.reject("Takvim izni yok", "izin_yok"); return; }
        try {
            int n = getContext().getContentResolver().delete(ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, id), null, null);
            JSObject o = new JSObject();
            o.put("ok", n > 0);
            call.resolve(o);
        } catch (Exception e) {
            call.reject("Silinemedi", "takvim");
        }
    }

    // ---------------- YouTube, SMS ----------------
    private void youtubeAra(Cagri call) {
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

    private void smsHazirla(Cagri call) {
        String no = call.getString("numara");
        String metin = call.getString("metin", "");
        if (no == null || !no.matches("\\d{8,15}")) { call.reject("Geçersiz numara", "gecersiz"); return; }
        Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:+" + no)).putExtra("sms_body", metin);
        baslat(call, i, null);
    }

    // ---------------- Ses seviyesi ve ayar panelleri ----------------
    private void sesSeviyesi(Cagri call) {
        String yon = call.getString("yon", "ac");
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (am == null) { call.reject("Ses servisi yok", "uygulama_yok"); return; }
        try {
            int bayrak = AudioManager.FLAG_SHOW_UI;
            // Zil sesi ayrı akış; sessiz / titreşim zil modunu değiştirir (Rahatsız Etmeyin açıksa Android reddedebilir)
            int akis = "zil".equals(call.getString("kanal", "medya")) ? AudioManager.STREAM_RING : AudioManager.STREAM_MUSIC;
            int azami = am.getStreamMaxVolume(akis);
            switch (yon == null ? "ac" : yon) {
                case "artir": am.adjustStreamVolume(akis, AudioManager.ADJUST_RAISE, bayrak); break;
                case "azalt": am.adjustStreamVolume(akis, AudioManager.ADJUST_LOWER, bayrak); break;
                case "sessiz": am.adjustStreamVolume(akis, AudioManager.ADJUST_MUTE, bayrak); break;
                case "titresim": am.setRingerMode(AudioManager.RINGER_MODE_VIBRATE); break;
                case "en_yuksek": am.adjustStreamVolume(akis, AudioManager.ADJUST_UNMUTE, 0); am.setStreamVolume(akis, azami, bayrak); break;
                case "en_dusuk": am.setStreamVolume(akis, Math.max(1, azami / 15), bayrak); break;
                case "seviye": {
                    int yz = Math.max(0, Math.min(100, call.getInt("yuzde", 50)));
                    am.adjustStreamVolume(akis, AudioManager.ADJUST_UNMUTE, 0);
                    am.setStreamVolume(akis, Math.round(azami * yz / 100f), bayrak);
                    break;
                }
                default:
                    am.adjustStreamVolume(akis, AudioManager.ADJUST_UNMUTE, 0);
                    if (am.getStreamVolume(akis) < azami / 3) am.setStreamVolume(akis, azami / 2, bayrak);
            }
            JSObject o = new JSObject();
            o.put("seviye", am.getStreamVolume(akis));
            o.put("azami", azami);
            call.resolve(o);
        } catch (SecurityException e) {
            call.reject("Rahatsız Etmeyin modu sesi değiştirmeye izin vermiyor", "izin_yok");
        }
    }

    private void ayarPaneli(Cagri call) {
        String tur = call.getString("tur", "wifi");
        Intent i;
        if ("bluetooth".equals(tur)) i = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);
        else if ("ucak".equals(tur)) i = new Intent(Settings.ACTION_AIRPLANE_MODE_SETTINGS);
        else if ("konum".equals(tur)) i = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
        else if ("nfc".equals(tur)) i = new Intent(Settings.ACTION_NFC_SETTINGS);
        else if ("ekran".equals(tur)) i = new Intent(Settings.ACTION_DISPLAY_SETTINGS);
        else if ("hotspot".equals(tur)) i = new Intent(Settings.ACTION_WIRELESS_SETTINGS);   // erişim noktası için herkese açık doğrudan ekran yok
        else if ("internet".equals(tur)) i = Build.VERSION.SDK_INT >= 29 ? new Intent(Settings.Panel.ACTION_INTERNET_CONNECTIVITY) : new Intent(Settings.ACTION_WIRELESS_SETTINGS);
        else i = Build.VERSION.SDK_INT >= 29 ? new Intent(Settings.Panel.ACTION_WIFI) : new Intent(Settings.ACTION_WIFI_SETTINGS);
        baslat(call, i, null);
    }

    // ---------------- Derin arama ----------------
    private void dizinDurumu(Cagri call) {
        new Thread(() -> {
            JSObject o = AramaDizini.al(getContext()).ozet();
            o.put("klasorSayisi", Dizinleyici.klasorler(getContext()).length());
            call.resolve(o);
        }).start();
    }

    private void dizinle(Cagri call) {
        new Thread(() -> {
            try {
                JSObject o = new JSObject();
                o.put("kaynakDurumu", Dizinleyici.guncelle(getContext()));
                sonGuncelleme = System.currentTimeMillis();
                o.put("ozet", AramaDizini.al(getContext()).ozet());
                call.resolve(o);
            } catch (Exception e) { call.reject("Dizinlenemedi: " + e.getMessage(), "dizin"); }
        }).start();
    }

    private void aramaYap(Cagri call) {
        String fts = call.getString("fts", "");
        List<String> kaynaklar = liste(call.getArray("kaynaklar"));
        List<String> numaralar = liste(call.getArray("kisiNumaralari"));
        List<String> adlar = liste(call.getArray("kisiAdlari"));
        JSONObject d = call.getData();
        Long bas = d.isNull("baslangicMs") || !d.has("baslangicMs") ? null : d.optLong("baslangicMs");
        Long bit = d.isNull("bitisMs") || !d.has("bitisMs") ? null : d.optLong("bitisMs");
        String yon = d.isNull("yon") ? null : call.getString("yon");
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
                    JSObject dd = new JSObject(); dd.put("whatsapp", wp); o.put("kaynakDurumu", dd);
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
        for (Object x : a.toList()) if (x != null && x != JSONObject.NULL) l.add(String.valueOf(x));
        return l;
    }

    /** WhatsApp > Sohbeti dışa aktar ile kaydedilen .txt/.zip dosyasını seçtirip dizine ekler. */
    private void whatsappSohbetIceAktar(Cagri call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        i.putExtra(Intent.EXTRA_MIME_TYPES, new String[] { "text/plain", "application/zip", "application/x-zip-compressed" });
        ev.sonucIcinBaslat(i, (kod, veri) -> {
            if (kod != Activity.RESULT_OK || veri == null || veri.getData() == null) { call.reject("Dosya seçilmedi", "iptal"); return; }
            Uri u = veri.getData();
            new Thread(() -> {
                try { call.resolve(Dizinleyici.sohbetIceAktar(getContext(), u)); }
                catch (Exception e) { call.reject("Sohbet dosyası okunamadı: " + e.getMessage(), "okunamadi"); }
            }).start();
        });
    }

    /** Aranacak klasörü kullanıcıya seçtirir (MANAGE_EXTERNAL_STORAGE kullanılmaz). */
    private void klasorEkle(Cagri call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        ev.sonucIcinBaslat(i, (kod, veri) -> {
            if (kod != Activity.RESULT_OK || veri == null || veri.getData() == null) { call.reject("Klasör seçilmedi", "iptal"); return; }
            Uri u = veri.getData();
            try {
                getContext().getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } catch (SecurityException e) { call.reject("Klasör izni alınamadı", "izin_yok"); return; }
            Dizinleyici.klasorEkle(getContext(), u.toString());
            sonGuncelleme = 0;
            JSObject o = new JSObject();
            o.put("klasorSayisi", Dizinleyici.klasorler(getContext()).length());
            call.resolve(o);
        });
    }

    /** Dizini ve seçili klasör listesini tamamen siler (orijinal mesajlara/dosyalara dokunmaz). */
    private void dizinSil(Cagri call) {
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
    private void baslat(Cagri call, Intent i, JSObject sonuc) {
        Activity a = ev.etkinlik();
        a.runOnUiThread(() -> {
            try {
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                a.startActivity(i);
                call.resolve(sonuc != null ? sonuc : new JSObject());
            } catch (ActivityNotFoundException e) {
                call.reject("Bu işlemi yapacak uygulama bulunamadı", "uygulama_yok");
            } catch (SecurityException e) {
                call.reject("Bu işlem için izin yok", "izin_yok");
            }
        });
    }
}
