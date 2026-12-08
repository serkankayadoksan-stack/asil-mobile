package com.srkn.automatic;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.view.Display;
import android.view.GestureDetector;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import java.lang.ref.WeakReference;

/**
 * The clock on the rear display.
 *
 * Getting there: the keeper launches it straight onto the rear display (allowed while unlocked
 * by the miui.rear.policy opt-in) or, while locked, onto the main display, translucent and
 * untouchable, and moves its task to the rear, where it is recreated. Each launch carries a
 * one-time token; without the current one it closes at once (it is exported for the shell).
 *
 * Staying right: a display listener follows the rear's power state.
 *  - ON: redraw 8 times a second (once a second in the user's dim mode).
 *  - Dimmed by Xiaomi (DOZE / DOZE_SUSPEND): in DOZE_SUSPEND the panel driver refuses new frames,
 *    which is exactly what made the V2 clock look stopped. Here the seconds hand is hidden and,
 *    at every minute (exact alarm), a draw wake lock switches the panel to DOZE for a moment so
 *    the new hour/minute frame gets through, as the system's always-on displays do.
 *  - OFF: nothing is drawn; the first frame after it lights shows the right time.
 */
public class ClockActivity extends Activity {
    static final String EXTRA_TOKEN = "token";

    // Read by the keeper (same process, main thread writes).
    static volatile long lastFrameElapsed;
    static volatile int lastFrameDisplay = -1;
    static volatile boolean visibleOnRear;
    private static WeakReference<ClockActivity> current;
    private static boolean keepLitWanted;

    private static final long STRANDED_MS = 10_000L;
    private static final long PUSH_HOLD_MS = 300L;
    private static final long PUSH_REDRAW_DELAY_MS = 50L;
    // PowerManager.DRAW_WAKE_LOCK (hidden in the SDK, open to any app with WAKE_LOCK).
    private static final int DRAW_WAKE_LOCK = 0x80;
    private static final long STOP_CONFIRM_MS = 3_000L;

    private final Handler main = new Handler(Looper.getMainLooper());
    private ClockView clock;
    private GestureDetector gestures;
    private boolean onRear;
    private boolean started;
    private boolean userDim;
    private boolean autoDimmed;
    private int rearState = Policy.STATE_UNKNOWN;
    private long lastTouch = SystemClock.elapsedRealtime();
    private long stopArmedUntil;
    private long lastPush;
    private int pushes;
    private OnBackInvokedCallback backCallback;

    private final Runnable redraw = () -> {
        if (clock != null) clock.invalidate();
    };
    private final Runnable strandedOnMain = () -> {
        if (isFinishing() || isDestroyed() || onRear) return;
        Diag.log("CLOCK", "Ana ekranda kaldı (taşınamadı); kapatılıyor");
        KeeperService k = KeeperService.instance;
        if (k != null) k.onHostStranded(intentToken());
        finishQuietly();
    };
    private final Runnable autoDimCheck = new Runnable() {
        @Override
        public void run() {
            int sec = Prefs.autoDimSec(ClockActivity.this);
            if (sec > 0 && !userDim && started && Policy.isLit(rearState)
                    && Policy.autoDimDue(sec, lastTouch, SystemClock.elapsedRealtime())) {
                userDim = true;
                autoDimmed = true;
                Diag.log("CLOCK", "Otomatik loş mod (" + sec + " sn dokunulmadı)");
                updatePlan();
            }
            if (started && sec > 0) main.postDelayed(this, 1_000L);
        }
    };
    private final Runnable clearNote = () -> {
        if (clock != null) clock.setNote(null);
    };

    private final DisplayManager.DisplayListener displayListener = new DisplayManager.DisplayListener() {
        @Override public void onDisplayAdded(int displayId) {}
        @Override public void onDisplayRemoved(int displayId) {}
        @Override public void onDisplayChanged(int displayId) {
            Display d = getDisplay();
            if (d != null && displayId == d.getDisplayId()) onRearStateChanged();
        }
    };

