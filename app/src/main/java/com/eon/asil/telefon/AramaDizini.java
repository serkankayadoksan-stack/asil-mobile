package com.eon.asil.telefon;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;


import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Derin arama için cihaz içi dizin (SQLite + FTS4).
 * - Veritabanı uygulamanın özel klasöründedir (başka uygulamalar okuyamaz; Android dosya tabanlı şifreleme ile diskte şifreli).
 * - Hiçbir kayıt dış servise gönderilmez. "dizinSil" ile tamamen silinir.
 * - FTS içeriği JS tarafındaki dizinMetni() ile aynı kuralla katlanmış metindir (katla()).
 */
final class AramaDizini extends SQLiteOpenHelper {
    private static final String AD = "asil_arama.db";
    private static final int SURUM = 2;   // 2: belge/fotoğraf içerik önbelleği (Aşama 8)
    private static AramaDizini ornek;

    static synchronized AramaDizini al(Context c) {
        if (ornek == null) ornek = new AramaDizini(c.getApplicationContext());
        return ornek;
    }

    private AramaDizini(Context c) { super(c, AD, null, SURUM); }

    @Override
    public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE kayit (id INTEGER PRIMARY KEY AUTOINCREMENT, kaynak TEXT NOT NULL, dis_id TEXT NOT NULL, "
            + "kisi TEXT, kisi_katli TEXT, numara TEXT, numara_son TEXT, metin TEXT, baslik TEXT, zaman INTEGER, yon TEXT, uri TEXT, "
            + "UNIQUE(kaynak, dis_id))");
        db.execSQL("CREATE INDEX kayit_zaman ON kayit(kaynak, zaman)");
        db.execSQL("CREATE INDEX kayit_numara ON kayit(numara_son)");
        db.execSQL("CREATE VIRTUAL TABLE kayit_fts USING fts4(icerik)");
        db.execSQL("CREATE TABLE durum (kaynak TEXT PRIMARY KEY, son_zaman INTEGER, son_dizin INTEGER)");
        icerikTablosu(db);
    }

    /** Aşama 8: belge / fotoğraf içerik önbelleği (aynı dosya değişmedikçe yeniden okunmaz) */
    private static void icerikTablosu(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE IF NOT EXISTS icerik (uri TEXT PRIMARY KEY, degisim INTEGER, metin TEXT)");
    }

    /** Önbellekteki metin (dosya değişmediyse); yoksa null */
    String icerikOku(SQLiteDatabase db, String uri, long degisim) {
        try (Cursor c = db.rawQuery("SELECT metin FROM icerik WHERE uri = ? AND degisim = ?", new String[] { uri, String.valueOf(degisim) })) {
            return c.moveToFirst() ? (c.isNull(0) ? "" : c.getString(0)) : null;
        }
    }

    void icerikYaz(SQLiteDatabase db, String uri, long degisim, String metin) {
        ContentValues v = new ContentValues();
        v.put("uri", uri); v.put("degisim", degisim); v.put("metin", metin == null ? "" : metin);
        db.insertWithOnConflict("icerik", null, v, SQLiteDatabase.CONFLICT_REPLACE);
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int eski, int yeni) {
        if (eski == 1 && yeni == 2) { icerikTablosu(db); return; }   // mevcut dizin korunur
        db.execSQL("DROP TABLE IF EXISTS kayit");
        db.execSQL("DROP TABLE IF EXISTS kayit_fts");
        db.execSQL("DROP TABLE IF EXISTS durum");
        db.execSQL("DROP TABLE IF EXISTS icerik");
        onCreate(db);
    }

    // ---------------- Katlama (JS dizinMetni ile birebir) ----------------

    static String katla(String s) {
        if (s == null) return "";
        String t = s.replace("İ", "i").replace("I", "ı").toLowerCase(new Locale("tr", "TR"))
            .replace('ç', 'c').replace('ğ', 'g').replace('ı', 'i').replace('ö', 'o').replace('ş', 's').replace('ü', 'u')
            .replace('â', 'a').replace('î', 'i').replace('û', 'u');
        t = Normalizer.normalize(t, Normalizer.Form.NFKD).replaceAll("\\p{M}+", "");
        return t.replaceAll("[^a-z0-9]+", " ").trim();
    }

    /** Numaranın son 10 hanesi (0532..., +90532..., 90532... aynı kişi sayılır) */
    static String numaraSon(String no) {
        if (no == null) return null;
        String d = no.replaceAll("\\D", "");
        if (d.isEmpty()) return null;
        return d.length() > 10 ? d.substring(d.length() - 10) : d;
    }

    // ---------------- Yazma ----------------

    /** Aynı (kaynak, dis_id) varsa atlanır. @return eklendiyse true */
    boolean ekle(SQLiteDatabase db, String kaynak, String disId, String kisi, String numara, String metin, String baslik, long zaman, String yon, String uri) {
        ContentValues v = new ContentValues();
        v.put("kaynak", kaynak);
        v.put("dis_id", disId);
        v.put("kisi", kisi);
        v.put("kisi_katli", katla(kisi));
        v.put("numara", numara);
        v.put("numara_son", numaraSon(numara));
        v.put("metin", metin);
        v.put("baslik", baslik);
        v.put("zaman", zaman);
        v.put("yon", yon);
        v.put("uri", uri);
        long id = db.insertWithOnConflict("kayit", null, v, SQLiteDatabase.CONFLICT_IGNORE);
        if (id <= 0) return false;
        ContentValues f = new ContentValues();
        f.put("docid", id);
        f.put("icerik", katla((kisi == null ? "" : kisi) + " " + (baslik == null ? "" : baslik) + " " + (metin == null ? "" : metin)));
        db.insert("kayit_fts", null, f);
        return true;
    }

    /** Var olan kaydın metnini değiştirir (fotoğraf yazısı sonradan okununca) */
    void metinGuncelle(SQLiteDatabase db, String disId, String metin) {
        try (Cursor c = db.rawQuery("SELECT id, kisi, baslik FROM kayit WHERE dis_id = ?", new String[] { disId })) {
            if (!c.moveToFirst()) return;
            long id = c.getLong(0);
            ContentValues v = new ContentValues();
            v.put("metin", metin);
            db.update("kayit", v, "id = ?", new String[] { String.valueOf(id) });
            ContentValues f = new ContentValues();
            f.put("icerik", katla((c.isNull(1) ? "" : c.getString(1)) + " " + (c.isNull(2) ? "" : c.getString(2)) + " " + (metin == null ? "" : metin)));
            db.update("kayit_fts", f, "docid = ?", new String[] { String.valueOf(id) });
        }
    }

    /** Bir kaynağı tamamen yeniden dizinlemek için (takvim gibi değişebilen kaynaklar) */
    void kaynagiSil(SQLiteDatabase db, String kaynak) {
        db.execSQL("DELETE FROM kayit_fts WHERE docid IN (SELECT id FROM kayit WHERE kaynak = ?)", new Object[] { kaynak });
        db.delete("kayit", "kaynak = ?", new String[] { kaynak });
    }

    long sonZaman(String kaynak) {
        try (Cursor c = getReadableDatabase().rawQuery("SELECT son_zaman FROM durum WHERE kaynak = ?", new String[] { kaynak })) {
            return c.moveToFirst() ? c.getLong(0) : 0L;
        }
    }

    void durumYaz(SQLiteDatabase db, String kaynak, long sonZaman) {
        ContentValues v = new ContentValues();
        v.put("kaynak", kaynak);
        v.put("son_zaman", sonZaman);
        v.put("son_dizin", System.currentTimeMillis());
        db.insertWithOnConflict("durum", null, v, SQLiteDatabase.CONFLICT_REPLACE);
    }

    // ---------------- Okuma ----------------

    JSObject ozet() {
        JSObject o = new JSObject();
        JSObject k = new JSObject();
        long son = 0;
        SQLiteDatabase db = getReadableDatabase();
        try (Cursor c = db.rawQuery("SELECT kaynak, COUNT(*) FROM kayit GROUP BY kaynak", null)) {
            while (c.moveToNext()) k.put(c.getString(0), c.getLong(1));
        }
        try (Cursor c = db.rawQuery("SELECT MAX(son_dizin) FROM durum", null)) {
            if (c.moveToFirst()) son = c.getLong(0);
        }
        try (Cursor c = db.rawQuery("SELECT COUNT(DISTINCT kisi) FROM kayit WHERE kaynak = 'whatsapp' AND dis_id LIKE 'ice:%'", null)) {
            o.put("whatsappIceAktarim", c.moveToFirst() ? c.getLong(0) : 0);
        }
        o.put("kaynaklar", k);
        o.put("sonDizin", son);
        return o;
    }

    /**
     * @param fts FTS4 sorgusu (JS ftsSorgusu üretir; burada ayrıca karakter süzgecinden geçer). Boşsa metin koşulu yok.
     */
    JSArray ara(String fts, List<String> kaynaklar, Long bas, Long bit, List<String> numaralar, List<String> adlar, String yon, int limit) {
        StringBuilder w = new StringBuilder("1=1");
        List<String> a = new ArrayList<>();
        if (kaynaklar != null && !kaynaklar.isEmpty()) {
            w.append(" AND kaynak IN (");
            for (int i = 0; i < kaynaklar.size(); i++) { w.append(i == 0 ? "?" : ",?"); a.add(kaynaklar.get(i)); }
            w.append(")");
        }
        String temizFts = ftsTemizle(fts);
        if (!temizFts.isEmpty()) { w.append(" AND id IN (SELECT docid FROM kayit_fts WHERE kayit_fts MATCH ?)"); a.add(temizFts); }
        if (bas != null) { w.append(" AND zaman >= ?"); a.add(String.valueOf(bas)); }
        if (bit != null) { w.append(" AND zaman < ?"); a.add(String.valueOf(bit)); }
        List<String> kisiKosul = new ArrayList<>();
        if (numaralar != null) for (String n : numaralar) { String s = numaraSon(n); if (s != null) { kisiKosul.add("numara_son = ?"); a.add(s); } }
        if (adlar != null) for (String ad : adlar) {
            String k = katla(ad);
            if (k.isEmpty()) continue;
            String ilk = k.split(" ")[0];
            kisiKosul.add("(kisi_katli = ? OR kisi_katli LIKE ?)");
            a.add(k); a.add(ilk + "%");
        }
        if (!kisiKosul.isEmpty()) w.append(" AND (").append(String.join(" OR ", kisiKosul)).append(")");
        if (yon != null && !yon.isEmpty()) { w.append(" AND (yon IS NULL OR yon = ?)"); a.add(yon); }

        JSArray sonuc = new JSArray();
        String sql = "SELECT kaynak, kisi, numara, metin, baslik, zaman, yon, uri FROM kayit WHERE " + w + " ORDER BY zaman DESC LIMIT " + Math.max(1, Math.min(limit, 500));
        try (Cursor c = getReadableDatabase().rawQuery(sql, a.toArray(new String[0]))) {
            while (c.moveToNext()) {
                JSObject j = new JSObject();
                j.put("kaynak", c.getString(0));
                j.put("kisi", c.getString(1));
                j.put("numara", c.getString(2));
                j.put("metin", c.getString(3));
                j.put("baslik", c.getString(4));
                j.put("zaman", c.getLong(5));
                j.put("yon", c.getString(6));
                j.put("uri", c.getString(7));
                sonuc.put(j);
            }
        }
        return sonuc;
    }

    /** Yalnızca "OR" işleci ve [a-z0-9*"] karakterleri geçer; NEAR/NOT/sütun sözdizimi gibi her şey atılır. */
    static String ftsTemizle(String fts) {
        if (fts == null) return "";
        StringBuilder b = new StringBuilder();
        for (String t : fts.trim().split("\\s+")) {
            String x = "OR".equals(t) ? t : t.replaceAll("[^a-z0-9*\"]", "");
            if (x.isEmpty() || "*".equals(x)) continue;
            if (b.length() > 0) b.append(' ');
            b.append(x);
        }
        String r = b.toString().replaceAll("^(OR )+|( OR)+$", "").replaceAll("(OR )+OR ", "OR ");
        // tırnak sayısı tekse tırnakları kaldır (bozuk ifade sorgusu SQLite hatası verir)
        if (r.chars().filter(ch -> ch == '"').count() % 2 == 1) r = r.replace("\"", "");
        return r.trim();
    }

    void hepsiniSil(Context c) {
        close();
        c.deleteDatabase(AD);
        synchronized (AramaDizini.class) { ornek = null; }
    }
}
