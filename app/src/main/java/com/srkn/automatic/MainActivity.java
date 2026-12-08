package com.srkn.automatic;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Typeface;
import android.hardware.display.DisplayManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.Display;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executors;

import rikka.shizuku.Shizuku;

/** Controls, live status, options and the diagnostic report. */
public class MainActivity extends Activity {
    private static final int REQ_SHIZUKU = 17;
    private static final int ROSE = 0xffe7aa84;

    private final Handler main = new Handler(Looper.getMainLooper());
    private TextView status;
    private TextView logView;
    private ClockView preview;
    private boolean startAfterPermission;

    private final Runnable refresher = new Runnable() {
        @Override public void run() {
            refresh();
            main.postDelayed(this, 1_000L);
        }
    };

    private final Shizuku.OnRequestPermissionResultListener permissionListener = (code, result) -> main.post(() -> {
        refresh();
        if (code == REQ_SHIZUKU && result == PackageManager.PERMISSION_GRANTED && startAfterPermission) {
            startAfterPermission = false;
            startClock();
        } else {
            startAfterPermission = false;
        }
    });

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Shizuku.addRequestPermissionResultListener(permissionListener);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(0xff000000);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(16), dp(20), dp(16), dp(32));
        scroll.addView(box);

        TextView title = text("SRKN AUTOMATIC V3", 24, ROSE);
        title.setGravity(Gravity.CENTER_HORIZONTAL);
        box.addView(title);
        TextView ver = text("Sürüm " + BuildInfo.versionName(this) + " — Chrome gerekmez, internet izni yok", 12, 0xff9a8a80);
        ver.setGravity(Gravity.CENTER_HORIZONTAL);
        box.addView(ver);

        // Preview: exactly what the rear panel shows (976:596), without the burn-in shift.
        FrameLayout frame = new FrameLayout(this) {
            @Override protected void onMeasure(int w, int h) {
                int width = MeasureSpec.getSize(w);
                super.onMeasure(w, MeasureSpec.makeMeasureSpec(width * 596 / 976, MeasureSpec.EXACTLY));
            }
        };
        preview = new ClockView(this, false);
        preview.addOnLayoutChangeListener((v, l, t, r, bt, ol, ot, orr, ob) -> {
            if (r - l != orr - ol) updatePreviewPlacement();
        });
        frame.addView(preview, new FrameLayout.LayoutParams(-1, -1));
        LinearLayout.LayoutParams flp = new LinearLayout.LayoutParams(-1, -2);
        flp.topMargin = dp(12);
        box.addView(frame, flp);

        status = text("", 13, 0xffeeeeee);
        status.setPadding(0, dp(12), 0, dp(8));
        box.addView(status);

        section(box, "Kontrol");
        button(box, "Arka ekranda başlat / koru", this::onStartPressed);
        button(box, "Saati ve korumayı durdur", () -> {
            KeeperService.userStop(this, "uygulamadaki Durdur düğmesi");
            toast("Durduruldu");
        });
        button(box, "Yeniden dene", () -> {
            if (Prefs.wanted(this)) KeeperService.start(this, KeeperService.ACTION_RECHECK);
            else toast("Önce başlatın");
        });

        section(box, "İzinler ve pil");
        button(box, "Shizuku izni iste", () -> {
            if (!pingShizuku()) {
                toast("Önce Shizuku uygulamasını açıp servisi başlatın.");
                openShizuku();
                return;
            }
            Shizuku.requestPermission(REQ_SHIZUKU);
        });
        button(box, "Shizuku uygulamasını aç", this::openShizuku);
        button(box, "Pil kısıtlamasını kaldır (sistem penceresi)", this::askBatteryExemption);
        button(box, "Uygulama ayrıntıları (Otomatik başlatma / Pil: Kısıtlama yok)", () ->
                startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))));

        section(box, "Seçenekler");
        check(box, "Xiaomi arka ekran uygulaması saati kapatmasın: başlatıcısı saatin altındaysa onu bir kez yeniden başlat (önerilir; Shizuku 'am force-stop com.xiaomi.subscreencenter')",
                Prefs.XIAOMI_GUARD, Prefs.xiaomiGuard(this));
        check(box, "Kilit açıkken ve ana ekran açıkken arka ekranı parlak tut",
                Prefs.KEEP_LIT_UNLOCKED, Prefs.keepLitUnlocked(this));
        spinner(box, "Xiaomi parlak kalma süresi (Shizuku ile 'subscreen_display_time'; durdurunca eski değer geri yüklenir)",
                new String[] {"Xiaomi varsayılanı (değiştirme)", "30 saniye", "1 dakika", "2 dakika", "5 dakika"},
                new int[] {0, 30_000, 60_000, 120_000, 300_000}, Prefs.LIT_TIME_MS, Prefs.litTimeMs(this));
        spinner(box, "Otomatik loş mod (dokunulmazsa)", new String[] {"Kapalı", "10 saniye", "30 saniye", "60 saniye"},
                new int[] {0, 10, 30, 60}, Prefs.AUTO_DIM_SEC, Prefs.autoDimSec(this));
        check(box, "Loş modda panel parlaklığını da düşürmeyi iste (deneysel, cihazda doğrulanmadı)",
                Prefs.DIM_BRIGHTNESS, Prefs.dimBrightness(this));
        check(box, "Telefon yeniden başlayınca (Shizuku açılınca) devam et", Prefs.START_ON_BOOT, Prefs.startOnBoot(this));
        spinner(box, "Saat boyutu (imza ile birlikte; %100 = V2)", new String[] {"%100", "%105", "%110 (önerilen)", "%115", "%120"},
                new int[] {100, 105, 110, 115, 120}, Prefs.CLOCK_SCALE_PCT, Prefs.clockScalePct(this));
        String[] offsets = {"40 px sola", "30 px sola", "20 px sola", "10 px sola", "Ortada", "10 px sağa", "20 px sağa", "30 px sağa", "40 px sağa"};
        int[] offsetValues = {-40, -30, -20, -10, 0, 10, 20, 30, 40};
        spinner(box, "Yatay ince ayar (kamera kesitinin sağındaki alanda ortalanır)", offsets, offsetValues, Prefs.CLOCK_DX, Prefs.clockDx(this));
        String[] vOffsets = {"40 px yukarı", "30 px yukarı", "20 px yukarı", "10 px yukarı", "Ortada", "10 px aşağı", "20 px aşağı", "30 px aşağı", "40 px aşağı"};
        spinner(box, "Dikey ince ayar", vOffsets, offsetValues, Prefs.CLOCK_DY, Prefs.clockDy(this));
        displaySpinner(box);

        section(box, "Kilit ekranı saati (ana ekran, sürekli açık)");
        CheckBox aod = new CheckBox(this);
        aod.setText("Telefon kilitliyken ana ekranda loş SRKN saati göster (ekran açık kalır, pil tüketir; Shizuku gerekir)");
        aod.setTextColor(0xffeeeeee);
        aod.setChecked(Prefs.aodEnabled(this));
        aod.setOnCheckedChangeListener((v, on) -> {
            Prefs.sp(this).edit().putBoolean(Prefs.AOD_ENABLED, on).apply();
            Diag.log("UI", "Kilit ekranı saati " + (on ? "açıldı" : "kapatıldı"));
            if (on && !Shell.ready()) toast("Kilit ekranı saati Shizuku ile açılır: önce Shizuku izni verin.");
            if (on || KeeperService.instance != null) {
                try {
                    KeeperService.start(this, KeeperService.ACTION_SETTINGS);
                } catch (RuntimeException e) {
                    Diag.log("UI", "Servis başlatılamadı: " + e);
                }
            }
        });
        box.addView(aod);
        spinner(box, "Kilit ekranı saati boyutu (ekran genişliğine göre)", new String[] {"%55", "%62 (önerilen)", "%70", "%78", "%85"},
                new int[] {55, 62, 70, 78, 85}, Prefs.AOD_SIZE_PCT, Prefs.aodSizePct(this));
        spinner(box, "Kilit ekranı saati parlaklığı", new String[] {"%20", "%35", "%55 (önerilen)", "%75", "%100"},
                new int[] {20, 35, 55, 75, 100}, Prefs.AOD_BRIGHTNESS_PCT, Prefs.aodBrightnessPct(this));
        spinner(box, "Pil bu seviyenin altındayken gösterme (şarjdayken gösterir)", new String[] {"%10", "%15", "%20", "%30"},
                new int[] {10, 15, 20, 30}, Prefs.AOD_MIN_BATTERY, Prefs.aodMinBattery(this));
        check(box, "Kilit ekranı saatinde saniye ibresi (daha fazla pil)", Prefs.AOD_SECONDS, Prefs.aodSeconds(this));
        button(box, "Kilit ekranı saatini önizle", () -> AodActivity.preview(this));
        TextView aodHelp = text("Ekranı kapatınca saat loş olarak açılır. Çift dokunuş: kilit ekranı. Saat açıkken güç tuşu: "
                + "ekran kapanır ve kilidi açana kadar saat gelmez. Cepte / yüzüstü (yakınlık sensörü): ekran kapanır. "
                + "HyperOS'un kendi 'Sürekli açık ekran' özelliğini kapatın.", 12, 0xffbbbbbb);
        box.addView(aodHelp);

        TextView help = text("Saat üzerinde: çift dokunuş = loş/normal (saniye gizlenir). Durdurmak için iki kez uzun basın "
                + "(ilk basışta uyarı çıkar). Xiaomi arka ekranı kararttığında saniye ibresi gizlenir, akrep ve yelkovan her dakika "
                + "güncellenir. MRSS'nin otomatik aktarım / 'açık tut' özelliklerini aynı anda kullanmayın; MRSS ile arka ekrana "
                + "taşıdığınız bir uygulamanın üstüne saat açılmaz.", 12, 0xffbbbbbb);
        help.setPadding(0, dp(12), 0, 0);
        box.addView(help);
        if (Report.installed(this, "com.tgwgroup.MiRearScreenSwitcher")) {
            TextView w = text("MRSS yüklü: onun arka ekran aktarımını ve 'Always wake up' özelliğini kapalı tutun.", 12, 0xffffb37a);
            w.setPadding(0, dp(8), 0, 0);
            box.addView(w);
        }

        section(box, "Teşhis");
        button(box, "Tanı raporunu paylaş", this::shareReport);
        button(box, "Tanı raporunu kopyala", () -> buildReport(r -> {
            getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("SRKN tanı", r));
            toast("Kopyalandı");
        }));
        button(box, "Kaydı temizle", () -> {
            Diag.clear();
            refresh();
        });
        logView = text("", 11, 0xffa0a0a0);
        logView.setTypeface(Typeface.MONOSPACE);
        logView.setPadding(0, dp(8), 0, 0);
        logView.setTextIsSelectable(true);
        box.addView(logView);

        setContentView(scroll);
        if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 18);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        preview.setPlan(ClockMath.TICK_MS, true, false);
        preview.post(this::updatePreviewPlacement);
        main.post(refresher);
    }

    @Override
    protected void onPause() {
        preview.setPlan(0, true, false);
        main.removeCallbacks(refresher);
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        Shizuku.removeRequestPermissionResultListener(permissionListener);
        super.onDestroy();
    }

    // ------------------------------------------------------------------ actions

    private void onStartPressed() {
        if (!pingShizuku()) {
            toast("Shizuku çalışmıyor. Shizuku uygulamasından servisi başlatın.");
            openShizuku();
            return;
        }
        if (!Shell.ready()) {
            startAfterPermission = true;
            Shizuku.requestPermission(REQ_SHIZUKU);
            return;
        }
        startClock();
    }

    private void startClock() {
        try {
            KeeperService.start(this, KeeperService.ACTION_START);
            toast("Arka ekrana yerleştiriliyor; durum bildirimde");
        } catch (RuntimeException e) {
            Diag.log("UI", "Servis başlatılamadı: " + e);
            toast("Servis başlatılamadı: " + e.getMessage());
        }
    }

    private void askBatteryExemption() {
        PowerManager pm = getSystemService(PowerManager.class);
        if (pm.isIgnoringBatteryOptimizations(getPackageName())) {
            toast("Zaten kısıtlamasız. HyperOS'ta ayrıca Otomatik başlatma'yı açın.");
            return;
        }
        try {
            startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())));
        } catch (RuntimeException e) {
            startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
        }
    }

    private void openShizuku() {
        Intent i = getPackageManager().getLaunchIntentForPackage("moe.shizuku.privileged.api");
        if (i != null) startActivity(i);
        else toast("Shizuku yüklü değil (shizuku.rikka.app)");
    }

    private interface Consumer {
        void accept(String s);
    }

    private void buildReport(Consumer done) {
        toast("Rapor hazırlanıyor...");
        Executors.newSingleThreadExecutor().execute(() -> {
            String dump = null;
            if (Shell.ready()) {
                ShellResult r = Shell.dumpDisplays();
                if (r.ok()) dump = Report.summarizeDumpsys(r.out);
            }
            String report = Report.build(this, dump);
            main.post(() -> done.accept(report));
        });
    }

    private void shareReport() {
        buildReport(r -> {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_SUBJECT, "SRKN Automatic V3 tanı raporu");
            send.putExtra(Intent.EXTRA_TEXT, r);
            startActivity(Intent.createChooser(send, "Tanı raporunu paylaş"));
        });
    }

    private void refresh() {
        Display rear = RearDisplays.find(this);
        String rearText;
        if (rear == null) rearText = "bulunamadı";
        else {
            int[] wh = RearDisplays.size(rear);
            rearText = "id " + rear.getDisplayId() + ", " + wh[0] + "x" + wh[1] + ", " + Policy.stateName(rear.getState());
        }
        PowerManager pm = getSystemService(PowerManager.class);
        status.setText("Durum: " + KeeperService.lastStatus
                + "\nShizuku: " + Shell.describe()
                + "\nArka ekran: " + rearText
                + "\nSaat: " + ClockActivity.debugState()
                + "\nKoruma: " + KeeperService.debugState()
                + "\nPil: " + (pm.isIgnoringBatteryOptimizations(getPackageName()) ? "kısıtlamasız" : "KISITLI — 'Pil kısıtlamasını kaldır'"));
        logView.setText(lastLines(Diag.text(40)));
    }

    private static String lastLines(String s) {
        // Newest first, for the small screen.
        String[] l = s.split("\n");
        StringBuilder sb = new StringBuilder();
        for (int i = l.length - 1; i >= 0; i--) sb.append(l[i]).append('\n');
        return sb.toString();
    }

    private boolean pingShizuku() {
        try {
            return Shizuku.pingBinder();
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** The preview shows the rear layout: rear placement scaled to the preview's width. */
    private void updatePreviewPlacement() {
        if (preview == null || preview.getWidth() == 0) return;
        Display rear = RearDisplays.find(this);
        int rearW = rear == null ? 976 : RearDisplays.size(rear)[0];
        preview.setPlacement(RearDisplays.placement(this, rear).scaled(preview.getWidth() / (float) rearW));
    }

    private void settingsChanged() {
        if (Prefs.wanted(this) && KeeperService.instance != null) KeeperService.start(this, KeeperService.ACTION_SETTINGS);
    }

    // ------------------------------------------------------------------ small UI helpers

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private TextView text(String s, int sp, int color) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        return t;
    }

    private void section(LinearLayout box, String name) {
        TextView t = text(name.toUpperCase(java.util.Locale.ROOT), 13, ROSE);
        t.setPadding(0, dp(18), 0, dp(4));
        box.addView(t);
    }

    private void button(LinearLayout box, String label, Runnable r) {
        Button x = new Button(this);
        x.setText(label);
        x.setAllCaps(false);
        x.setOnClickListener(v -> r.run());
        box.addView(x, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
    }

    private void check(LinearLayout box, String label, String key, boolean value) {
        CheckBox c = new CheckBox(this);
        c.setText(label);
        c.setTextColor(0xffeeeeee);
        c.setChecked(value);
        c.setOnCheckedChangeListener((v, on) -> {
            Prefs.sp(this).edit().putBoolean(key, on).apply();
            Diag.log("UI", "Ayar " + key + " = " + on);
            settingsChanged();
        });
        box.addView(c);
    }

    private void spinner(LinearLayout box, String label, String[] names, int[] values, String key, int current) {
        TextView t = text(label, 13, 0xffdddddd);
        t.setPadding(0, dp(10), 0, 0);
        box.addView(t);
        Spinner s = new Spinner(this);
        s.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, names));
        int sel = 0;
        for (int i = 0; i < values.length; i++) if (values[i] == current) sel = i;
        s.setSelection(sel, false);
        s.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                if (Prefs.sp(MainActivity.this).getInt(key, Integer.MIN_VALUE) == values[pos]) return;
                Prefs.sp(MainActivity.this).edit().putInt(key, values[pos]).apply();
                Diag.log("UI", "Ayar " + key + " = " + values[pos]);
                updatePreviewPlacement();
                settingsChanged();
            }

            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });
        box.addView(s);
    }

    private void displaySpinner(LinearLayout box) {
        List<String> names = new ArrayList<>();
        List<Integer> ids = new ArrayList<>();
        names.add("Otomatik (976x596 olan ekran)");
        ids.add(-1);
        for (Display d : getSystemService(DisplayManager.class).getDisplays()) {
            if (d.getDisplayId() == Display.DEFAULT_DISPLAY) continue;
            int[] wh = RearDisplays.size(d);
            names.add("Ekran " + d.getDisplayId() + " — " + wh[0] + "x" + wh[1] + " \"" + d.getName() + "\"");
            ids.add(d.getDisplayId());
        }
        int[] values = new int[ids.size()];
        for (int i = 0; i < values.length; i++) values[i] = ids.get(i);
        spinner(box, "Arka ekran seçimi", names.toArray(new String[0]), values, Prefs.DISPLAY_OVERRIDE, Prefs.displayOverride(this));
    }

    private void toast(String s) {
        Toast.makeText(this, s, Toast.LENGTH_LONG).show();
    }
}
