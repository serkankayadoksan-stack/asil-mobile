package com.srkn.automatic;

import android.app.KeyguardManager;
import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Display;
import android.view.Surface;

import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

import rikka.shizuku.Shizuku;

/**
 * Keeps the clock on the rear display while the user wants it there.
 *
 * Separate from drawing: this service never draws; it places ClockActivity and watches it.
 * Event-driven: display power/added/removed (DisplayListener), HyperOS's SUB_SCREEN_ON,
 * unlock, main screen on/off, Shizuku binder received/dead/permission, and the clock's own
 * lifecycle (shown, hidden, destroyed, frame commits). A 30 s check is only a safety net.
 *
 * What it handles (HyperOS 3 behaviour as documented by Mi Back Screen on the 17 Pro Max):
 *  - Locked phone: HyperOS lets only its own apps start on the rear, so the clock is started on
 *    the main display and its task moved (am display move-stack).
 *  - Each lit->dim of the rear, Xiaomi's rear app brings its launcher back and closes the app on
 *    top if that launcher was created since it last started. Option (on by default): restart
 *    Xiaomi's rear app once when its launcher sits under the clock. Anything that still closes
 *    the clock is undone, at most every 5 s, with bounded backoff.
 *  - Another app on the rear (Xiaomi Camera, an app moved with MRSS/Quick Switch): left alone.
 *  - Frozen drawing (visible, lit, but no frame committed for 4 s): redraw, then recreate.
 * It never wakes the main screen, never touches the lock screen, and changes Xiaomi's rear
 * timeout only if the user chose a value, putting the original back on stop.
 */
public class KeeperService extends Service {
    static volatile KeeperService instance;
    /** Last status line, for the app's screen. */
    static volatile String lastStatus = "Kapalı";

    static final String ACTION_START = "com.srkn.automatic.START";
    static final String ACTION_STOP = "com.srkn.automatic.STOP";
    static final String ACTION_RECHECK = "com.srkn.automatic.RECHECK";
    static final String ACTION_BOOT = "com.srkn.automatic.BOOT";
    static final String ACTION_SETTINGS = "com.srkn.automatic.SETTINGS";
    static final String CHANNEL = "keeper";
    private static final String ACTION_SUB_SCREEN_ON = "miui.intent.action.SUB_SCREEN_ON";
    private static final int NOTIFICATION_ID = 31;

    private static final long SAFETY_POLL_MS = 30_000L;
    private static final long CHECK_DELAY_MS = 600L;
    private static final long LATE_CHECK_DELAY_MS = 1_500L;
    private static final long REAPPLY_MIN_INTERVAL_MS = 5_000L;
    private static final long DIRECT_LAUNCH_TIMEOUT_MS = 1_500L;
    private static final long DIRECT_LAUNCH_BLOCKED_MS = 30 * 60_000L;
    private static final long LAUNCH_TIMEOUT_MS = 10_000L;
    private static final long REDRAW_RECHECK_MS = 2_500L;
    private static final long YIELD_RECHECK_MS = 20_000L;

    private final Handler main = new Handler(Looper.getMainLooper());
    private ExecutorService shell;
    private volatile String hostToken;
    private final Policy.Retry retry = new Policy.Retry();
    private boolean redrawRequested;
    private boolean launching;
    private boolean awaitingDirect;
    private long launchStartedAt;
    private long lastLaunchAt;
    private long nextLaunchAllowedAt;
    private long directBlockedUntil;
    private boolean stopping;
    private boolean keepLitHeld;
    private boolean shizukuReadySeen;
    private int lastRearState = Policy.STATE_UNKNOWN;
    private int lastRearId = -1;
    private long lastSubScreenOn;
    private String lastYieldPackage;
    private String checkReason = "";
    private String status = "Başlatılıyor";
    private String postedStatus;
    private int launches;
    private int recoveries;
    private long startedAt;

    private final Runnable checkRunnable = this::check;
    private final Runnable lateCheck = this::check;
    private final Runnable safetyPoll = new Runnable() {
        @Override public void run() {
            if (stopping) return;
            scheduleCheck("periyodik", 0);
            main.postDelayed(this, SAFETY_POLL_MS);
        }
    };
    private final Runnable directTimeout = this::onDirectLaunchTimeout;
    private final Runnable launchTimeout = () -> {
        if (launching && !ClockActivity.isOnRear()) onLaunchFailed("10 sn içinde arka ekranda görünmedi");
    };

    // ------------------------------------------------------------------ listeners

