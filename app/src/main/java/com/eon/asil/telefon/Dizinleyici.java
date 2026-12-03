package com.eon.asil.telefon;

import android.Manifest;
import android.content.ContentResolver;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.net.Uri;
import android.os.Build;
import android.provider.CalendarContract;
import android.provider.CallLog;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.provider.OpenableColumns;

import androidx.core.content.ContextCompat;


import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.Calendar;
import java.util.Deque;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Derin arama dizinleyicisi. Her kaynak yalnızca izni varsa okunur; izin yoksa atlanır ve durumda "erişim yok" bildirilir.
 * Artımlı çalışır: SMS, arama geçmişi, bildirimler ve fotoğraflar için son dizinlenen zamandan sonrası alınır.
 * Takvim ve klasörler değişebildiği için her seferinde baştan dizinlenir.
 * Root, gizli API veya başka uygulamanın özel verisine erişim YOKTUR. WhatsApp'ın kendi veritabanı okunmaz.
 */
final class Dizinleyici {
    private static final Object KILIT = new Object();
    static final String TERCIH = "asil_arama";
    private static final long YIL = 365L * 24 * 3600 * 1000;
    private static final int AZAMI_DOSYA = 5000;
    // Aşama 8.1: bir güncellemede en çok bu kadar süre / dosya içerik okunur; kalanlar sonraki aramada (önbellek sayesinde hızlanır)
    private static final long ICERIK_SURE_MS = 6000;
    private static final int ICERIK_AZAMI = 40;
    static volatile int bekleyenBelge = 0;
    // Aşama 8.2: fotoğraf yazısı arka planda, aramayı bekletmeden okunur
    private static final java.util.concurrent.atomic.AtomicBoolean OCR_CALISIYOR = new java.util.concurrent.atomic.AtomicBoolean(false);
    private static final int OCR_PIL_AZAMI = 60, OCR_SARJ_AZAMI = 600, OCR_TARAMA = 3000;
    static volatile int bekleyenFoto = -1;

    private Dizinleyici() { }

    private static boolean izin(Context c, String p) {
        return ContextCompat.checkSelfPermission(c, p) == PackageManager.PERMISSION_GRANTED;
    }

    static boolean medyaIzni(Context c) {
        return Build.VERSION.SDK_INT >= 33 ? izin(c, "android.permission.READ_MEDIA_IMAGES") : izin(c, Manifest.permission.READ_EXTERNAL_STORAGE);
    }

    /** Tüm kaynakları günceller; her kaynağın erişim durumunu döndürür. */
    static JSObject guncelle(Context c) {
        JSObject durum = new JSObject();
        synchronized (KILIT) {
            AramaDizini dz = AramaDizini.al(c);
            durum.put("sms", kaynak(c, dz, "sms", izin(c, Manifest.permission.READ_SMS), "SMS okuma izni yok."));
            durum.put("arama_gecmisi", kaynak(c, dz, "arama_gecmisi", izin(c, Manifest.permission.READ_CALL_LOG), "Arama geçmişi izni yok."));
            durum.put("takvim", kaynak(c, dz, "takvim", izin(c, Manifest.permission.READ_CALENDAR), "Takvim izni yok."));
            boolean bild = BildirimDinleyici.erisimVarMi(c);
            JSObject wp = kaynak(c, dz, "whatsapp", true, null);
            wp.put("kapsam", "bildirim");
            if (!bild) wp.put("not", "Bildirim erişimi kapalı; yalnızca içe aktarılan sohbetler aranır.");
            durum.put("whatsapp", wp);
            durum.put("eposta", kaynak(c, dz, "eposta", bild, "Bildirim erişimi kapalı; e-postalar bildirimlerinden okunur."));
            JSObject ft = kaynak(c, dz, "fotograf", medyaIzni(c), "Fotoğraf erişim izni yok.");
            if (bekleyenFoto > 0) ft.put("bekleyen", bekleyenFoto);   // yazısı henüz okunmamış fotoğraf
            durum.put("fotograf", ft);
            JSObject bl = kaynak(c, dz, "belge", klasorler(c).length() > 0, "Aranacak klasör seçilmedi.");
            if (bekleyenBelge > 0) bl.put("bekleyen", bekleyenBelge);   // içeriği henüz okunmamış belge sayısı
            durum.put("belge", bl);
        }
        if (medyaIzni(c)) fotoYazilariniOku(c);
        return durum;
    }

