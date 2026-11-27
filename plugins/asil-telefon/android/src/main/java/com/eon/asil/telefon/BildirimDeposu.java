package com.eon.asil.telefon;

import android.content.Context;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;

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

/** WhatsApp bildirim arşivi: uygulamanın özel klasöründe JSON satırları, en fazla 3000 mesaj. */
final class BildirimDeposu {
    private static final String DOSYA = "asil_whatsapp_bildirimleri.jsonl";
    private static final int AZAMI = 3000;
    private static final Object KILIT = new Object();

    private BildirimDeposu() { }

    static void ekle(Context c, String kisi, String metin, long zaman) {
        synchronized (KILIT) {
            try {
                List<String> satirlar = oku(c);
                JSONObject o = new JSONObject();
                o.put("kisi", kisi);
                o.put("metin", metin);
                o.put("zaman", zaman);
                String yeni = o.toString();
                if (!satirlar.isEmpty() && satirlar.get(satirlar.size() - 1).equals(yeni)) return; // aynı bildirim tekrarı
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
