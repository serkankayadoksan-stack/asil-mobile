package com.srkn.automatic;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Canvas;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.BatteryManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.GestureDetector;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;

import java.util.TimeZone;
import java.util.UUID;

/**
 * Lock-screen clock on the main display (V3.2): the SRKN dial alone, centred, signature under it,
 * dim, over the lock screen, keeping the screen on. Started by the keeper when the screen goes off
 * (through Shizuku, as the shell may start activities and this one turns the screen back on).
 *
 *  - Double tap or Back: closes it, showing the lock screen (which then times out as usual and
 *    brings the clock back).
 *  - Unlock: closes it.
 *  - Power button while it shows: stays off until the user unlocks or wakes the screen (keeper).
 *  - Proximity sensor covered for 2 s (pocket, face down on a table): screen off, same rule.
 *  - Battery under the user's limit and not charging: closes it.
 *  - Burn-in: the picture moves up to 9 px every 5 minutes; redraws once a minute (seconds off).
 */
public class AodActivity extends Activity {
    static final String EXTRA_TOKEN = "token";
    static final String EXTRA_PREVIEW = "preview";
    /** One per app process: the keeper and the app pass it; anyone else's launch closes at once. */
    static final String TOKEN = UUID.randomUUID().toString();

    static volatile boolean visible;
    static volatile long lastVisibleElapsed;

    private static final long POCKET_MS = 2_000L;

    private final Handler main = new Handler(Looper.getMainLooper());
    private AodView view;
    private boolean preview;
    private SensorManager sensors;
    private Sensor proximity;
    private final Runnable pocket = () -> {
        Diag.log("AOD", "Yakınlık sensörü 2 sn kapalı (cep / yüzüstü): ekran kapatılıyor");
        KeeperService k = KeeperService.instance;
        if (k != null && !preview) k.onAodPocket();
        finishQuietly();
    };

