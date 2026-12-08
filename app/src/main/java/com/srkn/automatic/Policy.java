package com.srkn.automatic;

/**
 * The keeper's and the clock's decisions, free of Android so they are unit tested. Display
 * states use the same numbers as android.view.Display.STATE_*.
 */
final class Policy {
    private Policy() {}

    static final int STATE_UNKNOWN = 0;
    static final int STATE_OFF = 1;
    static final int STATE_ON = 2;
    static final int STATE_DOZE = 3;
    static final int STATE_DOZE_SUSPEND = 4;
    static final int STATE_VR = 5;
    static final int STATE_ON_SUSPEND = 6;

    static String stateName(int s) {
        switch (s) {
            case STATE_OFF: return "OFF";
            case STATE_ON: return "ON";
            case STATE_DOZE: return "DOZE";
            case STATE_DOZE_SUSPEND: return "DOZE_SUSPEND";
            case STATE_VR: return "VR";
            case STATE_ON_SUSPEND: return "ON_SUSPEND";
            default: return "UNKNOWN(" + s + ")";
        }
    }

    /** Lit and taking new frames freely. */
    static boolean isLit(int state) {
        return state == STATE_ON || state == STATE_VR;
    }

    /** Dimmed by the system (Xiaomi's rear "doze"): frames only get through with a draw wake lock. */
    static boolean isDimmed(int state) {
        return state == STATE_DOZE || state == STATE_DOZE_SUSPEND || state == STATE_ON_SUSPEND;
    }

    // ------------------------------------------------------------------ rendering

    /** How the clock draws for a display state. */
    static final class RenderPlan {
        /** Redraw period in ms, 0 for none. */
        final long tickMs;
        final boolean showSeconds;
        /** Push one frame per minute through a draw wake lock (dimmed panel). */
        final boolean minutePush;

        RenderPlan(long tickMs, boolean showSeconds, boolean minutePush) {
            this.tickMs = tickMs;
            this.showSeconds = showSeconds;
            this.minutePush = minutePush;
        }

        static RenderPlan of(int displayState, boolean visible, boolean userDim) {
            if (!visible) return new RenderPlan(0, false, false);
            if (isLit(displayState)) {
                return userDim ? new RenderPlan(ClockMath.DIM_TICK_MS, false, false)
                        : new RenderPlan(ClockMath.TICK_MS, true, false);
            }
            if (isDimmed(displayState)) {
                // A frozen seconds hand would read as a stopped watch: hidden while dimmed,
                // hour and minute hands kept exact by a frame each minute.
                return new RenderPlan(0, false, true);
            }
            return new RenderPlan(0, false, false); // OFF / unknown: nothing to see.
        }
    }

    // ------------------------------------------------------------------ retries

    /**
     * Bounded retry with backoff for putting the clock on the rear display. Gives up after
     * [GIVE_UP_AFTER] failures in a row until something changes (display wakes, unlock, Shizuku
     * returns, the user taps Start), so it can never loop opening and closing forever.
     */
    static final class Retry {
        static final long[] DELAYS_MS = {2_000, 5_000, 10_000, 20_000, 40_000, 80_000, 160_000, 300_000};
        static final int GIVE_UP_AFTER = 10;

        private int failures;

        int failures() {
            return failures;
        }

        boolean gaveUp() {
            return failures >= GIVE_UP_AFTER;
        }

        /** A placement failed: the delay before the next try, or -1 once it has given up. */
        long onFailure() {
            failures++;
            if (failures >= GIVE_UP_AFTER) return -1;
            return DELAYS_MS[Math.min(failures - 1, DELAYS_MS.length - 1)];
        }

        /** The delay a try must wait now (0 when no failure is pending). */
        long currentDelay() {
            if (failures == 0) return 0;
            if (gaveUp()) return -1;
            return DELAYS_MS[Math.min(failures - 1, DELAYS_MS.length - 1)];
        }

        void onSuccess() {
            failures = 0;
        }

        /** Something changed that may make the next try work: start counting again. */
        void reset() {
            failures = 0;
        }
    }

    // ------------------------------------------------------------------ health

    enum Action {
        /** Nothing to do. */
        NONE,
        /** Stopped by the user: tear down. */
        STOP,
        /** Shizuku isn't running/allowed and the clock is not up: wait for its binder. */
        WAIT_SHIZUKU,
        /** No rear display found: wait for one to be added. */
        WAIT_DISPLAY,
        /** The rear is off: the clock goes up (or is checked) when it lights. */
        WAIT_REAR,
        /** The clock is not on the rear display: put it there. */
        LAUNCH,
        /** On the rear and lit but not visible: something covers it; look at what. */
        CHECK_COVER,
        /** Visible and lit but no frame for too long: ask it to draw. */
        REDRAW,
        /** Still no frame after a redraw request: close and put it up again. */
        RECREATE
    }

