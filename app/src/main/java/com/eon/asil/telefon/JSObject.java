package com.eon.asil.telefon;

import org.json.JSONException;
import org.json.JSONObject;

/** Capacitor'daki JSObject'in küçük karşılığı: put() istisna fırlatmaz, zincirlenebilir. */
public class JSObject extends JSONObject {
    public JSObject() { super(); }
    public JSObject(String json) throws JSONException { super(json); }
    @Override public JSObject put(String k, boolean v) { try { super.put(k, v); } catch (JSONException ignored) { } return this; }
    @Override public JSObject put(String k, int v) { try { super.put(k, v); } catch (JSONException ignored) { } return this; }
    @Override public JSObject put(String k, long v) { try { super.put(k, v); } catch (JSONException ignored) { } return this; }
    @Override public JSObject put(String k, double v) { try { super.put(k, v); } catch (JSONException ignored) { } return this; }
    @Override public JSObject put(String k, Object v) { try { super.put(k, v == null ? JSONObject.NULL : v); } catch (JSONException ignored) { } return this; }
}