    private final SensorEventListener proximityListener = new SensorEventListener() {
        @Override public void onSensorChanged(SensorEvent e) {
            boolean near = e.values.length > 0 && e.values[0] < Math.min(3f, e.sensor.getMaximumRange());
            main.removeCallbacks(pocket);
            if (near) main.postDelayed(pocket, POCKET_MS);
        }

        @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}
    };

    private final BroadcastReceiver events = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            String a = intent.getAction();
            if (Intent.ACTION_USER_PRESENT.equals(a)) {
                Diag.log("AOD", "Kilit açıldı: kilit ekranı saati kapandı");
                finishQuietly();
            } else if (Intent.ACTION_BATTERY_CHANGED.equals(a)) {
                int level = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                int scale = intent.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
                int status = intent.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
                boolean charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL;
                int pct = level < 0 ? -1 : level * 100 / Math.max(1, scale);
                if (!charging && pct >= 0 && pct < Prefs.aodMinBattery(AodActivity.this)) {
                    Diag.log("AOD", "Pil %" + pct + ": kilit ekranı saati kapandı");
                    finishQuietly();
                }
            } else if (Intent.ACTION_TIME_CHANGED.equals(a) || Intent.ACTION_TIMEZONE_CHANGED.equals(a)) {
                if (view != null) view.invalidate();
            }
        }
    };

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Intent i = getIntent();
        if (i == null || !TOKEN.equals(i.getStringExtra(EXTRA_TOKEN))) {
            Diag.log("AOD", "İstenmeden açıldı; kapatılıyor");
            finishQuietly();
            return;
        }
        preview = i.getBooleanExtra(EXTRA_PREVIEW, false);
        setShowWhenLocked(true);
        if (!preview) setTurnScreenOn(true);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        WindowManager.LayoutParams lp = getWindow().getAttributes();
        lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        lp.screenBrightness = Policy.aodWindowBrightness(Prefs.aodBrightnessPct(this));
        getWindow().setAttributes(lp);
        getWindow().setDecorFitsSystemWindows(false);

        view = new AodView(this);
        setContentView(view);
        hideBars();

        GestureDetector g = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            @Override public boolean onDown(MotionEvent e) {
                return true;
            }

            @Override public boolean onDoubleTap(MotionEvent e) {
                Diag.log("AOD", "Çift dokunuş: kilit ekranına geçildi");
                finishQuietly();
                return true;
            }
        });
        view.setOnTouchListener((v, ev) -> g.onTouchEvent(ev));

        IntentFilter f = new IntentFilter();
        f.addAction(Intent.ACTION_USER_PRESENT);
        f.addAction(Intent.ACTION_BATTERY_CHANGED);
        f.addAction(Intent.ACTION_TIME_CHANGED);
        f.addAction(Intent.ACTION_TIMEZONE_CHANGED);
        registerReceiver(events, f, Context.RECEIVER_NOT_EXPORTED);

        sensors = getSystemService(SensorManager.class);
        proximity = sensors == null ? null : sensors.getDefaultSensor(Sensor.TYPE_PROXIMITY);
        Diag.log("AOD", (preview ? "Önizleme" : "Kilit ekranı saati açıldı") + ": boyut %" + Prefs.aodSizePct(this)
                + ", parlaklık %" + Prefs.aodBrightnessPct(this) + (proximity == null ? ", yakınlık sensörü yok" : ""));
    }

    @Override
    protected void onStart() {
        super.onStart();
        visible = true;
        lastVisibleElapsed = SystemClock.elapsedRealtime();
        if (proximity != null && !preview) sensors.registerListener(proximityListener, proximity, SensorManager.SENSOR_DELAY_NORMAL);
        if (view != null) view.startTicking();
    }

    @Override
    protected void onStop() {
        visible = false;
        lastVisibleElapsed = SystemClock.elapsedRealtime();
        main.removeCallbacks(pocket);
        if (proximity != null) sensors.unregisterListener(proximityListener);
        if (view != null) view.stopTicking();
        super.onStop();
        // Not meant to linger behind the lock screen or the home screen.
        if (!isChangingConfigurations()) finishQuietly();
    }

    @Override
    protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        try {
            unregisterReceiver(events);
        } catch (RuntimeException ignored) {
            // Not registered (closed in onCreate).
        }
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        finishQuietly();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    private void hideBars() {
        WindowInsetsController c = getWindow().getInsetsController();
        if (c != null) {
            c.hide(WindowInsets.Type.systemBars());
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        }
    }

    private void finishQuietly() {
        if (isFinishing()) return;
        finishAndRemoveTask();
        overridePendingTransition(0, 0);
    }

    /** Opens the clock from the app, unlocked, to see it (no screen-on, no pocket sensor). */
    static void preview(Context c) {
        c.startActivity(new Intent(c, AodActivity.class)
                .putExtra(EXTRA_TOKEN, TOKEN)
                .putExtra(EXTRA_PREVIEW, true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    /** Redraws once a minute (or 8 times a second with the seconds hand), aligned to the clock. */
    private final class AodView extends View {
        private final ClockRenderer renderer;
        private boolean ticking;
        private final Runnable tick = new Runnable() {
            @Override public void run() {
                if (!ticking) return;
                invalidate();
                postDelayed(this, ClockMath.delayToNextTick(System.currentTimeMillis(), period()));
            }
        };

        AodView(Context c) {
            super(c);
            renderer = new ClockRenderer(c.getResources());
            setBackgroundColor(0xff000000);
        }

        private long period() {
            return Prefs.aodSeconds(getContext()) ? ClockMath.TICK_MS : 60_000L;
        }

        void startTicking() {
            ticking = true;
            removeCallbacks(tick);
            post(tick);
        }

        void stopTicking() {
            ticking = false;
            removeCallbacks(tick);
        }

        @Override
        protected void onDraw(Canvas canvas) {
            Context c = getContext();
            renderer.drawAod(canvas, getWidth(), getHeight(), System.currentTimeMillis(), TimeZone.getDefault(),
                    Prefs.aodSeconds(c), Prefs.aodSizePct(c), 1f, true,
                    preview ? "Önizleme — çıkmak için çift dokunun" : null);
        }
    }
}