    private static JSObject kaynak(Context c, AramaDizini dz, String ad, boolean erisim, String sebep) {
        JSObject o = new JSObject();
        o.put("erisim", erisim);
        if (!erisim) { o.put("aciklama", sebep); return o; }
        SQLiteDatabase db = dz.getWritableDatabase();
        db.beginTransaction();
        int eklenen = 0;
        try {
            long son = dz.sonZaman(ad);
            long yeniSon = son;
            switch (ad) {
                case "sms": { long[] r = sms(c, dz, db, son); eklenen = (int) r[0]; yeniSon = Math.max(son, r[1]); break; }
                case "arama_gecmisi": { long[] r = aramalar(c, dz, db, son); eklenen = (int) r[0]; yeniSon = Math.max(son, r[1]); break; }
                case "takvim": dz.kaynagiSil(db, "takvim"); eklenen = takvim(c, dz, db); break;
                case "whatsapp": { long[] r = bildirimler(c, dz, db, son); eklenen = (int) r[0]; yeniSon = Math.max(son, r[1]); break; }
                case "eposta": { long[] r = epostalar(c, dz, db, son); eklenen = (int) r[0]; yeniSon = Math.max(son, r[1]); break; }
                case "fotograf": { long[] r = fotograflar(c, dz, db, son); eklenen = (int) r[0]; yeniSon = Math.max(son, r[1]); break; }
                case "belge": dz.kaynagiSil(db, "belge"); eklenen = klasorleriTara(c, dz, db); break;
                default: break;
            }
            dz.durumYaz(db, ad, yeniSon);
            db.setTransactionSuccessful();
        } catch (SecurityException e) {
            o.put("erisim", false);
            o.put("aciklama", "İzin geri alınmış.");
        } catch (Exception e) {
            o.put("hata", String.valueOf(e.getMessage()));
        } finally {
            db.endTransaction();
        }
        o.put("eklenen", eklenen);
        return o;
    }

    // ---------------- SMS ----------------
    private static long[] sms(Context c, AramaDizini dz, SQLiteDatabase db, long son) {
        long n = 0; long enSon = son;
        Uri u = Uri.parse("content://sms");
        try (Cursor k = c.getContentResolver().query(u, new String[] { "_id", "address", "body", "date", "type" }, "date > ?", new String[] { String.valueOf(son) }, "date ASC")) {
            if (k == null) return new long[] { 0, son };
            while (k.moveToNext()) {
                long zaman = k.getLong(3);
                int tip = k.getInt(4);
                String yon = tip == 1 ? "gelen" : tip == 2 ? "giden" : null;
                String no = k.getString(1);
                if (dz.ekle(db, "sms", "sms:" + k.getLong(0), kisiAdi(c, no), no, k.getString(2), null, zaman, yon, null)) n++;
                enSon = Math.max(enSon, zaman);
            }
        }
        return new long[] { n, enSon };
    }

