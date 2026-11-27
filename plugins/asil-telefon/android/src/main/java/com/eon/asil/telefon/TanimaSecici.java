package com.eon.asil.telefon;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.speech.RecognitionService;
import android.speech.SpeechRecognizer;

import java.util.List;

/**
 * Konuşma tanıma servisini seçer. Aşil varsayılan asistan olunca Android, Aşil'in tanıma servisini (AsilTanimaServisi)
 * varsayılan yapar. Aşil kendi komutlarında ve vekil serviste HER ZAMAN başka bir gerçek tanıyıcıya (öncelik Google) bağlanır;
 * böylece kendine bağlanıp döngüye girmez.
 */
final class TanimaSecici {
    private static final String[] ONCELIK = {
        "com.google.android.googlequicksearchbox", // Google uygulaması
        "com.google.android.tts",                  // Google Konuşma Hizmetleri
        "com.google.android.as",                   // Android System Intelligence (cihaz içi tanıma)
    };

    private TanimaSecici() { }

    /** Aşil dışındaki en uygun tanıma servisi; yoksa null */
    static ComponentName hedef(Context c) {
        Intent i = new Intent(RecognitionService.SERVICE_INTERFACE);
        List<ResolveInfo> l = c.getPackageManager().queryIntentServices(i, 0);
        ComponentName ilk = null;
        for (String p : ONCELIK) {
            for (ResolveInfo r : l) {
                if (r.serviceInfo != null && p.equals(r.serviceInfo.packageName)) return new ComponentName(r.serviceInfo.packageName, r.serviceInfo.name);
            }
        }
        for (ResolveInfo r : l) {
            if (r.serviceInfo == null || c.getPackageName().equals(r.serviceInfo.packageName)) continue;
            ilk = new ComponentName(r.serviceInfo.packageName, r.serviceInfo.name);
            break;
        }
        return ilk;
    }

    /** Kendimize bağlanmayan tanıyıcı. Hedef bulunamazsa sistem varsayılanı (Aşil asistan değilse zaten başka servistir). */
    static SpeechRecognizer olustur(Context c) {
        ComponentName h = hedef(c);
        return h != null ? SpeechRecognizer.createSpeechRecognizer(c, h) : SpeechRecognizer.createSpeechRecognizer(c);
    }
}
