package com.eon.asil.telefon;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import org.json.JSONObject;

import java.util.Iterator;

/**
 * Aşil hatırlatıcıları: AlarmManager ile zamanlanır, vakti gelince bildirim gösterir.
 * Telefon yeniden başlarsa AcilisAlici bekleyenleri yeniden kurar. Veriler uygulamanın özel deposunda.
 */
public class HatirlaticiAlici extends BroadcastReceiver {

    static final String EYLEM = "com.eon.asil.telefon.HATIRLAT";
    private static final String KANAL = "asil_hatirlatici";
    private static final String DEPO = "asil_hatirlaticilar";

    @Override
    public void onReceive(Context c, Intent i) {
        int id = i.getIntExtra("id", 0);
        String baslik = i.getStringExtra("baslik");
        bildir(c, id, baslik == null ? "Hatırlatma" : baslik);
        sil(c, id);
    }

    static void bildir(Context c, int id, String baslik) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(KANAL, "Aşil hatırlatıcıları", NotificationManager.IMPORTANCE_HIGH));
        Intent ac = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        PendingIntent p = ac == null ? null : PendingIntent.getActivity(c, id, ac, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        nm.notify(10000 + (id % 100000), new NotificationCompat.Builder(c, KANAL)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle("Aşil hatırlatıyor")
            .setContentText(baslik)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(baslik))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setContentIntent(p)
            .build());
    }

    private static PendingIntent niyet(Context c, int id, String baslik) {
        Intent i = new Intent(c, HatirlaticiAlici.class).setAction(EYLEM).putExtra("id", id);
        if (baslik != null) i.putExtra("baslik", baslik);
        return PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** @return tam zamanlı kurulduysa true; izin yoksa yaklaşık zamanlı kurulur ve false döner */
    static boolean kur(Context c, int id, String baslik, long zamanMs) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return false;
        PendingIntent p = niyet(c, id, baslik);
        boolean tam = AsilTelefonPlugin.tamAlarmIzni(c);
        try {
            if (tam) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, zamanMs, p);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, zamanMs, p);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, zamanMs, p);
            tam = false;
        }
        return tam;
    }

    static void iptal(Context c, int id) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(niyet(c, id, null));
        sil(c, id);
    }

    static void kaydet(Context c, int id, String baslik, long zamanMs) {
        try {
            JSONObject o = new JSONObject();
            o.put("baslik", baslik);
            o.put("zaman", zamanMs);
            c.getSharedPreferences(DEPO, Context.MODE_PRIVATE).edit().putString(String.valueOf(id), o.toString()).apply();
        } catch (Exception ignored) { }
    }

    static void sil(Context c, int id) {
        c.getSharedPreferences(DEPO, Context.MODE_PRIVATE).edit().remove(String.valueOf(id)).apply();
    }

    /** Yeniden başlatma sonrası: geleceğe ait olanları yeniden kur, kaçırılanları hemen bildir */
    static void hepsiniYenidenKur(Context c) {
        SharedPreferences sp = c.getSharedPreferences(DEPO, Context.MODE_PRIVATE);
        long simdi = System.currentTimeMillis();
        Iterator<String> it = sp.getAll().keySet().iterator();
        while (it.hasNext()) {
            String anahtar = it.next();
            try {
                int id = Integer.parseInt(anahtar);
                JSONObject o = new JSONObject(sp.getString(anahtar, "{}"));
                long z = o.optLong("zaman");
                String b = o.optString("baslik", "Hatırlatma");
                if (z > simdi) kur(c, id, b, z);
                else { bildir(c, id, "Kaçırılan hatırlatma: " + b); sil(c, id); }
            } catch (Exception ignored) { }
        }
    }
}
