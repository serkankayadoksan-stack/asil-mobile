package com.eon.asil.telefon;

import org.json.JSONArray;
import org.json.JSONObject;

/** Sayfadan gelen tek bir telefon işlemi çağrısı (Capacitor PluginCall'un sade karşılığı). Sonuç bir kez döner. */
public class Cagri {
    public interface Sonuc { void bitti(boolean ok, JSONObject veri, String mesaj, String kod); }

    private final JSONObject veri;
    private final Sonuc sonuc;
    private boolean bitti = false;

    public Cagri(JSONObject veri, Sonuc sonuc) { this.veri = veri == null ? new JSONObject() : veri; this.sonuc = sonuc; }

    public JSONObject getData() { return veri; }
    public String getString(String k) { return veri.isNull(k) ? null : veri.optString(k, null); }
    public String getString(String k, String v) { String s = getString(k); return s == null ? v : s; }
    public Integer getInt(String k) { return veri.has(k) && !veri.isNull(k) ? veri.optInt(k) : null; }
    public Integer getInt(String k, int v) { Integer i = getInt(k); return i == null ? v : i; }
    public Boolean getBoolean(String k, boolean v) { return veri.has(k) && !veri.isNull(k) ? veri.optBoolean(k, v) : v; }
    public JSArray getArray(String k) {
        JSONArray a = veri.optJSONArray(k);
        if (a == null) return null;
        try { return new JSArray(a.toString()); } catch (Exception e) { return null; }
    }

    public synchronized void resolve() { resolve(new JSObject()); }
    public synchronized void resolve(JSONObject o) { if (bitti) return; bitti = true; sonuc.bitti(true, o == null ? new JSObject() : o, null, null); }
    public synchronized void reject(String mesaj) { reject(mesaj, "hata"); }
    public synchronized void reject(String mesaj, String kod) { if (bitti) return; bitti = true; sonuc.bitti(false, null, mesaj, kod); }
}