    static final class Snapshot {
        boolean wanted;
        boolean shizukuReady;
        boolean rearFound;
        int rearState = STATE_UNKNOWN;
        boolean hostOnRear;
        boolean hostVisible;
        /** ms since the last frame reached the screen on the rear display, -1 if never. */
        long frameAgeMs = -1;
        /** The redraw period the clock is running at (125 or 1000 ms). */
        long expectedFrameMs = ClockMath.TICK_MS;
        boolean redrawRequested;
    }

    /** A frame is overdue after this long (at least 4 s, or 4 periods). */
    static long staleAfterMs(long expectedFrameMs) {
        return Math.max(4_000L, expectedFrameMs * 4);
    }

    static Action decide(Snapshot s) {
        if (!s.wanted) return Action.STOP;
        if (!s.rearFound) return s.hostOnRear ? Action.NONE : Action.WAIT_DISPLAY;
        if (!s.hostOnRear) {
            if (!s.shizukuReady) return Action.WAIT_SHIZUKU;
            if (s.rearState == STATE_OFF) return Action.WAIT_REAR;
            return Action.LAUNCH;
        }
        // On the rear. Shizuku is only needed to place it, not to keep it drawing.
        if (!isLit(s.rearState)) return Action.NONE;
        if (!s.hostVisible) return s.shizukuReady ? Action.CHECK_COVER : Action.NONE;
        if (s.frameAgeMs < 0 || s.frameAgeMs > staleAfterMs(s.expectedFrameMs)) {
            return s.redrawRequested ? Action.RECREATE : Action.REDRAW;
        }
        return Action.NONE;
    }

    /** What to do about whatever covers the clock on the rear display. */
    enum Cover { NOTHING, BRING_BACK, YIELD }

    /**
     * [front]: the package in front on the rear display. Xiaomi's own rear screen took it back:
     * bring the clock back. Another app (Xiaomi Camera, an app the user moved there with MRSS or
     * Quick Switch): leave it alone; the clock is underneath and shows again when it leaves.
     */
    static Cover cover(String front, String ownPackage) {
        if (front == null || front.equals(ownPackage)) return Cover.NOTHING;
        if (front.equals(TaskList.XIAOMI_REAR_PACKAGE) || front.equals("com.xiaomi.mirror")) return Cover.BRING_BACK;
        return Cover.YIELD;
    }

    // ------------------------------------------------------------------ light

    /**
     * "Keep lit while unlocked": the clock's window keeps the rear lit while the phone is
     * unlocked with the main screen on. Locked or main screen off: Xiaomi dims it as usual.
     */
    static boolean keepLit(boolean option, boolean unlocked, boolean mainOn) {
        return option && unlocked && mainOn;
    }

    /** The user's auto-dim: dim after [seconds] without a touch (0 = off). */
    static boolean autoDimDue(int seconds, long lastTouchElapsed, long nowElapsed) {
        return seconds > 0 && nowElapsed - lastTouchElapsed >= seconds * 1000L;
    }

    // ------------------------------------------------------------------ lock-screen clock (V3.2)

    /** Why the lock-screen clock does not come up, or null when it should. */
    static String aodBlocked(boolean enabled, boolean suppressed, int batteryPct, boolean charging, int minBattery,
                             boolean shizukuReady) {
        if (!enabled) return "kapalı";
        if (suppressed) return "kullanıcı ekranı kapattı (kilit açılana / ekran elle açılana kadar)";
        if (!charging && batteryPct >= 0 && batteryPct < minBattery) return "pil %" + batteryPct + " (sınır %" + minBattery + ")";
        if (!shizukuReady) return "Shizuku hazır değil";
        return null;
    }

    /**
     * The screen went off while the lock-screen clock was on it (within [windowMs]): the user
     * pressed power, or it went off on purpose (pocket). Don't bring it back until they unlock or
     * wake the screen themselves, or the screen could never be turned off.
     */
    static boolean userTurnedOff(long nowElapsed, long aodLastVisibleElapsed, long windowMs) {
        return aodLastVisibleElapsed > 0 && nowElapsed - aodLastVisibleElapsed <= windowMs;
    }

    /** A screen-on soon after we started the clock is ours; later ones are the user's. */
    static boolean screenOnIsOurs(long nowElapsed, long aodLaunchElapsed, long windowMs) {
        return aodLaunchElapsed > 0 && nowElapsed - aodLaunchElapsed <= windowMs;
    }

    /** Window brightness for the lock-screen clock: [pct] of a dim ceiling (0.5), never below 0.02. */
    static float aodWindowBrightness(int pct) {
        return Math.max(0.02f, Math.min(1f, pct / 100f) * 0.5f);
    }
}
