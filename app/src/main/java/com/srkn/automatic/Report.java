package com.srkn.automatic;

import android.app.AlarmManager;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.PowerManager;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/** The short diagnostic report the user can share. No personal data. */
final class Report {
    private Report() {}

    static String build(Context c, String dumpsysDisplay) {
        StringBuilder sb = new StringBuilder();
        sb.append("SRKN Automatic V3 — tanı raporu\n");
        sb.append("Oluşturma: ").append(new SimpleDateFormat("yyyy-MM-dd HH:mm:ss Z", Locale.US).format(new Date()))
                .append(" (").append(TimeZone.getDefault().getID()).append(")\n");
        sb.append("Uygulama: ").append(BuildInfo.versionName(c)).append('\n');
        sb.append("Cihaz: ").append(BuildInfo.device()).append('\n');
        sb.append("\n== Durum ==\n");
        sb.append("Koruma: ").append(KeeperService.debugState()).append('\n');
        sb.append("Son durum: ").append(KeeperService.lastStatus).append('\n');
        sb.append("Saat: ").append(ClockActivity.debugState()).append('\n');
        sb.append("Dakika alarmı: ").append(MinuteAlarm.summary()).append('\n');
        sb.append("Shizuku: ").append(Shell.describe()).append('\n');
        PowerManager pm = c.getSystemService(PowerManager.class);
        sb.append("Pil optimizasyonundan muaf: ").append(pm.isIgnoringBatteryOptimizations(c.getPackageName()) ? "evet" : "HAYIR").append('\n');
        sb.append("Güç tasarrufu modu: ").append(pm.isPowerSaveMode() ? "AÇIK" : "kapalı").append('\n');
        sb.append("Kesin alarm izni: ").append(c.getSystemService(AlarmManager.class).canScheduleExactAlarms() ? "var" : "YOK").append('\n');
        sb.append("Kilit: ").append(c.getSystemService(KeyguardManager.class).isKeyguardLocked() ? "kilitli" : "açık").append('\n');
        sb.append("MRSS yüklü: ").append(installed(c, "com.tgwgroup.MiRearScreenSwitcher") ? "evet (aynı anda otomatik aktarım kullanmayın)" : "hayır").append('\n');
        sb.append("\n== Ayarlar ==\n");
        sb.append("Xiaomi koruması: ").append(Prefs.xiaomiGuard(c))
                .append(", kilit açıkken parlak: ").append(Prefs.keepLitUnlocked(c))
                .append(", parlak kalma: ").append(Prefs.litTimeMs(c)).append(" ms")
                .append(", kayıtlı Xiaomi değeri: ").append(Prefs.savedXiaomiTimeout(c))
                .append(", otomatik loş: ").append(Prefs.autoDimSec(c)).append(" sn")
                .append(", loşta parlaklık: ").append(Prefs.dimBrightness(c))
                .append(", açılışta başlat: ").append(Prefs.startOnBoot(c))
                .append(", ekran seçimi: ").append(Prefs.displayOverride(c) < 0 ? "otomatik" : Prefs.displayOverride(c))
                .append(", hatırlanan: ").append(Prefs.rememberedRear(c))
                .append(", saat boyutu: %").append(Prefs.clockScalePct(c))
                .append(", ince ayar: ").append(Prefs.clockDx(c)).append('/').append(Prefs.clockDy(c)).append(" px").append('\n');
        sb.append("Kilit ekranı saati: ").append(Prefs.aodEnabled(c) ? "açık" : "kapalı")
                .append(", boyut %").append(Prefs.aodSizePct(c)).append(", parlaklık %").append(Prefs.aodBrightnessPct(c))
                .append(", pil sınırı %").append(Prefs.aodMinBattery(c)).append(", saniye: ").append(Prefs.aodSeconds(c)).append('\n');
        android.view.Display rear = RearDisplays.find(c);
        if (rear != null) sb.append("Arka ekran ").append(RearDisplays.describeCutout(rear)).append('\n');
        sb.append("\n== Ekranlar ==\n").append(RearDisplays.describeAll(c));
        if (dumpsysDisplay != null && !dumpsysDisplay.isEmpty()) {
            sb.append("\n== dumpsys display (özet) ==\n").append(dumpsysDisplay);
        }
        sb.append("\n== Kayıt (son 300 satır) ==\n").append(Diag.text(300));
        return sb.toString();
    }

    /** The lines of `dumpsys display` that say what each display is; no personal data in there. */
    static String summarizeDumpsys(String out) {
        StringBuilder sb = new StringBuilder();
        int n = 0;
        for (String line : out.split("\n")) {
            String t = line.trim();
            if (t.startsWith("DisplayDeviceInfo") || t.startsWith("mDisplayId=") || t.startsWith("mState=")
                    || t.contains("mBaseDisplayInfo=") || t.startsWith("Display Power Controller")
                    || t.startsWith("mScreenState=") || t.startsWith("mDisplayGroupId=")) {
                sb.append(t.length() > 400 ? t.substring(0, 400) + "..." : t).append('\n');
                if (++n >= 60) break;
            }
        }
        return sb.toString();
    }

    static boolean installed(Context c, String pkg) {
        try {
            c.getPackageManager().getPackageInfo(pkg, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }
}