    // ---------------- Arama geçmişi ----------------
    private static long[] aramalar(Context c, AramaDizini dz, SQLiteDatabase db, long son) {
        long n = 0; long enSon = son;
        String[] s = { CallLog.Calls._ID, CallLog.Calls.NUMBER, CallLog.Calls.CACHED_NAME, CallLog.Calls.DATE, CallLog.Calls.TYPE, CallLog.Calls.DURATION };
        try (Cursor k = c.getContentResolver().query(CallLog.Calls.CONTENT_URI, s, CallLog.Calls.DATE + " > ?", new String[] { String.valueOf(son) }, CallLog.Calls.DATE + " ASC")) {
            if (k == null) return new long[] { 0, son };
            while (k.moveToNext()) {
                int tip = k.getInt(4);
                long sure = k.getLong(5);
                String yon; String etiket;
                if (tip == CallLog.Calls.OUTGOING_TYPE) { yon = "giden"; etiket = "Giden arama"; }
                else if (tip == CallLog.Calls.MISSED_TYPE || tip == CallLog.Calls.REJECTED_TYPE) { yon = "gelen"; etiket = "Cevapsız arama"; }
                else { yon = "gelen"; etiket = "Gelen arama"; }
                String metin = etiket + (sure > 0 ? ", " + Math.max(1, sure / 60) + " dk" : "");
                String ad = k.getString(2);
                long zaman = k.getLong(3);
                if (dz.ekle(db, "arama_gecmisi", "ag:" + k.getLong(0), ad, k.getString(1), metin, null, zaman, yon, null)) n++;
                enSon = Math.max(enSon, zaman);
            }
        }
        return new long[] { n, enSon };
    }

    // ---------------- Takvim (son 2 yıl + gelecek 1 yıl) ----------------
    private static int takvim(Context c, AramaDizini dz, SQLiteDatabase db) {
        int n = 0;
        long simdi = System.currentTimeMillis();
        String[] s = { CalendarContract.Events._ID, CalendarContract.Events.TITLE, CalendarContract.Events.DESCRIPTION, CalendarContract.Events.EVENT_LOCATION, CalendarContract.Events.DTSTART };
        try (Cursor k = c.getContentResolver().query(CalendarContract.Events.CONTENT_URI, s,
                CalendarContract.Events.DTSTART + " > ? AND " + CalendarContract.Events.DTSTART + " < ? AND " + CalendarContract.Events.DELETED + " = 0",
                new String[] { String.valueOf(simdi - 2 * YIL), String.valueOf(simdi + YIL) }, null)) {
            if (k == null) return 0;
            while (k.moveToNext()) {
                String baslik = k.getString(1);
                String aciklama = bos(k.getString(2)) + (k.getString(3) == null ? "" : " — " + k.getString(3));
                if (dz.ekle(db, "takvim", "ev:" + k.getLong(0), null, null, aciklama.trim(), baslik, k.getLong(4), null, null)) n++;
            }
        }
        return n;
    }

    // ---------------- E-posta (Aşama 9.3): bildirimdeki gönderen + konu + önizleme ----------------
    private static long[] epostalar(Context c, AramaDizini dz, SQLiteDatabase db, long son) {
        long n = 0; long enSon = son;
        for (JSONObject o : BildirimDeposu.sonrakiler(c, son)) {
            long zaman = o.optLong("zaman");
            enSon = Math.max(enSon, zaman);
            if (!"eposta".equals(o.optString("kanal"))) continue;
            String kisi = o.optString("kisi"), metin = o.optString("metin");
            String konu = metin.contains("\n") ? metin.substring(0, metin.indexOf('\n')).trim() : metin;
            if (dz.ekle(db, "eposta", "ep:" + zaman + ":" + Integer.toHexString((kisi + metin).hashCode()), kisi, null, metin, konu, zaman, "gelen", null)) n++;
        }
        return new long[] { n, enSon };
    }

