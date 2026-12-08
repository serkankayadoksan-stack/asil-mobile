package com.srkn.automatic;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * After a phone restart or an app update: if the user had the clock running (and kept
 * "start after restart" on), the keeper comes back and waits for Shizuku, which must be
 * started again after a restart unless the phone is rooted.
 */
public final class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String a = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return;
        Diag.log("BOOT", a.endsWith("BOOT_COMPLETED") ? "Telefon açıldı" : "Uygulama güncellendi");
        if ((!Prefs.wanted(context) && !Prefs.aodEnabled(context)) || !Prefs.startOnBoot(context)) return;
        try {
            KeeperService.start(context, KeeperService.ACTION_BOOT);
        } catch (RuntimeException e) {
            Diag.log("BOOT", "Koruma servisi başlatılamadı: " + e);
        }
    }
}