    private final DisplayManager.DisplayListener displayListener = new DisplayManager.DisplayListener() {
        @Override public void onDisplayAdded(int displayId) {
            Diag.log("DISPLAY", "Ekran eklendi: " + displayId);
            scheduleCheck("ekran eklendi", CHECK_DELAY_MS);
        }

        @Override public void onDisplayRemoved(int displayId) {
            Diag.log("DISPLAY", "Ekran kaldırıldı: " + displayId);
            scheduleCheck("ekran kaldırıldı", CHECK_DELAY_MS);
        }

        @Override public void onDisplayChanged(int displayId) {
            if (displayId == Display.DEFAULT_DISPLAY) {
                updateKeepLit();
                return;
            }
            Display rear = RearDisplays.find(KeeperService.this);
            if (rear == null || rear.getDisplayId() != displayId) return;
            int st = rear.getState();
            if (st == lastRearState) return;
            int old = lastRearState;
            lastRearState = st;
            boolean woke = Policy.isLit(st) && !Policy.isLit(old);
            if (woke || st == Policy.STATE_OFF || old == Policy.STATE_OFF || Policy.isLit(old) != Policy.isLit(st)) {
                Diag.log("DISPLAY", "Arka ekran (" + displayId + ") " + Policy.stateName(old) + " -> " + Policy.stateName(st));
            }
            if (woke) {
                // Something changed: placement may work now even after earlier failures.
                retry.reset();
                nextLaunchAllowedAt = 0;
                scheduleCheck("arka ekran açıldı", CHECK_DELAY_MS);
                main.removeCallbacks(lateCheck);
                main.postDelayed(lateCheck, LATE_CHECK_DELAY_MS);
            } else {
                scheduleCheck("arka ekran " + Policy.stateName(st), CHECK_DELAY_MS);
            }
        }
    };