    // Size/position changed in the app: apply at once (and push it if the panel is dimmed).
    private final android.content.SharedPreferences.OnSharedPreferenceChangeListener prefsChanged = (sp, key) -> {
        if (clock == null || key == null) return;
        if (key.equals(Prefs.CLOCK_SCALE_PCT) || key.equals(Prefs.CLOCK_DX) || key.equals(Prefs.CLOCK_DY)) {
            clock.setPlacement(RearDisplays.placement(this, getDisplay()));
            if (Policy.isDimmed(rearState)) pushFrame("yerleşim değişti");
        }
    };

    private final BroadcastReceiver timeChanged = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            Diag.log("CLOCK", "Saat/saat dilimi değişti: " + intent.getAction());
            if (clock != null) clock.invalidate();
            if (Policy.isDimmed(rearState)) pushFrame("saat değişti");
            MinuteAlarm.update(ClockActivity.this);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        KeeperService keeper = KeeperService.instance;
        String token = intentToken();
        if (keeper == null || token == null || !token.equals(keeper.hostToken())) {
            Diag.log("CLOCK", "İstenmeden açıldı (token yok/eski); kapatılıyor");
            finishQuietly();
            if (keeper != null) keeper.onHostRefused();
            return;
        }
        current = new WeakReference<>(this);
        setShowWhenLocked(true);

