package com.eon.asil.telefon;

import android.content.Context;


import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Mesaj bildirim arşivi (WhatsApp, SMS, Telegram, Instagram, Messenger): uygulamanın özel klasöründe JSON satırları,
 * en fazla 3000 mesaj. Eski kayıtlarda "kanal" yoktur → WhatsApp sayılır.
 */
public final class BildirimDeposu {
    private static final String DOSYA = "asil_whatsapp_bildirimleri.jsonl";
    private static final int AZAMI = 3000;
    private static final Object KILIT = new Object();

    private BildirimDeposu() { }

    static void ekle(Context c, String kisi, String metin, long zaman) { ekle(c, "whatsapp", kisi, kisi, metin, zaman, false); }

    static void ekle(Context c, String kanal, String sohbet, String kisi, String metin, long zaman, boolean grup) {
        synchronized (KILIT) {
            try {
                List<String> satirlar = oku(c);
                JSONObject o = new JSONObject();
                o.put("kisi", kisi);
                o.put("metin", metin);
                o.put("zaman", zaman);
                o.put("kanal", kanal);
                o.put("sohbet", sohbet);
                if (grup) o.put("grup", true);
                String yeni = o.toString();
                // Aynı mesaj tekrar (bildirim güncellenince tüm sohbet yeniden gelir): son 60 satırda aynı kişi+metin+zaman varsa atla
                for (int i = satirlar.size() - 1; i >= Math.max(0, satirlar.size() - 60); i--) {
                    JSONObject x = new JSONObject(satirlar.get(i));
                    if (x.optLong("zaman") == zaman && x.optString("metin").equals(metin) && x.optString("kisi").equals(kisi)) return;
                }
                satirlar.add(yeni);
                int bas = Math.max(0, satirlar.size() - AZAMI);
                File f = new File(c.getFilesDir(), DOSYA);
                try (OutputStreamWriter w = new OutputStreamWriter(new FileOutputStream(f, false), StandardCharsets.UTF_8)) {
                    for (int i = bas; i < satirlar.size(); i++) { w.write(satirlar.get(i)); w.write('\n'); }
                }
            } catch (Exception ignored) { }
        }
    }

    private static List<String> oku(Context c) throws Exception {
        List<String> l = new ArrayList<>();
        File f = new File(c.getFilesDir(), DOSYA);
        if (!f.exists()) return l;
        try (BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(f), StandardCharsets.UTF_8))) {
            String s;
            while ((s = r.readLine()) != null) if (!s.isEmpty()) l.add(s);
        }
        return l;
    }

    private static String katla(String s) {
        return s == null ? "" : s.toLowerCase(new Locale("tr", "TR"))
            .replace('ş', 's').replace('ı', 'i').replace('ğ', 'g').replace('ü', 'u').replace('ö', 'o').replace('ç', 'c');
    }

    /** Yeniden eskiye arar; kisi ve sorgu (varsa) katlanmış metinde "içerir" ile eşleşir. */
    static JSArray ara(Context c, String kisi, String sorgu, int limit) {
        JSArray sonuc = new JSArray();
        synchronized (KILIT) {
            try {
                List<String> satirlar = oku(c);
                String k = katla(kisi); String q = katla(sorgu);
                for (int i = satirlar.size() - 1; i >= 0 && sonuc.length() < limit; i--) {
                    JSONObject o = new JSONObject(satirlar.get(i));
                    String ok = katla(o.optString("kisi")); String om = katla(o.optString("metin"));
                    if (!k.isEmpty() && !ok.contains(k)) continue;
                    if (!q.isEmpty() && !om.contains(q)) continue;
                    JSObject j = new JSObject();
                    j.put("kisi", o.optString("kisi"));
                    j.put("metin", o.optString("metin"));
                    j.put("zaman", o.optLong("zaman"));
                    sonuc.put(j);
                }
            } catch (Exception ignored) { }
        }
        return sonuc;
    }

    /**
     * Okuma sorgusu (yeniden eskiye). kanal: "" = hepsi; kisi: gönderen veya sohbet adı içinde; sorgu: metin içinde;
     * since: bu zamandan sonra (0 = sınırsız).
     */
    public static JSONArray mesajlar(Context c, String kanal, String kisi, String sorgu, long since, int limit) {
        JSONArray sonuc = new JSONArray();
        synchronized (KILIT) {
            try {
                List<String> satirlar = oku(c);
                String k = katla(kisi); String q = katla(sorgu);
                for (int i = satirlar.size() - 1; i >= 0 && sonuc.length() < limit; i--) {
                    JSONObject o = new JSONObject(satirlar.get(i));
                    long z = o.optLong("zaman");
                    if (since > 0 && z <= since) break;
                    String kn = o.optString("kanal", "whatsapp");
                    if (kanal != null && !kanal.isEmpty() && !kanal.equals(kn)) continue;
                    String ok = katla(o.optString("kisi")), os = katla(o.optString("sohbet", o.optString("kisi")));
                    if (!k.isEmpty() && !ok.contains(k) && !os.contains(k)) continue;
                    if (!q.isEmpty() && !katla(o.optString("metin")).contains(q)) continue;
                    JSONObject j = new JSONObject();
                    j.put("kanal", kn); j.put("kisi", o.optString("kisi")); j.put("sohbet", o.optString("sohbet", o.optString("kisi")));
                    j.put("metin", o.optString("metin")); j.put("zaman", z); j.put("grup", o.optBoolean("grup"));
                    sonuc.put(j);
                }
            } catch (Exception ignored) { }
        }
        return sonuc;
    }

    /** Derin arama dizinleyicisi için: zamandan sonra gelen ham kayıtlar (eskiden yeniye). */
    static List<JSONObject> sonrakiler(Context c, long sonZaman) {
        List<JSONObject> l = new ArrayList<>();
        synchronized (KILIT) {
            try {
                for (String s : oku(c)) {
                    JSONObject o = new JSONObject(s);
                    if (o.optLong("zaman") > sonZaman) l.add(o);
                }
            } catch (Exception ignored) { }
        }
        return l;
    }
}