    // ---------------- WhatsApp bildirim arşivi ----------------
    private static long[] bildirimler(Context c, AramaDizini dz, SQLiteDatabase db, long son) {
        long n = 0; long enSon = son;
        List<JSONObject> l = BildirimDeposu.sonrakiler(c, son);
        for (JSONObject o : l) {
            long zaman = o.optLong("zaman");
            // Derin aramanın WhatsApp kaynağı: yalnız WhatsApp bildirimleri (SMS kendi içerik sağlayıcısından dizinlenir)
            if (!"whatsapp".equals(o.optString("kanal", "whatsapp"))) { enSon = Math.max(enSon, zaman); continue; }
            String kisi = o.optString("kisi");
            String metin = o.optString("metin");
            if (dz.ekle(db, "whatsapp", "bd:" + zaman + ":" + Integer.toHexString((kisi + metin).hashCode()), kisi, null, metin, null, zaman, "gelen", null)) n++;
            // Belge bildirimi ("📄 tapu.pdf", "tapu.pdf (2 sayfa)") belge kaynağında da aranabilsin
            Matcher m = Pattern.compile("([\\p{L}\\p{N}_ .()-]{1,80}\\.(pdf|docx?|xlsx?|jpe?g|png|zip|udf))", Pattern.CASE_INSENSITIVE).matcher(metin);
            if (m.find()) dz.ekle(db, "belge", "bdb:" + zaman + ":" + Integer.toHexString(m.group(1).hashCode()), kisi, null, "WhatsApp ile gelen belge", m.group(1).trim(), zaman, "gelen", null);
            enSon = Math.max(enSon, zaman);
        }
        return new long[] { n, enSon };
    }

