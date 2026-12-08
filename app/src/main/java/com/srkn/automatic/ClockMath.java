package com.srkn.automatic;

import java.util.Calendar;
import java.util.TimeZone;

/**
 * The clock's arithmetic, free of Android so it is unit tested. Geometry is in the V2 dial's
 * own pixel space (1448 x 1086), exactly as the approved V2 SVG drew it.
 */
final class ClockMath {
    private ClockMath() {}

    static final int DIAL_W = 1448;
    static final int DIAL_H = 1086;
    static final float CENTER_X = 955f;
    static final float CENTER_Y = 492f;
    static final float DATE_X = 955f;
    static final float DATE_Y = 667f;

    /** Normal redraw: the seconds hand steps 8 times a second, like a 28,800 vph movement. */
    static final long TICK_MS = 125L;
    /** The user's dim mode (double tap): seconds hidden, minute-accurate hands. */
    static final long DIM_TICK_MS = 1000L;

    /**
     * Hand angles in degrees, clockwise from 12: {hour, minute, second}. Hour and minute sweep
     * continuously; the seconds hand moves in 1/8 s steps. Works for 0-23 h (12/24 h the same).
     */
    static double[] angles(int h, int m, int s, int ms) {
        double seconds = s + ms / 1000.0;
        double minutes = m + seconds / 60.0;
        return new double[] {
                ((h % 12) + minutes / 60.0) * 30.0,
                minutes * 6.0,
                Math.floor(seconds * 8.0) / 8.0 * 6.0
        };
    }

    /** Angles for an instant in a time zone, read the way the clock reads them on every frame. */
    static double[] anglesAt(long epochMs, TimeZone zone) {
        Calendar c = Calendar.getInstance(zone);
        c.setTimeInMillis(epochMs);
        return angles(c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE), c.get(Calendar.SECOND), c.get(Calendar.MILLISECOND));
    }

    /** Day of month shown in the date window, two digits ("07"). */
    static String dayText(long epochMs, TimeZone zone) {
        Calendar c = Calendar.getInstance(zone);
        c.setTimeInMillis(epochMs);
        int d = c.get(Calendar.DAY_OF_MONTH);
        return d < 10 ? "0" + d : Integer.toString(d);
    }

    /**
     * The small burn-in shift: every 5 minutes the whole picture moves within -3..+3 screen
     * pixels (x uses phase 0, y phase 3). Unchanged from V3.
     */
    static int offset(long minute, int phase) {
        return (int) Math.floorMod(minute / 5 + phase, 7L) - 3;
    }

    /** Where the dial goes on a w x h surface: uniform scale (no stretch), centred, plus the shift. */
    static final class Layout {
        final float scale;
        final float tx;
        final float ty;

        Layout(float scale, float tx, float ty) {
            this.scale = scale;
            this.tx = tx;
            this.ty = ty;
        }

        /** Screen x of a dial x. */
        float x(float dialX) {
            return tx + dialX * scale;
        }

        float y(float dialY) {
            return ty + dialY * scale;
        }
    }

    /**
     * The V2 placement: contain-fit (preserveAspectRatio xMidYMid meet). On the 976 x 596 rear
     * panel that is scale 596/1086, 90.67 px left margin, centre at (614.8, 270.0), which matches
     * the approved photo of the rear screen pixel for pixel.
     */
    static Layout layout(int w, int h, long epochMinute, boolean shift) {
        float k = Math.min(w / (float) DIAL_W, h / (float) DIAL_H);
        float tx = (w - DIAL_W * k) / 2f;
        float ty = (h - DIAL_H * k) / 2f;
        if (shift) {
            tx += offset(epochMinute, 0);
            ty += offset(epochMinute, 3);
        }
        return new Layout(k, tx, ty);
    }

    /** Milliseconds until the next multiple of [period] in wall-clock time (never 0). */
    static long delayToNextTick(long nowMs, long period) {
        long rem = Math.floorMod(nowMs, period);
        return period - rem;
    }

    /** The next whole minute, in epoch ms (strictly after [nowMs]). */
    static long nextMinute(long nowMs) {
        return (Math.floorDiv(nowMs, 60_000L) + 1) * 60_000L;
    }
}
