package com.eon.asil.telefon;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Telefon açıldığında Aşil hatırlatıcılarını yeniden kurar.
 * Not: Android 14+ mikrofonlu ön plan servisinin açılışta başlatılmasına izin vermez; "Hey Aşil" için
 * uygulamanın bir kez açılması gerekir.
 */
public class AcilisAlici extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String eylem = i.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(eylem) || "android.intent.action.MY_PACKAGE_REPLACED".equals(eylem)) {
            HatirlaticiAlici.hepsiniYenidenKur(c);
        }
    }
}
