package com.srkn.automatic;

import android.content.Context;
import android.content.SharedPreferences;

/** The user's settings and the little state that must survive a restart. */
final class Prefs {
    private Prefs() {}

    private static final String NAME = "srkn";
    /** Marker for "Xiaomi's timeout had no value", so it is deleted (not set) when put back. */
    static final String UNSET = "__unset__";

    static final String WANTED = "wanted";
    static final String XIAOMI_GUARD = "xiaomi_guard";
    static final String KEEP_LIT_UNLOCKED = "keep_lit_unlocked";
    static final String LIT_TIME_MS = "lit_time_ms";
    static final String SAVED_XIAOMI_TIMEOUT = "saved_xiaomi_timeout";
    static final String AUTO_DIM_SEC = "auto_dim_sec";
    static final String DIM_BRIGHTNESS = "dim_brightness";
    static final String START_ON_BOOT = "start_on_boot";
    static final String DISPLAY_OVERRIDE = "display_override";
    static final String REMEMBERED_REAR = "remembered_rear";
    static final String CLOCK_SCALE_PCT = "clock_scale_pct";
    static final String CLOCK_DX = "clock_dx";
    static final String CLOCK_DY = "clock_dy";

    static SharedPreferences sp(Context c) {
        return c.getApplicationContext().getSharedPreferences(NAME, Context.MODE_PRIVATE);
    }

    static boolean wanted(Context c) { return sp(c).getBoolean(WANTED, false); }
    static void setWanted(Context c, boolean v) { sp(c).edit().putBoolean(WANTED, v).apply(); }

    /** Restart Xiaomi's rear app once when its launcher sits under the clock (see TaskList). On by default. */
    static boolean xiaomiGuard(Context c) { return sp(c).getBoolean(XIAOMI_GUARD, true); }

    static boolean keepLitUnlocked(Context c) { return sp(c).getBoolean(KEEP_LIT_UNLOCKED, false); }

    /** Xiaomi's rear "stays lit for" in ms; 0 = leave Xiaomi's own value. */
    static int litTimeMs(Context c) { return sp(c).getInt(LIT_TIME_MS, 0); }

    /** Xiaomi's own timeout before this app changed it (UNSET if it had none), or null if nothing is owed. */
    static String savedXiaomiTimeout(Context c) { return sp(c).getString(SAVED_XIAOMI_TIMEOUT, null); }
    static void setSavedXiaomiTimeout(Context c, String v) {
        SharedPreferences.Editor e = sp(c).edit();
        if (v == null) e.remove(SAVED_XIAOMI_TIMEOUT); else e.putString(SAVED_XIAOMI_TIMEOUT, v);
        e.commit();
    }

    /** Dim by itself after this many seconds without a touch; 0 = off. */
    static int autoDimSec(Context c) { return sp(c).getInt(AUTO_DIM_SEC, 0); }

    /** In the user's dim mode, also ask for a low panel brightness on the rear window (experimental). */
    static boolean dimBrightness(Context c) { return sp(c).getBoolean(DIM_BRIGHTNESS, false); }

    static boolean startOnBoot(Context c) { return sp(c).getBoolean(START_ON_BOOT, true); }

    /** Manually chosen rear display id, or -1 for automatic. */
    static int displayOverride(Context c) { return sp(c).getInt(DISPLAY_OVERRIDE, -1); }

    /** Clock size, percent of the V2 size (default 110). */
    static int clockScalePct(Context c) { return sp(c).getInt(CLOCK_SCALE_PCT, ClockMath.DEFAULT_SCALE_PCT); }
    /** Fine position in rear-panel px. */
    static int clockDx(Context c) { return sp(c).getInt(CLOCK_DX, 0); }
    static int clockDy(Context c) { return sp(c).getInt(CLOCK_DY, 0); }

    static int rememberedRear(Context c) { return sp(c).getInt(REMEMBERED_REAR, -1); }
    static void setRememberedRear(Context c, int id) { sp(c).edit().putInt(REMEMBERED_REAR, id).apply(); }
}