        Display display = getDisplay();
        int displayId = display == null ? -1 : display.getDisplayId();
        if (display == null || displayId == Display.DEFAULT_DISPLAY) {
            // Only passing through on the way to the rear: invisible, touches go through.
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE);
            View empty = new View(this);
            empty.setBackgroundColor(Color.TRANSPARENT);
            setContentView(empty);
            main.postDelayed(strandedOnMain, STRANDED_MS);
            Diag.log("CLOCK", "Ana ekranda oluşturuldu, görev " + getTaskId() + " arka ekrana taşınacak");
            keeper.onHostCreatedOnMain(getTaskId(), token);
            return;
        }

        onRear = true;
        // Opaque on the rear: the system need not draw anything behind it.
        setTranslucent(false);
        getWindow().setBackgroundDrawableResource(android.R.color.black);
        WindowManager.LayoutParams lp = getWindow().getAttributes();
        // Cover the whole 976 x 596 panel, camera area included, so the layout equals the approved V2 screen.
        lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        getWindow().setAttributes(lp);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);
        getWindow().setDecorFitsSystemWindows(false);

        clock = new ClockView(this, true);
        clock.setFrameListener(() -> {
            Display d = getDisplay();
            lastFrameElapsed = SystemClock.elapsedRealtime();
            lastFrameDisplay = d == null ? -1 : d.getDisplayId();
        });
        clock.setPlacement(RearDisplays.placement(this, display));
        Prefs.sp(this).registerOnSharedPreferenceChangeListener(prefsChanged);
        setContentView(clock);
        hideBars();
        setupGestures();

        if (Build.VERSION.SDK_INT >= 33) {
            // Xiaomi's rear strip sends BACK: never let it close the clock by accident.
            backCallback = () -> Diag.log("CLOCK", "Geri hareketi yok sayıldı");
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback);
        }

        getSystemService(DisplayManager.class).registerDisplayListener(displayListener, main);
        IntentFilter f = new IntentFilter();
        f.addAction(Intent.ACTION_TIME_CHANGED);
        f.addAction(Intent.ACTION_TIMEZONE_CHANGED);
        f.addAction(Intent.ACTION_DATE_CHANGED);
        registerReceiver(timeChanged, f, Context.RECEIVER_NOT_EXPORTED);

        rearState = display.getState();
        int[] wh = RearDisplays.size(display);
        Diag.log("CLOCK", "Arka ekranda açıldı: ekran " + displayId + " (" + wh[0] + "x" + wh[1] + ", "
                + Policy.stateName(rearState) + "), görev " + getTaskId());
        Diag.log("CLOCK", "Yerleşim: boyut %" + Prefs.clockScalePct(this) + ", ince ayar " + Prefs.clockDx(this) + "/"
                + Prefs.clockDy(this) + " px; " + RearDisplays.describeCutout(display));
        clock.post(() -> {
            if (clock.getWidth() != wh[0] || clock.getHeight() != wh[1]) {
                Diag.log("CLOCK", "UYARI: pencere " + clock.getWidth() + "x" + clock.getHeight()
                        + " ekran " + wh[0] + "x" + wh[1] + " değil (yerleşim kayabilir)");
            }
        });
        applyKeepLit();
        keeper.onHostShownOnRear(displayId);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        KeeperService keeper = KeeperService.instance;
        String token = intent.getStringExtra(EXTRA_TOKEN);
        if (keeper != null && token != null && token.equals(keeper.hostToken())) {
            setIntent(intent);
            Diag.log("CLOCK", "Öne getirildi (yeni istek)");
            if (onRear) {
                Display d = getDisplay();
                keeper.onHostShownOnRear(d == null ? -1 : d.getDisplayId());
            }
        }
    }

    @Override
    protected void onStart() {
        super.onStart();
        started = true;
        if (!onRear) return;
        if (isCurrent()) visibleOnRear = true;
        lastTouch = SystemClock.elapsedRealtime();
        // In case the listener missed a change while hidden.
        onRearStateChanged();
        updatePlan();
        if (Policy.isDimmed(rearState)) pushWhenDrawn();
        main.removeCallbacks(autoDimCheck);
        main.postDelayed(autoDimCheck, 1_000L);
        Diag.log("CLOCK", "Görünür (onStart), ekran " + Policy.stateName(rearState));
        KeeperService k = KeeperService.instance;
        if (k != null) k.onHostVisibility(true);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (onRear) {
            hideBars();
            if (clock != null) clock.invalidate();
        }
    }

    @Override
    protected void onStop() {
        started = false;
        if (onRear) {
            // A replaced window stops after its replacement started: leave the new one's flag alone.
            if (isCurrent()) visibleOnRear = false;
            main.removeCallbacks(autoDimCheck);
            updatePlan();
            MinuteAlarm.update(this);
            Diag.log("CLOCK", "Gizlendi (onStop), ekran " + Policy.stateName(rearState) + (isFinishing() ? ", kapanıyor" : ""));
            KeeperService k = KeeperService.instance;
            if (k != null && !isFinishing()) k.onHostVisibility(false);
        }
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        if (isCurrent()) {
            current = null;
            visibleOnRear = false;
        }
        if (onRear) {
            Prefs.sp(this).unregisterOnSharedPreferenceChangeListener(prefsChanged);
            try {
                getSystemService(DisplayManager.class).unregisterDisplayListener(displayListener);
                unregisterReceiver(timeChanged);
            } catch (RuntimeException ignored) {
                // Not registered.
            }
            if (backCallback != null && Build.VERSION.SDK_INT >= 33) {
                getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCallback);
            }
            MinuteAlarm.update(this);
            Diag.log("CLOCK", "Kapandı (onDestroy" + (isChangingConfigurations() ? ", yapılandırma değişti" : "") + ")");
            KeeperService k = KeeperService.instance;
            if (k != null) k.onHostDestroyed(isChangingConfigurations());
        }
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && onRear) hideBars();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // Ignored on purpose (see the back callback); stop from the app, the notification or a double long-press.
        if (!onRear) super.onBackPressed();
    }

    @Override
    public boolean onKeyUp(int keyCode, KeyEvent event) {
        if (onRear && keyCode == KeyEvent.KEYCODE_BACK) return true;
        return super.onKeyUp(keyCode, event);
    }

    // ------------------------------------------------------------------ display state

    private void onRearStateChanged() {
        Display d = getDisplay();
        if (d == null || clock == null) return;
        int state = d.getState();
        if (state == rearState) return;
        int old = rearState;
        rearState = state;
        boolean litChange = Policy.isLit(old) != Policy.isLit(state) || state == Policy.STATE_OFF || old == Policy.STATE_OFF;
        if (litChange) Diag.log("CLOCK", "Arka ekran " + Policy.stateName(old) + " -> " + Policy.stateName(state));
        else Diag.trace("rear " + Policy.stateName(old) + " -> " + Policy.stateName(state));
        if (Policy.isLit(state) && autoDimmed) {
            // Woken again (a double tap on the dark panel): back to normal brightness.
            userDim = false;
            autoDimmed = false;
            lastTouch = SystemClock.elapsedRealtime();
        }
        updatePlan();
        // Just dimmed: put a frame without the seconds hand on the panel now.
        if (Policy.isDimmed(state) && !Policy.isDimmed(old)) pushFrame("karardı");
        // Anything drawn while suspended never reached the panel: draw again.
        if (old == Policy.STATE_DOZE_SUSPEND && (Policy.isLit(state) || state == Policy.STATE_DOZE)) clock.invalidate();
        MinuteAlarm.update(this);
        KeeperService k = KeeperService.instance;
        if (k != null) k.onRearStateSeen(state);
    }

    private void updatePlan() {
        if (clock == null) return;
        Policy.RenderPlan plan = Policy.RenderPlan.of(rearState, started && onRear, userDim);
        clock.setPlan(plan.tickMs, plan.showSeconds, userDim);
        applyBrightness();
    }

    /** Called each minute by the alarm while the rear is lit or dimmed. */
    private void onMinute() {
        if (clock == null) return;
        clock.invalidate();
        if (Policy.isDimmed(rearState)) pushFrame("dakika");
    }

    /**
     * Gets the current frame onto a dimmed rear panel. In DOZE_SUSPEND the display driver drops
     * new frames; while a draw wake lock is held the system switches the display to DOZE, where
     * frames get through. Take one, then draw once the panel is in DOZE.
     */
    private void pushFrame(String why) {
        try {
            getSystemService(PowerManager.class).newWakeLock(DRAW_WAKE_LOCK, "SRKN:rear-draw").acquire(PUSH_HOLD_MS);
        } catch (RuntimeException e) {
            Diag.log("CLOCK", "Loş panele kare gönderilemedi: " + e.getMessage());
            return;
        }
        pushes++;
        lastPush = SystemClock.elapsedRealtime();
        if (pushes <= 3 || pushes % 60 == 0) Diag.log("CLOCK", "Loş panele kare (" + why + "), toplam " + pushes);
        main.removeCallbacks(redraw);
        main.postDelayed(redraw, PUSH_REDRAW_DELAY_MS);
    }

    /** Back in front on a dimmed panel: push once the first frame has been drawn. */
    private void pushWhenDrawn() {
        if (clock == null) return;
        clock.getViewTreeObserver().registerFrameCommitCallback(() -> pushFrame("yeniden görünür"));
        clock.invalidate();
    }

    // ------------------------------------------------------------------ light

    private void applyKeepLit() {
        if (!onRear) return;
        if (keepLitWanted) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    /** Experimental: low brightness for this window (rear display only) in the user's dim mode. */
    private void applyBrightness() {
        if (!onRear) return;
        WindowManager.LayoutParams lp = getWindow().getAttributes();
        float want = (userDim && Prefs.dimBrightness(this)) ? 0.05f : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
        if (lp.screenBrightness != want) {
            lp.screenBrightness = want;
            getWindow().setAttributes(lp);
        }
    }

    // ------------------------------------------------------------------ touch

    private void setupGestures() {
        gestures = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            @Override public boolean onDown(MotionEvent e) {
                lastTouch = SystemClock.elapsedRealtime();
                return true;
            }

            @Override public boolean onDoubleTap(MotionEvent e) {
                userDim = !userDim;
                autoDimmed = false;
                lastTouch = SystemClock.elapsedRealtime();
                Diag.log("CLOCK", "Çift dokunuş: " + (userDim ? "loş" : "normal"));
                updatePlan();
                return true;
            }

            @Override public void onLongPress(MotionEvent e) {
                long now = SystemClock.elapsedRealtime();
                if (now < stopArmedUntil) {
                    Diag.log("CLOCK", "İkinci uzun basış: kullanıcı durdurdu");
                    KeeperService.userStop(ClockActivity.this, "saat üzerinde çift uzun basış");
                    return;
                }
                stopArmedUntil = now + STOP_CONFIRM_MS;
                clock.setNote("Durdurmak için 3 sn içinde tekrar uzun basın");
                main.removeCallbacks(clearNote);
                main.postDelayed(clearNote, STOP_CONFIRM_MS);
            }
        });
        clock.setOnTouchListener((v, ev) -> gestures.onTouchEvent(ev));
    }

    private void hideBars() {
        WindowInsetsController c = getWindow().getInsetsController();
        if (c != null) {
            c.hide(WindowInsets.Type.systemBars());
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        }
    }

    private String intentToken() {
        Intent i = getIntent();
        return i == null ? null : i.getStringExtra(EXTRA_TOKEN);
    }

    private boolean isCurrent() {
        WeakReference<ClockActivity> c = current;
        return c != null && c.get() == this;
    }

    private void finishQuietly() {
        finishAndRemoveTask();
        overridePendingTransition(0, 0);
    }

    // ------------------------------------------------------------------ for the keeper (main thread)

    private static ClockActivity showing() {
        WeakReference<ClockActivity> c = current;
        ClockActivity a = c == null ? null : c.get();
        return a != null && !a.isFinishing() && !a.isDestroyed() ? a : null;
    }

    /** The clock exists on the rear display (visible or not). */
    static boolean isOnRear() {
        ClockActivity a = showing();
        return a != null && a.onRear;
    }

    static int rearDisplayIdShown() {
        ClockActivity a = showing();
        if (a == null || !a.onRear) return -1;
        Display d = a.getDisplay();
        return d == null ? -1 : d.getDisplayId();
    }

    /** The redraw period it runs at now (0 when not ticking). */
    static long currentTickMs() {
        ClockActivity a = showing();
        return a == null || a.clock == null ? 0 : a.clock.tickMs();
    }

    static void forceRedraw() {
        ClockActivity a = showing();
        if (a == null || a.clock == null) return;
        a.updatePlan();
        a.clock.invalidate();
    }

    static void finishCurrent() {
        ClockActivity a = showing();
        if (a != null) a.finishQuietly();
        current = null;
        visibleOnRear = false;
    }

    /** The keeper moved the main-display launch to the rear: stop the stranded timer. */
    static void movedToRear(String token) {
        ClockActivity a = showing();
        if (a == null || a.onRear || token == null || !token.equals(a.intentToken())) return;
        a.main.removeCallbacks(a.strandedOnMain);
    }

    static void setKeepLit(boolean on) {
        keepLitWanted = on;
        ClockActivity a = showing();
        if (a != null) a.applyKeepLit();
    }

    /** Whether the minute alarm is needed: on the rear, visible, and the panel not off. */
    static boolean needsMinuteAlarm() {
        ClockActivity a = showing();
        return a != null && a.onRear && a.started && a.rearState != Policy.STATE_OFF;
    }

    static void onMinuteAlarm() {
        ClockActivity a = showing();
        if (a != null) a.onMinute();
    }

    static String debugState() {
        ClockActivity a = showing();
        if (a == null) return "yok";
        long age = lastFrameElapsed == 0 ? -1 : SystemClock.elapsedRealtime() - lastFrameElapsed;
        return (a.onRear ? "arka ekranda" : "ana ekranda (taşınıyor)")
                + ", " + (a.started ? "görünür" : "gizli")
                + ", panel " + Policy.stateName(a.rearState)
                + ", çizim " + (a.clock == null ? 0 : a.clock.tickMs()) + " ms"
                + (a.userDim ? ", loş" : "")
                + ", son kare " + (age < 0 ? "yok" : age + " ms önce")
                + ", loş kare " + a.pushes
                + (a.lastPush > 0 ? " (son " + (SystemClock.elapsedRealtime() - a.lastPush) / 1000 + " sn önce)" : "");
    }
}
