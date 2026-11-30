package com.eon.asil.telefon;

import org.json.JSONArray;
import org.json.JSONException;
import java.util.ArrayList;
import java.util.List;

/** Capacitor'daki JSArray'in küçük karşılığı. */
public class JSArray extends JSONArray {
    public JSArray() { super(); }
    public JSArray(String json) throws JSONException { super(json); }
    public List<Object> toList() { List<Object> l = new ArrayList<>(); for (int i = 0; i < length(); i++) l.add(opt(i)); return l; }
}
