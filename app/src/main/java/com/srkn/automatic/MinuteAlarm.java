package com.srkn.automatic;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.PowerManager;

/**
 * Wakes the phone at each minute boundary while the clock is visible on the rear display and
 * the panel is not off, the way always-on displays do, so a dimmed rear panel never lags: each
 * alarm updates the clock and pushes the frame (ClockActivity.pushFrame). Cancelled whenever the
 * clock is hidden, gone or the panel is off. Targets SDK 34, so allow-while-idle alarms get the
 * modern quota (72 an hour), enough for one a minute.
 */
final class MinuteAlarm {
    private MinuteAlarm() {}

    private static final long WAKE_MS = 500L;
    private static volatile long due;
    static volatile int fired;
    static volatile int late;
    static volatile long worstLateMs;

    private static PendingIntent intent(Context c) {
        return PendingIntent.getBroadcast(c, 0, new Intent(c, Receiver.class),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static void update(Context context) {
        Context c = context.getApplicationContext();
        if (!ClockActivity.needsMinuteAlarm() || !Prefs.wanted(c)) {
            cancel(c);
            return;
        }
        long next = ClockMath.nextMinute(System.currentTimeMillis());
        if (next == due) return;
        due = next;
        AlarmManager am = c.getSystemService(AlarmManager.class);
        try {
            if (am.canScheduleExactAlarms()) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, intent(c));
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, intent(c));
            }
        } catch (RuntimeException e) {
            Diag.log("ALARM", "Dakika alarmı kurulamadı: " + e);
        }
    }

    static void cancel(Context context) {
        Context c = context.getApplicationContext();
        c.getSystemService(AlarmManager.class).cancel(intent(c));
        due = 0;
    }

    static String summary() {
        return fired == 0 ? "henüz yok" : fired + " alarm, " + late + " gecikmeli (en kötü " + worstLateMs / 1000.0 + " sn)";
    }

    public static final class Receiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context context, Intent intent) {
            context.getSystemService(PowerManager.class)
                    .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "SRKN:minute").acquire(WAKE_MS);
            long lateMs = due == 0 ? 0 : System.currentTimeMillis() - due;
            due = 0;
            fired++;
            if (lateMs > 2_000L) {
                late++;
                if (late <= 5 || late % 30 == 0) Diag.log("ALARM", "Dakika güncellemesi " + lateMs / 1000 + " sn gecikti (HyperOS pil yönetimi?)");
            }
            if (lateMs > worstLateMs) worstLateMs = lateMs;
            ClockActivity.onMinuteAlarm();
            update(context);
        }
    }
}