    // ---------------- Fotoğraflar (ad, albüm, tarih + Aşama 8.2: fotoğraftaki yazı) ----------------
    private static long[] fotograflar(Context c, AramaDizini dz, SQLiteDatabase db, long son) {
        long n = 0; long enSon = son;
        String[] s = { MediaStore.Images.Media._ID, MediaStore.Images.Media.DISPLAY_NAME, MediaStore.Images.Media.BUCKET_DISPLAY_NAME, MediaStore.Images.Media.DATE_ADDED };
        try (Cursor k = c.getContentResolver().query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, s,
                MediaStore.Images.Media.DATE_ADDED + " > ?", new String[] { String.valueOf(son / 1000) }, MediaStore.Images.Media.DATE_ADDED + " ASC")) {
            if (k == null) return new long[] { 0, son };
            while (k.moveToNext()) {
                long id = k.getLong(0);
                long zaman = k.getLong(3) * 1000;
                String ad = k.getString(1); String album = k.getString(2);
                String uri = Uri.withAppendedPath(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, String.valueOf(id)).toString();
                String yazi = dz.icerikOku(db, uri, -1);   // daha önce okunmuş yazı (dizin yeniden kurulduysa)
                if (dz.ekle(db, "fotograf", "ft:" + id, null, null, (bos(album) + " " + bos(yazi)).trim(), ad, zaman, null, uri)) n++;
                enSon = Math.max(enSon, zaman);
            }
        }
        return new long[] { n, enSon };
    }

    // ---------------- Fotoğraf yazısı (Aşama 8.2, arka planda) ----------------
    // En yeni fotoğraftan geriye doğru; okunan her fotoğraf önbelleğe yazılır (yazı yoksa da), bir daha okunmaz.
    // Pildeyken bir turda en çok OCR_PIL_AZAMI, şarjdayken OCR_SARJ_AZAMI fotoğraf.
    private static void fotoYazilariniOku(Context c) {
        if (!OCR_CALISIYOR.compareAndSet(false, true)) return;
        final Context ac = c.getApplicationContext();
        Thread t = new Thread(() -> {
            try {
                AramaDizini dz = AramaDizini.al(ac);
                int azami = sarjda(ac) ? OCR_SARJ_AZAMI : OCR_PIL_AZAMI, okunan = 0, bekleyen = 0;
                String[] s = { MediaStore.Images.Media._ID, MediaStore.Images.Media.BUCKET_DISPLAY_NAME };
                try (Cursor k = ac.getContentResolver().query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, s, null, null,
                        MediaStore.Images.Media.DATE_ADDED + " DESC")) {
                    if (k == null) return;
                    int bakilan = 0;
                    while (k.moveToNext() && bakilan++ < OCR_TARAMA) {
                        long id = k.getLong(0);
                        String uri = Uri.withAppendedPath(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, String.valueOf(id)).toString();
                        SQLiteDatabase db = dz.getWritableDatabase();
                        if (dz.icerikOku(db, uri, -1) != null) continue;
                        if (okunan >= azami) { bekleyen++; continue; }
                        String yazi = YaziTanima.resim(ac, Uri.parse(uri));
                        okunan++;
                        synchronized (KILIT) {
                            dz.icerikYaz(db, uri, -1, yazi);
                            if (!yazi.isEmpty()) dz.metinGuncelle(db, "ft:" + id, (bos(k.getString(1)) + " " + yazi).trim());
                        }
                    }
                }
                bekleyenFoto = bekleyen;
            } catch (Throwable e) { /* izin geri alındı vb. */ }
            finally { OCR_CALISIYOR.set(false); }
        }, "asil-yazi-tanima");
        t.setPriority(Thread.MIN_PRIORITY);
        t.start();
    }

    private static boolean sarjda(Context c) {
        android.content.Intent i = c.registerReceiver(null, new android.content.IntentFilter(android.content.Intent.ACTION_BATTERY_CHANGED));
        int d = i == null ? -1 : i.getIntExtra(android.os.BatteryManager.EXTRA_STATUS, -1);
        return d == android.os.BatteryManager.BATTERY_STATUS_CHARGING || d == android.os.BatteryManager.BATTERY_STATUS_FULL;
    }

    // ---------------- Kullanıcının seçtiği klasörler (SAF) ----------------
    static JSONArray klasorler(Context c) {
        try { return new JSONArray(c.getSharedPreferences(TERCIH, Context.MODE_PRIVATE).getString("klasorler", "[]")); }
        catch (Exception e) { return new JSONArray(); }
    }

    static void klasorEkle(Context c, String uri) {
        JSONArray a = klasorler(c);
        for (int i = 0; i < a.length(); i++) if (uri.equals(a.optString(i))) return;
        a.put(uri);
        c.getSharedPreferences(TERCIH, Context.MODE_PRIVATE).edit().putString("klasorler", a.toString()).apply();
    }

    private static int klasorleriTara(Context c, AramaDizini dz, SQLiteDatabase db) {
        int n = 0, okunan = 0, bekleyen = 0;
        long bas = System.currentTimeMillis();
        ContentResolver cr = c.getContentResolver();
        JSONArray a = klasorler(c);
        for (int i = 0; i < a.length() && n < AZAMI_DOSYA; i++) {
            Uri agac = Uri.parse(a.optString(i));
            Deque<String[]> kuyruk = new ArrayDeque<>(); // {belgeId, derinlik}
            kuyruk.add(new String[] { DocumentsContract.getTreeDocumentId(agac), "0" });
            while (!kuyruk.isEmpty() && n < AZAMI_DOSYA) {
                String[] x = kuyruk.poll();
                Uri cocuklar = DocumentsContract.buildChildDocumentsUriUsingTree(agac, x[0]);
                String[] s = { DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                    DocumentsContract.Document.COLUMN_MIME_TYPE, DocumentsContract.Document.COLUMN_LAST_MODIFIED, DocumentsContract.Document.COLUMN_SIZE };
                try (Cursor k = cr.query(cocuklar, s, null, null, null)) {
                    if (k == null) continue;
                    while (k.moveToNext() && n < AZAMI_DOSYA) {
                        String id = k.getString(0); String ad = k.getString(1); String mime = k.getString(2);
                        if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) {
                            int d = Integer.parseInt(x[1]);
                            if (d < 4) kuyruk.add(new String[] { id, String.valueOf(d + 1) });
                            continue;
                        }
                        String uri = DocumentsContract.buildDocumentUriUsingTree(agac, id).toString();
                        long degisim = k.isNull(3) ? 0 : k.getLong(3), boyut = k.isNull(4) ? 0 : k.getLong(4);
                        // İçerik: önbellekte varsa oradan; yoksa süre/dosya sınırı içinde oku; kalanlar sonraki güncellemede
                        String icerik = "";
                        if (BelgeMetni.destekli(ad, mime)) {
                            String onb = dz.icerikOku(db, uri, degisim);
                            if (onb != null) icerik = onb;
                            else if (okunan < ICERIK_AZAMI && System.currentTimeMillis() - bas < ICERIK_SURE_MS) {
                                icerik = BelgeMetni.oku(c, Uri.parse(uri), ad, mime, boyut);
                                dz.icerikYaz(db, uri, degisim, icerik);
                                okunan++;
                            } else bekleyen++;
                        }
                        if (dz.ekle(db, "belge", "dk:" + uri, null, null, icerik.isEmpty() ? bos(mime) : icerik, ad, degisim, null, uri)) n++;
                    }
                } catch (SecurityException e) {
                    break; // klasör izni geri alınmış
                }
            }
        }
        bekleyenBelge = bekleyen;
        return n;
    }

    // ---------------- WhatsApp "Sohbeti dışa aktar" (.txt / .zip) içe aktarma ----------------
    // Android: "26.11.2026 14:05 - Ahmet: mesaj" | "26/11/2026, 14:05 - Ahmet: mesaj" | "11/26/26, 2:05 PM - Ahmet: mesaj"
    // iOS:     "[26.11.2026 14:05:12] Ahmet: mesaj"
    static final Pattern SATIR = Pattern.compile(
        "^\\u200e?\\[?(\\d{1,2})[./](\\d{1,2})[./](\\d{2,4}),?\\s+(\\d{1,2}):(\\d{2})(?::\\d{2})?\\s*([AaPp][Mm])?\\]?\\s*(?:-\\s*)?([^:]{1,60}):\\s(.*)$");

    /** @return {eklenen, kisi} */
    static JSObject sohbetIceAktar(Context c, Uri uri) throws Exception {
        String dosyaAdi = dosyaAdi(c, uri);
        String kisi = sohbetKisisi(dosyaAdi);
        int eklenen = 0;
        synchronized (KILIT) {
            AramaDizini dz = AramaDizini.al(c);
            SQLiteDatabase db = dz.getWritableDatabase();
            db.beginTransaction();
            try (InputStream ham = c.getContentResolver().openInputStream(uri)) {
                InputStream giris = ham;
                ZipInputStream zip = null;
                if (dosyaAdi.toLowerCase().endsWith(".zip")) {
                    zip = new ZipInputStream(ham);
                    ZipEntry e;
                    while ((e = zip.getNextEntry()) != null) if (e.getName().toLowerCase().endsWith(".txt")) break;
                    if (e == null) throw new IllegalArgumentException("zip içinde sohbet metni yok");
                    giris = zip;
                }
                BufferedReader r = new BufferedReader(new InputStreamReader(giris, StandardCharsets.UTF_8));
                String satir; String gonderen = null; StringBuilder metin = null; long zaman = 0; int sira = 0;
                boolean ayIlk = false;
                while ((satir = r.readLine()) != null) {
                    Matcher m = SATIR.matcher(satir);
                    if (m.matches()) {
                        if (metin != null) { if (sohbetSatiri(dz, db, kisi, dosyaAdi, sira++, gonderen, metin.toString(), zaman)) eklenen++; }
                        int a1 = Integer.parseInt(m.group(1)); int a2 = Integer.parseInt(m.group(2));
                        if (a2 > 12 || (m.group(6) != null && a1 <= 12)) ayIlk = true; // ABD biçimi (ay/gün) bir kez görülünce dosya boyunca
                        if (a1 > 12) ayIlk = false;
                        int gun = ayIlk ? a2 : a1; int ay = ayIlk ? a1 : a2;
                        int yil = Integer.parseInt(m.group(3)); if (yil < 100) yil += 2000;
                        int saat = Integer.parseInt(m.group(4)); String ampm = m.group(6);
                        if (ampm != null) { boolean pm = ampm.equalsIgnoreCase("pm"); if (pm && saat < 12) saat += 12; if (!pm && saat == 12) saat = 0; }
                        Calendar cal = Calendar.getInstance();
                        cal.set(yil, ay - 1, gun, saat, Integer.parseInt(m.group(5)), 0);
                        cal.set(Calendar.MILLISECOND, 0);
                        zaman = cal.getTimeInMillis();
                        gonderen = m.group(7).trim();
                        metin = new StringBuilder(m.group(8));
                    } else if (metin != null) {
                        metin.append('\n').append(satir); // çok satırlı mesaj
                    }
                }
                if (metin != null && sohbetSatiri(dz, db, kisi, dosyaAdi, sira, gonderen, metin.toString(), zaman)) eklenen++;
                db.setTransactionSuccessful();
            } finally {
                db.endTransaction();
            }
        }
        JSObject o = new JSObject();
        o.put("eklenen", eklenen);
        o.put("kisi", kisi);
        return o;
    }

    private static boolean sohbetSatiri(AramaDizini dz, SQLiteDatabase db, String kisi, String dosya, int sira, String gonderen, String metin, long zaman) {
        if (metin.contains("uçtan uca şifrelidir") || metin.contains("end-to-end encrypted")) return false;
        // Sohbet kişisi gönderendiyse "gelen", değilse (kullanıcının kendisi) "giden". Grup sohbetlerinde gönderen adı kişi olarak tutulur.
        boolean grup = kisi == null;
        String yon = grup ? null : AramaDizini.katla(gonderen).equals(AramaDizini.katla(kisi)) ? "gelen" : "giden";
        String kayitKisi = grup ? gonderen : kisi;
        return dz.ekle(db, "whatsapp", "ice:" + Integer.toHexString(dosya.hashCode()) + ":" + zaman + ":" + sira, kayitKisi, null, metin, null, zaman, yon, null);
    }

    /** "WhatsApp Sohbeti - Ahmet Yılmaz.txt", "WhatsApp Chat with Ahmet.zip" -> kişi adı */
    static String sohbetKisisi(String dosya) {
        if (dosya == null) return null;
        String s = dosya.replaceAll("(?i)\\.(txt|zip)$", "");
        Matcher m = Pattern.compile("(?i)(?:whatsapp\\s+(?:sohbeti|chat)\\s*(?:-|ile|with)\\s*)(.+)$").matcher(s);
        return m.find() ? m.group(1).trim() : null;
    }

    private static String dosyaAdi(Context c, Uri u) {
        try (Cursor k = c.getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (k != null && k.moveToFirst()) return k.getString(0);
        } catch (Exception ignored) { }
        String p = u.getLastPathSegment();
        return p == null ? "sohbet.txt" : p;
    }

    // ---------------- Yardımcılar ----------------
    private static final java.util.Map<String, String> AD_ONBELLEK = new java.util.HashMap<>();

    private static String kisiAdi(Context c, String numara) {
        if (numara == null || !izin(c, Manifest.permission.READ_CONTACTS)) return null;
        if (AD_ONBELLEK.containsKey(numara)) return AD_ONBELLEK.get(numara);
        String ad = kisiAdiBul(c, numara);
        if (AD_ONBELLEK.size() > 2000) AD_ONBELLEK.clear();
        AD_ONBELLEK.put(numara, ad);
        return ad;
    }

    private static String kisiAdiBul(Context c, String numara) {
        try (Cursor k = c.getContentResolver().query(
                Uri.withAppendedPath(android.provider.ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(numara)),
                new String[] { android.provider.ContactsContract.PhoneLookup.DISPLAY_NAME }, null, null, null)) {
            if (k != null && k.moveToFirst()) return k.getString(0);
        } catch (Exception ignored) { }
        return null;
    }

    private static String bos(String s) { return s == null ? "" : s; }
}
