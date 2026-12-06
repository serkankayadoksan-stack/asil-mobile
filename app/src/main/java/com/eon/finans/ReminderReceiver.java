package com.eon.finans;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Calendar;
import java.util.Locale;

/**
 * Daily payment reminders without a network or extra library.
 * The page sends a per-day digest; it is kept in private app storage (no backup) and shown once a day.
 */
public final class ReminderReceiver extends BroadcastReceiver {
    private static final String PREFS = "eon_reminders", DIGEST = "digest", SHOWN = "shown", ASKED = "asked_notify";
    private static final String ACTION = "com.eon.finans.REMINDER", CHANNEL = "odeme_hatirlatma";
    private static final int HOUR = 9;

    @Override public void onReceive(Context context, Intent intent) {
        String action = intent == null ? null : intent.getAction();
        if (ACTION.equals(action)) show(context);
        schedule(context); // also after BOOT_COMPLETED and app update
    }

    static boolean store(Context context, String json) {
        try {
            JSONObject o = new JSONObject(json);
            if (o.optInt("v") != 1 || !(o.opt("days") instanceof JSONArray)) return false;
            JSONArray days = o.getJSONArray("days");
            if (days.length() > 60) return false;
            for (int i = 0; i < days.length(); i++) {
                JSONObject d = days.getJSONObject(i);
                if (!d.optString("d").matches("\\d{4}-\\d{2}-\\d{2}") || d.optString("t").length() > 600) return false;
            }
            prefs(context).edit().putString(DIGEST, o.toString()).apply();
            return true;
        } catch (Exception e) { return false; }
    }
    static boolean hasItems(String json) {
        try { return new JSONObject(json).getJSONArray("days").length() > 0; } catch (Exception e) { return false; }
    }
    static boolean firstPermissionAsk(Context context) {
        SharedPreferences p = prefs(context);
        if (p.getBoolean(ASKED, false)) return false;
        p.edit().putBoolean(ASKED, true).apply();
        return true;
    }

    /** Next 09:00 (inexact, battery friendly; no exact-alarm permission needed). */
    static void schedule(Context context) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        if (alarms == null) return;
        Calendar next = Calendar.getInstance();
        next.set(Calendar.HOUR_OF_DAY, HOUR); next.set(Calendar.MINUTE, 0); next.set(Calendar.SECOND, 0); next.set(Calendar.MILLISECOND, 0);
        if (next.getTimeInMillis() <= System.currentTimeMillis()) {
            // Missed today's slot (phone off, app just installed): show today's digest once, then plan tomorrow.
            if (!today().equals(prefs(context).getString(SHOWN, ""))) next.setTimeInMillis(System.currentTimeMillis() + 60_000);
            else next.add(Calendar.DAY_OF_MONTH, 1);
        }
        try { alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), pending(context)); }
        catch (RuntimeException ignored) {}
    }

    private static void show(Context context) {
        SharedPreferences p = prefs(context);
        String day = today();
        if (day.equals(p.getString(SHOWN, ""))) return;
        if (!p.contains(DIGEST)) return; // the page has not sent a digest yet; do not burn today's slot
        String text = null; int count = 0;
        try {
            JSONArray days = new JSONObject(p.getString(DIGEST, "{\"days\":[]}")).getJSONArray("days");
            for (int i = 0; i < days.length(); i++) {
                JSONObject d = days.getJSONObject(i);
                if (day.equals(d.optString("d"))) { text = d.optString("t"); count = d.optInt("n", 1); break; }
            }
        } catch (Exception ignored) {}
        p.edit().putString(SHOWN, day).apply();
        if (text == null || text.isEmpty()) return;
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null) return;
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Ödeme hatırlatmaları", NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open = PendingIntent.getActivity(context, 0,
            new Intent(context, FinanceActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        String title = count + " ödeme hatırlatması";
        // Lock screen shows only the count; amounts appear after unlock.
        Notification publicVersion = new Notification.Builder(context, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_popup_reminder).setContentTitle("Eon Finans").setContentText(title).build();
        Notification n = new Notification.Builder(context, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle(title)
            .setContentText(text.split("\n")[0])
            .setStyle(new Notification.BigTextStyle().bigText(text))
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setPublicVersion(publicVersion)
            .setContentIntent(open)
            .setAutoCancel(true)
            .build();
        try { nm.notify(7101, n); } catch (RuntimeException ignored) {}
    }

    private static PendingIntent pending(Context context) {
        Intent i = new Intent(context, ReminderReceiver.class).setAction(ACTION);
        return PendingIntent.getBroadcast(context, 7100, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
    private static String today() {
        Calendar c = Calendar.getInstance();
        return String.format(Locale.ROOT, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }
}