    // HyperOS's own "rear screen turned on". Protected broadcast (only the system sends it), so the
    // receiver is exported; all it does is schedule a check, at most once a second.
    private final BroadcastReceiver subScreenOn = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            long now = SystemClock.elapsedRealtime();
            if (now - lastSubScreenOn < 1_000L) return;
            lastSubScreenOn = now;
            Diag.log("DISPLAY", "HyperOS: arka ekran açıldı yayını");
            scheduleCheck("SUB_SCREEN_ON", CHECK_DELAY_MS);
        }
    };

    private final BroadcastReceiver screenEvents = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            String a = intent.getAction();
            long now = SystemClock.elapsedRealtime();
            if (Intent.ACTION_USER_PRESENT.equals(a)) {
                Diag.log("LOCK", "Kilit açıldı");
                aodSuppressed = false;
                retry.reset();
                nextLaunchAllowedAt = 0;
                scheduleCheck("kilit açıldı", CHECK_DELAY_MS);
            } else if (Intent.ACTION_SCREEN_OFF.equals(a)) {
                Diag.log("LOCK", "Ana ekran kapandı");
                onMainScreenOff(now);
            } else if (Intent.ACTION_SCREEN_ON.equals(a)) {
                boolean ours = Policy.screenOnIsOurs(now, aodLaunchAt, AOD_OWN_SCREEN_ON_MS);
                Diag.log("LOCK", "Ana ekran açıldı" + (ours ? " (kilit ekranı saati)" : ""));
                if (!ours) aodSuppressed = false;
            }
            updateKeepLit();
        }
    };

    // ------------------------------------------------------------------ lock-screen clock (V3.2)

    private static final long AOD_START_DELAY_MS = 500L;
    private static final long AOD_USER_OFF_WINDOW_MS = 2_000L;
    private static final long AOD_OWN_SCREEN_ON_MS = 4_000L;
    private boolean aodSuppressed;
    private long aodLaunchAt;
    private String lastAodBlock;
    private final Runnable showAod = this::maybeShowAod;

    private void onMainScreenOff(long now) {
        main.removeCallbacks(showAod);
        if (!Prefs.aodEnabled(this)) return;
        if (AodActivity.visible || Policy.userTurnedOff(now, AodActivity.lastVisibleElapsed, AOD_USER_OFF_WINDOW_MS)) {
            if (!aodSuppressed) Diag.log("AOD", "Ekran saat açıkken kapatıldı: kilit açılana / ekran elle açılana kadar gösterilmeyecek");
            aodSuppressed = true;
            return;
        }
        main.postDelayed(showAod, AOD_START_DELAY_MS);
    }

    private void maybeShowAod() {
        Intent battery = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        int pct = -1;
        boolean charging = false;
        if (battery != null) {
            int level = battery.getIntExtra(android.os.BatteryManager.EXTRA_LEVEL, -1);
            int scale = battery.getIntExtra(android.os.BatteryManager.EXTRA_SCALE, 100);
            int st = battery.getIntExtra(android.os.BatteryManager.EXTRA_STATUS, -1);
            pct = level < 0 ? -1 : level * 100 / Math.max(1, scale);
            charging = st == android.os.BatteryManager.BATTERY_STATUS_CHARGING || st == android.os.BatteryManager.BATTERY_STATUS_FULL;
        }
        String blocked = Policy.aodBlocked(Prefs.aodEnabled(this), aodSuppressed, pct, charging, Prefs.aodMinBattery(this), Shell.ready());
        if (blocked != null) {
            if (!blocked.equals(lastAodBlock)) Diag.log("AOD", "Kilit ekranı saati açılmadı: " + blocked);
            lastAodBlock = blocked;
            return;
        }
        lastAodBlock = null;
        aodLaunchAt = SystemClock.elapsedRealtime();
        runShell(() -> {
            ShellResult r = Shell.startAod(getPackageName(), AodActivity.TOKEN);
            main.post(() -> Diag.log("AOD", "Kilit ekranı saati başlatıldı: " + r.summary()
                    + (r.ok() ? "" : " | " + r.brief(200))));
        });
    }

    /** The clock saw the phone go into a pocket: screen off, and not back until the user wakes it. */
    void onAodPocket() {
        aodSuppressed = true;
        runShell(() -> {
            ShellResult r = Shell.sleepScreen();
            main.post(() -> Diag.log("AOD", "Ekran kapatıldı (cep): " + r.summary()));
        });
    }

    private void keepOrStopForAod() {
        if (Prefs.aodEnabled(this)) {
            lastStatus = "Arka ekran saati kapalı; kilit ekranı saati açık";
            goForeground(lastStatus);
        } else {
            stopSelfSafely();
        }
    }

    private final Shizuku.OnBinderReceivedListener binderReceived = () -> main.post(() -> {
        Diag.log("SHIZUKU", "Bağlandı: " + Shell.describe());
        onShizukuMaybeReady("Shizuku bağlandı");
    });
    private final Shizuku.OnBinderDeadListener binderDead = () -> main.post(() -> {
        shizukuReadySeen = false;
        Diag.log("SHIZUKU", "Bağlantı koptu. Saat arka ekrandaysa çizmeye devam eder; yeniden yerleştirme için Shizuku gerekir.");
        scheduleCheck("Shizuku koptu", 0);
    });
    private final Shizuku.OnRequestPermissionResultListener permissionResult = (code, result) -> main.post(() -> {
        Diag.log("SHIZUKU", "İzin sonucu: " + (result == PackageManager.PERMISSION_GRANTED ? "verildi" : "reddedildi"));
        if (result == PackageManager.PERMISSION_GRANTED) onShizukuMaybeReady("Shizuku izni verildi");
    });

    // ------------------------------------------------------------------ entry points

    static void start(Context c, String action) {
        Intent i = new Intent(c, KeeperService.class).setAction(action);
        c.startForegroundService(i);
    }

    /** The user stopped it (app button, notification, double long-press on the clock). */
    static void userStop(Context c, String why) {
        Prefs.setWanted(c, false);
        KeeperService k = instance;
        if (k != null) {
            k.stopByUser(why);
        } else {
            Diag.log("SERVICE", "Kullanıcı durdurdu (" + why + "); servis zaten kapalı");
            ClockActivity.finishCurrent();
            MinuteAlarm.cancel(c);
        }
    }

    String hostToken() {
        return hostToken;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        startedAt = SystemClock.elapsedRealtime();
        shell = Executors.newSingleThreadExecutor(r -> new Thread(r, "srkn-shell"));
        Diag.log("SERVICE", "Koruma servisi oluşturuldu (sürüm " + BuildInfo.versionName(this) + ")");
        Diag.log("DISPLAY", "Ekranlar:\n" + RearDisplays.describeAll(this).trim());
        getSystemService(DisplayManager.class).registerDisplayListener(displayListener, main);
        registerReceiver(subScreenOn, new IntentFilter(ACTION_SUB_SCREEN_ON), Context.RECEIVER_EXPORTED);
        IntentFilter f = new IntentFilter();
        f.addAction(Intent.ACTION_USER_PRESENT);
        f.addAction(Intent.ACTION_SCREEN_OFF);
        f.addAction(Intent.ACTION_SCREEN_ON);
        registerReceiver(screenEvents, f, Context.RECEIVER_NOT_EXPORTED);
        Shizuku.addBinderReceivedListenerSticky(binderReceived, main);
        Shizuku.addBinderDeadListener(binderDead, main);
        Shizuku.addRequestPermissionResultListener(permissionResult, main);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        if (!goForeground(status)) return START_NOT_STICKY;
        if (ACTION_STOP.equals(action)) {
            stopByUser("bildirimdeki Durdur");
            return START_NOT_STICKY;
        }
        if (ACTION_START.equals(action)) {
            Prefs.setWanted(this, true);
            stopping = false;
            retry.reset();
            nextLaunchAllowedAt = 0;
            directBlockedUntil = 0;
            Diag.log("SERVICE", "Kullanıcı başlattı");
        } else if (ACTION_RECHECK.equals(action)) {
            retry.reset();
            nextLaunchAllowedAt = 0;
            Diag.log("SERVICE", "Yeniden dene istendi");
        } else if (ACTION_BOOT.equals(action)) {
            Diag.log("SERVICE", "Telefon açılışı / uygulama güncellemesi sonrası başladı");
        } else if (ACTION_SETTINGS.equals(action)) {
            Diag.log("SERVICE", "Ayarlar değişti");
        } else if (action == null) {
            Diag.log("SERVICE", "Sistem servisi yeniden başlattı (süreç kapanmıştı)");
        }
        if (!Prefs.wanted(this)) {
            if (Prefs.aodEnabled(this)) {
                // Lock-screen clock only: no rear checks, the screen events drive it.
                stopping = true;
                Diag.log("SERVICE", "Yalnızca kilit ekranı saati açık (arka ekran saati kapalı)");
                keepOrStopForAod();
                return START_STICKY;
            }
            Diag.log("SERVICE", "Saat istenmiyor; servis duruyor");
            stopSelfSafely();
            return START_NOT_STICKY;
        }
        applyLitTime();
        updateKeepLit();
        scheduleCheck(action == null ? "sistem yeniden başlattı" : "komut", 0);
        main.removeCallbacks(safetyPoll);
        main.postDelayed(safetyPoll, SAFETY_POLL_MS);
        return START_STICKY;
    }

    private boolean goForeground(String text) {
        try {
            Notification n = notification(text);
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            } else {
                startForeground(NOTIFICATION_ID, n);
            }
            postedStatus = text;
            return true;
        } catch (RuntimeException e) {
            Diag.log("SERVICE", "Ön plan servisi başlatılamadı: " + e);
            stopSelf();
            return false;
        }
    }

    // ------------------------------------------------------------------ the check

    private void scheduleCheck(String reason, long delayMs) {
        if (stopping) return;
        checkReason = reason;
        main.removeCallbacks(checkRunnable);
        main.postDelayed(checkRunnable, delayMs);
    }

    private void check() {
        if (stopping) return;
        long now = SystemClock.elapsedRealtime();
        Policy.Snapshot s = new Policy.Snapshot();
        s.wanted = Prefs.wanted(this);
        s.shizukuReady = Shell.ready();
        Display rear = RearDisplays.find(this);
        s.rearFound = rear != null;
        s.rearState = rear == null ? Policy.STATE_UNKNOWN : rear.getState();
        if (rear != null && rear.getDisplayId() != lastRearId) {
            lastRearId = rear.getDisplayId();
            int[] wh = RearDisplays.size(rear);
            Diag.log("DISPLAY", "Arka ekran: id " + lastRearId + " \"" + rear.getName() + "\" " + wh[0] + "x" + wh[1]
                    + (Prefs.displayOverride(this) >= 0 ? " (elle seçildi)" : " (otomatik bulundu)"));
        }
        if (s.shizukuReady != shizukuReadySeen) {
            shizukuReadySeen = s.shizukuReady;
            Diag.log("SHIZUKU", "Durum: " + Shell.describe());
        }
        s.hostOnRear = ClockActivity.isOnRear();
        s.hostVisible = ClockActivity.visibleOnRear;
        long tick = ClockActivity.currentTickMs();
        s.expectedFrameMs = tick > 0 ? tick : ClockMath.TICK_MS;
        long last = ClockActivity.lastFrameElapsed;
        // Frames are only expected while it ticks (lit and visible); otherwise there is nothing to measure.
        s.frameAgeMs = tick == 0 ? 0 : (last == 0 ? -1 : now - last);
        s.redrawRequested = redrawRequested;

        Policy.Action action = Policy.decide(s);
        Diag.trace("check(" + checkReason + "): " + action);
        switch (action) {
            case STOP:
                teardown("istenmiyor");
                return;
            case WAIT_SHIZUKU:
                setStatus("Shizuku bekleniyor: " + Shell.describe());
                return;
            case WAIT_DISPLAY:
                setStatus("Arka ekran bulunamadı (976x596). Uygulamadan elle seçilebilir.");
                return;
            case WAIT_REAR:
                setStatus("Arka ekran kapalı; açılınca saat yerleşecek");
                return;
            case LAUNCH:
                tryLaunch(rear.getDisplayId(), checkReason, now);
                return;
            case CHECK_COVER:
                checkCover(rear.getDisplayId());
                return;
            case REDRAW:
                Diag.log("HEALTH", "Kare gelmiyor (son kare " + (s.frameAgeMs < 0 ? "hiç" : s.frameAgeMs + " ms önce")
                        + ", beklenen " + s.expectedFrameMs + " ms); yeniden çizdiriliyor");
                redrawRequested = true;
                ClockActivity.forceRedraw();
                scheduleCheck("çizim kontrolü", REDRAW_RECHECK_MS);
                return;
            case RECREATE:
                recoveries++;
                Diag.log("HEALTH", "Çizim donmuş görünüyor; saat kapatılıp yeniden açılıyor (toparlama #" + recoveries + ")");
                redrawRequested = false;
                ClockActivity.finishCurrent();
                nextLaunchAllowedAt = 0;
                scheduleCheck("donma sonrası yeniden aç", 800);
                return;
            case NONE:
            default:
                if (s.hostOnRear) {
                    if (Policy.isLit(s.rearState) && s.hostVisible) redrawRequested = false;
                    lastYieldPackage = null;
                    setStatus(runningStatus(s));
                }
        }
    }

    private String runningStatus(Policy.Snapshot s) {
        String panel;
        if (Policy.isLit(s.rearState)) panel = s.hostVisible ? "parlak, çalışıyor" : "parlak";
        else if (Policy.isDimmed(s.rearState)) panel = "Xiaomi karartması (dakikalık güncelleme)";
        else panel = Policy.stateName(s.rearState);
        return "Saat arka ekranda: " + panel + (s.shizukuReady ? "" : " — Shizuku kapalı");
    }

    // ------------------------------------------------------------------ placing the clock

    private void tryLaunch(int rearId, String reason, long now) {
        if (launching && now - launchStartedAt < LAUNCH_TIMEOUT_MS) return;
        if (retry.gaveUp()) {
            setStatus("Arka ekrana " + retry.failures() + " kez yerleştirilemedi; bekleniyor. Bildirimden 'Yeniden dene'.");
            return;
        }
        long wait = Math.max(nextLaunchAllowedAt, lastLaunchAt == 0 ? 0 : lastLaunchAt + REAPPLY_MIN_INTERVAL_MS) - now;
        if (wait > 0) {
            scheduleCheck(reason, wait);
            return;
        }
        // Never cover an app the user (or MRSS) put on the rear display: look first.
        launching = true;
        launchStartedAt = now;
        runShell(() -> {
            ShellResult list = Shell.stackList();
            String front = list.ok() ? TaskList.frontOn(list.out, rearId) : null;
            main.post(() -> {
                if (stopping) return;
                Policy.Cover c = Policy.cover(front, getPackageName());
                if (c == Policy.Cover.YIELD) {
                    launching = false;
                    yieldTo(front);
                    return;
                }
                launch(rearId, reason);
            });
        });
    }

    private void launch(int rearId, String reason) {
        long now = SystemClock.elapsedRealtime();
        launching = true;
        launchStartedAt = now;
        lastLaunchAt = now;
        launches++;
        final String token = UUID.randomUUID().toString();
        hostToken = token;
        // Always a fresh window: bringing an existing task forward with --display 0 while locked could
        // pull it to the main display. The old one closes itself (its token is no longer current).
        ClockActivity.finishCurrent();
        boolean locked = getSystemService(KeyguardManager.class).isKeyguardLocked();
        final boolean direct = !locked && now >= directBlockedUntil;
        final int target = direct ? rearId : Display.DEFAULT_DISPLAY;
        Diag.log("LAUNCH", "#" + launches + " neden: " + reason + "; yol: "
                + (direct ? "doğrudan arka ekran " + rearId : "ana ekranda aç + arka ekrana taşı")
                + (locked ? " (telefon kilitli)" : "") + (retry.failures() > 0 ? "; önceki hata " + retry.failures() : ""));
        setStatus("Saat arka ekrana yerleştiriliyor...");
        main.removeCallbacks(launchTimeout);
        main.postDelayed(launchTimeout, LAUNCH_TIMEOUT_MS);
        runShell(() -> {
            ShellResult r = Shell.startClock(getPackageName(), target, token);
            main.post(() -> {
                Diag.log("LAUNCH", "am start --display " + target + " -> " + r.summary() + " | " + r.brief(220));
                if (stopping || !token.equals(hostToken)) return;
                if (!r.ok()) {
                    if (direct) onDirectLaunchFailed("am start: " + r.summary());
                    else onLaunchFailed("am start: " + r.summary());
                    return;
                }
                if (direct && !ClockActivity.isOnRear()) {
                    awaitingDirect = true;
                    main.removeCallbacks(directTimeout);
                    main.postDelayed(directTimeout, DIRECT_LAUNCH_TIMEOUT_MS);
                }
            });
        });
    }

    private void onDirectLaunchTimeout() {
        if (!awaitingDirect) return;
        onDirectLaunchFailed("1,5 sn içinde görünmedi");
    }

    /** HyperOS refused the direct route: use main display + move for a while (not for good). */
    private void onDirectLaunchFailed(String why) {
        awaitingDirect = false;
        if (ClockActivity.isOnRear()) return;
        directBlockedUntil = SystemClock.elapsedRealtime() + DIRECT_LAUNCH_BLOCKED_MS;
        Diag.log("LAUNCH", "Doğrudan arka ekrana açılış olmadı (" + why + "); 30 dk ana ekran + taşıma yolu");
        Display rear = RearDisplays.find(this);
        launching = false;
        if (rear == null) {
            onLaunchFailed("arka ekran yok");
            return;
        }
        lastLaunchAt = 0;
        launch(rear.getDisplayId(), "doğrudan yol reddedildi");
    }

    private void onLaunchFailed(String why) {
        launching = false;
        awaitingDirect = false;
        main.removeCallbacks(launchTimeout);
        main.removeCallbacks(directTimeout);
        long delay = retry.onFailure();
        if (delay < 0) {
            Diag.log("LAUNCH", "Yerleştirilemedi: " + why + ". " + Policy.Retry.GIVE_UP_AFTER
                    + " deneme doldu; ekran açılınca / kilit açılınca / 'Yeniden dene' ile tekrar denenecek");
            setStatus("Arka ekrana yerleştirilemedi (" + why + "). 'Yeniden dene' ya da tanı raporu.");
            return;
        }
        nextLaunchAllowedAt = SystemClock.elapsedRealtime() + delay;
        Diag.log("LAUNCH", "Yerleştirilemedi: " + why + "; " + (delay / 1000) + " sn sonra tekrar (deneme " + retry.failures() + ")");
        setStatus("Yerleştirilemedi, " + (delay / 1000) + " sn sonra tekrar denenecek");
        scheduleCheck("yeniden deneme", delay);
    }

    /** ClockActivity was created on the main display by the launch with [token]: move it to the rear. */
    void onHostCreatedOnMain(int taskId, String token) {
        if (!token.equals(hostToken)) return;
        awaitingDirect = false;
        main.removeCallbacks(directTimeout);
        Display rear = RearDisplays.find(this);
        if (rear == null) {
            ClockActivity.finishCurrent();
            onLaunchFailed("taşınacak arka ekran bulunamadı");
            return;
        }
        final int rearId = rear.getDisplayId();
        runShell(() -> {
            ShellResult r = Shell.moveTask(taskId, rearId);
            main.post(() -> {
                Diag.log("LAUNCH", "am display move-stack " + taskId + " " + rearId + " -> " + r.summary() + " | " + r.brief(200));
                if (!token.equals(hostToken)) return;
                if (r.ok()) {
                    ClockActivity.movedToRear(token);
                } else if (!ClockActivity.isOnRear()) {
                    ClockActivity.finishCurrent();
                    onLaunchFailed("görev taşınamadı: " + r.summary());
                }
            });
        });
    }

    /** ClockActivity is on the rear display. */
    void onHostShownOnRear(int displayId) {
        boolean wasLaunching = launching;
        launching = false;
        awaitingDirect = false;
        main.removeCallbacks(launchTimeout);
        main.removeCallbacks(directTimeout);
        retry.onSuccess();
        nextLaunchAllowedAt = 0;
        redrawRequested = false;
        lastYieldPackage = null;
        if (wasLaunching) {
            long ms = SystemClock.elapsedRealtime() - launchStartedAt;
            Diag.log("LAUNCH", "Saat arka ekranda (ekran " + displayId + ", " + ms + " ms)");
        }
        setStatus("Saat arka ekranda");
        ClockActivity.setKeepLit(keepLitHeld);
        MinuteAlarm.update(this);
        if (Prefs.xiaomiGuard(this)) guardAgainstXiaomi(displayId);
        scheduleCheck("yerleşti", 1_000L);
    }

    /**
     * Xiaomi's rear launcher under the clock would close it at the next dim: restart Xiaomi's rear
     * app once (it comes back without the launcher). Not while its launcher is in front.
     */
    private void guardAgainstXiaomi(int displayId) {
        runShell(() -> {
            ShellResult list = Shell.stackList();
            if (!list.ok()) {
                main.post(() -> Diag.log("GUARD", "Görev listesi okunamadı: " + list.summary()));
                return;
            }
            if (!TaskList.xiaomiLauncherUnder(list.out, displayId, getPackageName())) return;
            ShellResult r = Shell.restartXiaomiRear();
            main.post(() -> Diag.log("GUARD", "Xiaomi arka ekran başlatıcısı saatin altındaydı; uygulaması bir kez yeniden başlatıldı: " + r.summary()));
        });
    }

    /** Something other than the clock is in front on the rear. */
    private void checkCover(int rearId) {
        runShell(() -> {
            ShellResult list = Shell.stackList();
            String front = list.ok() ? TaskList.frontOn(list.out, rearId) : null;
            main.post(() -> {
                if (stopping || ClockActivity.visibleOnRear) return;
                if (!list.ok()) {
                    Diag.log("COVER", "Görev listesi okunamadı: " + list.summary());
                    return;
                }
                switch (Policy.cover(front, getPackageName())) {
                    case BRING_BACK:
                        Diag.log("COVER", "Xiaomi arka ekranı geri aldı (" + front + "); saat öne getiriliyor");
                        tryLaunch(rearId, "Xiaomi ekranı geri aldı", SystemClock.elapsedRealtime());
                        break;
                    case YIELD:
                        yieldTo(front);
                        break;
                    case NOTHING:
                    default:
                        // Ours in front but not started yet (a moment after waking): look again shortly.
                        scheduleCheck("görünürlük bekleniyor", 2_000L);
                }
            });
        });
    }

    /** Another app has the rear display (camera, MRSS, Quick Switch): don't fight over it. */
    private void yieldTo(String front) {
        if (!front.equals(lastYieldPackage)) {
            Diag.log("COVER", "Arka ekranda başka uygulama: " + front + " — saat ona dokunmuyor, o çıkınca geri gelir");
            lastYieldPackage = front;
        }
        setStatus("Arka ekranda " + front + " açık; saat bekliyor");
        scheduleCheck("başka uygulama", YIELD_RECHECK_MS);
    }

    void onHostRefused() {
        scheduleCheck("eski istek kapandı", 1_000L);
    }

    void onHostStranded(String token) {
        if (token != null && token.equals(hostToken)) onLaunchFailed("ana ekranda kaldı");
    }

    void onHostVisibility(boolean visible) {
        if (visible) {
            scheduleCheck("saat görünür", 300L);
        } else {
            scheduleCheck("saat gizlendi", 700L);
            main.removeCallbacks(lateCheck);
            main.postDelayed(lateCheck, 2_000L);
        }
    }

    void onHostDestroyed(boolean changingConfigurations) {
        if (stopping || changingConfigurations) return;
        scheduleCheck("saat kapandı", 700L);
    }

    void onRearStateSeen(int state) {
        // The service's own listener drives decisions; this keeps the status line fresh.
        scheduleCheck("panel " + Policy.stateName(state), CHECK_DELAY_MS);
    }

    private void onShizukuMaybeReady(String why) {
        if (!Shell.ready()) {
            scheduleCheck(why, 0);
            return;
        }
        retry.reset();
        nextLaunchAllowedAt = 0;
        applyLitTime();
        scheduleCheck(why, 300L);
    }

    // ------------------------------------------------------------------ light

    /** Keep the rear lit while unlocked with the main screen on, if the user chose that. */
    private void updateKeepLit() {
        boolean unlocked = !getSystemService(KeyguardManager.class).isKeyguardLocked();
        Display m = getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY);
        boolean mainOn = m != null && m.getState() == Display.STATE_ON;
        boolean hold = Policy.keepLit(Prefs.keepLitUnlocked(this), unlocked, mainOn) && !stopping;
        if (hold == keepLitHeld) return;
        keepLitHeld = hold;
        ClockActivity.setKeepLit(hold);
        Diag.log("LIGHT", hold ? "Kilit açıkken parlak tutuluyor" : "Parlak tutma bitti (Xiaomi karartması geçerli)");
        if (!hold) return;
        Display rear = RearDisplays.find(this);
        if (rear == null || Policy.isLit(rear.getState()) || !ClockActivity.isOnRear()) return;
        // HyperOS covers a rear woken while the main screen is on sideways ("press power"): skip then.
        boolean sideways = m.getRotation() == Surface.ROTATION_90 || m.getRotation() == Surface.ROTATION_270;
        if (sideways) return;
        final int id = rear.getDisplayId();
        runShell(() -> {
            ShellResult r = Shell.wake(id);
            main.post(() -> Diag.log("LIGHT", "Arka ekran uyandırıldı: " + r.summary()));
        });
    }

    /** Xiaomi's "stays lit for": the user's value, or Xiaomi's own one put back. */
    private void applyLitTime() {
        final int want = Prefs.litTimeMs(this);
        final String saved = Prefs.savedXiaomiTimeout(this);
        if (want <= 0 && saved == null) return;
        runShell(() -> {
            if (!Shell.ready()) return;
            ShellResult cur = Shell.getRearTimeout();
            if (!cur.ok()) {
                main.post(() -> Diag.log("LIGHT", "Xiaomi parlak kalma süresi okunamadı: " + cur.summary()));
                return;
            }
            String value = cur.out.trim();
            if (want > 0) {
                if (saved == null) Prefs.setSavedXiaomiTimeout(this, value.isEmpty() || "null".equals(value) ? Prefs.UNSET : value);
                if (value.equals(Integer.toString(want))) return;
                ShellResult r = Shell.setRearTimeout(want);
                main.post(() -> Diag.log("LIGHT", "Xiaomi parlak kalma süresi " + want + " ms (önceki: " + value + "): " + r.summary()));
            } else {
                restoreLitTimeNow(saved);
            }
        });
    }

    /** Shell thread. Puts Xiaomi's own timeout back. */
    private void restoreLitTimeNow(String saved) {
        if (saved == null || !Shell.ready()) return;
        ShellResult r = Prefs.UNSET.equals(saved) ? Shell.deleteRearTimeout() : Shell.putRearTimeoutText(saved);
        if (r.ok()) Prefs.setSavedXiaomiTimeout(this, null);
        main.post(() -> Diag.log("LIGHT", "Xiaomi'nin kendi parlak kalma süresi geri yüklendi (" + saved + "): " + r.summary()));
    }

    // ------------------------------------------------------------------ stopping

    void stopByUser(String why) {
        if (stopping) return;
        Diag.log("SERVICE", "Kullanıcı durdurdu: " + why);
        Prefs.setWanted(this, false);
        teardown("kullanıcı");
    }

    private void teardown(String why) {
        stopping = true;
        main.removeCallbacksAndMessages(null);
        hostToken = null;
        keepLitHeld = false;
        ClockActivity.setKeepLit(false);
        ClockActivity.finishCurrent();
        MinuteAlarm.cancel(this);
        setStatus("Durduruluyor");
        final String saved = Prefs.savedXiaomiTimeout(this);
        Display rear = RearDisplays.find(this);
        final int rearId = rear != null ? rear.getDisplayId() : Prefs.rememberedRear(this);
        runShell(() -> {
            restoreLitTimeNow(saved);
            if (rearId > 0 && Shell.ready()) {
                ShellResult r = Shell.restoreXiaomiLauncher(rearId);
                main.post(() -> Diag.log("SERVICE", "Xiaomi arka ekranı geri getirildi: " + r.summary()));
            } else if (saved != null) {
                main.post(() -> Diag.log("SERVICE", "Shizuku kapalı: Xiaomi ayarı şimdi geri yüklenemedi"));
            }
            main.post(this::keepOrStopForAod);
        });
        if (shell == null || shell.isShutdown()) keepOrStopForAod();
        Diag.log("SERVICE", "Kapatılıyor (" + why + ")");
    }

    private void stopSelfSafely() {
        lastStatus = "Kapalı";
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        main.removeCallbacksAndMessages(null);
        try {
            getSystemService(DisplayManager.class).unregisterDisplayListener(displayListener);
            unregisterReceiver(subScreenOn);
            unregisterReceiver(screenEvents);
        } catch (RuntimeException ignored) {
            // Not registered.
        }
        Shizuku.removeBinderReceivedListener(binderReceived);
        Shizuku.removeBinderDeadListener(binderDead);
        Shizuku.removeRequestPermissionResultListener(permissionResult);
        if (shell != null) shell.shutdown();
        long up = (SystemClock.elapsedRealtime() - startedAt) / 1000;
        Diag.log("SERVICE", "Koruma servisi durdu (" + up + " sn çalıştı, " + launches + " yerleştirme, "
                + recoveries + " donma toparlaması)" + (Prefs.wanted(this) ? " — beklenmedik: sistem kapattı" : ""));
        if (instance == this) instance = null;
        lastStatus = "Kapalı";
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    // ------------------------------------------------------------------ helpers

    private void runShell(Runnable r) {
        if (shell == null || shell.isShutdown()) return;
        try {
            shell.execute(r);
        } catch (RejectedExecutionException ignored) {
            // Stopping.
        }
    }

    private void setStatus(String s) {
        status = s;
        lastStatus = s;
        if (stopping && !"Durduruluyor".equals(s)) return;
        if (stopping && Prefs.aodEnabled(this)) return;
        if (s.equals(postedStatus)) return;
        postedStatus = s;
        try {
            getSystemService(android.app.NotificationManager.class).notify(NOTIFICATION_ID, notification(s));
        } catch (RuntimeException e) {
            Diag.trace("notify failed: " + e);
        }
    }

    private Notification notification(String text) {
        PendingIntent open = PendingIntent.getActivity(this, 1, new Intent(this, MainActivity.class),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent stop = PendingIntent.getForegroundService(this, 2,
                new Intent(this, KeeperService.class).setAction(ACTION_STOP),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent again = PendingIntent.getForegroundService(this, 3,
                new Intent(this, KeeperService.class).setAction(ACTION_RECHECK),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Builder(this, CHANNEL)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("SRKN Automatic V3")
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setContentIntent(open)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(false)
                .setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
                .addAction(new Notification.Action.Builder(null, "Durdur", stop).build())
                .addAction(new Notification.Action.Builder(null, "Yeniden dene", again).build())
                .build();
    }

    /** For the report. */
    static String debugState() {
        KeeperService k = instance;
        if (k == null) return "kapalı";
        return "çalışıyor " + (SystemClock.elapsedRealtime() - k.startedAt) / 1000 + " sn; yerleştirme " + k.launches
                + ", donma toparlama " + k.recoveries + ", ardışık hata " + k.retry.failures()
                + (k.directBlockedUntil > SystemClock.elapsedRealtime() ? ", doğrudan yol geçici kapalı" : "")
                + (k.keepLitHeld ? ", parlak tutuluyor" : "")
                + "; kilit ekranı saati: " + (Prefs.aodEnabled(k) ? (k.aodSuppressed ? "açık (şimdilik bekliyor)" : "açık") : "kapalı");
    }
}
