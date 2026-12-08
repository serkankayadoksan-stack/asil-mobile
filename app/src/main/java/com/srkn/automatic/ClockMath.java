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

    // What is actually drawn in the dial bitmap (signature + dial, everything not black), dial px.
    static final float CONTENT_X0 = 410f;
    static final float CONTENT_X1 = 1311f;
    static final float CONTENT_Y0 = 135f;
    static final float CONTENT_Y1 = 888f;
    /**
     * Left edge of the rear panel's free area when the display reports no camera cutout: where the
     * approved V2 layout starts the signature (x 316 of 976). Xiaomi 17 Pro reports a 296 px left
     * cutout on its 904 px rear panel; 296 x 976 / 904 = 320, so this matches the camera edge.
     */
    static final int DEFAULT_SAFE_LEFT = 316;
    static final int DEFAULT_SCALE_PCT = 110;

    /** How the user wants the picture placed (V3.1.1). */
    static final class Placement {
        /** Size relative to the V2 layout, percent (100 = V2). */
        final int scalePct;
        /** Free area: px from the left/right edge not covered by the camera cutout. */
        final float safeLeft;
        final float safeRight;
        /** Fine adjustment in screen px. */
        final float dx;
        final float dy;

        Placement(int scalePct, float safeLeft, float safeRight, float dx, float dy) {
            this.scalePct = scalePct;
            this.safeLeft = safeLeft;
            this.safeRight = safeRight;
            this.dx = dx;
            this.dy = dy;
        }

        /** The same placement on a surface [factor] times the panel's size (the in-app preview). */
        Placement scaled(float factor) {
            return new Placement(scalePct, safeLeft * factor, safeRight * factor, dx * factor, dy * factor);
        }
    }

    /**
     * V3.1.1 placement: signature and dial together, [p.scalePct] percent of the V2 size, the
     * drawn content centred in the area right of the camera cutout (and vertically on the panel),
     * then the user's fine adjustment, kept on the panel, plus the burn-in shift.
     */
    static Layout layout(int w, int h, long epochMinute, boolean shift, Placement p) {
        float k0 = Math.min(w / (float) DIAL_W, h / (float) DIAL_H);
        float freeW = Math.max(1f, w - p.safeLeft - p.safeRight);
        float kFit = Math.min(freeW / (CONTENT_X1 - CONTENT_X0), h / (CONTENT_Y1 - CONTENT_Y0));
        float k = Math.min(k0 * p.scalePct / 100f, kFit);
        float cx = (p.safeLeft + (w - p.safeRight)) / 2f + p.dx;
        float cy = h / 2f + p.dy;
        float tx = cx - k * (CONTENT_X0 + CONTENT_X1) / 2f;
        float ty = cy - k * (CONTENT_Y0 + CONTENT_Y1) / 2f;
        // Never push the content off the panel.
        tx = clamp(tx, -k * CONTENT_X0, w - k * CONTENT_X1);
        ty = clamp(ty, -k * CONTENT_Y0, h - k * CONTENT_Y1);
        if (shift) {
            tx += offset(epochMinute, 0);
            ty += offset(epochMinute, 3);
        }
        return new Layout(k, tx, ty);
    }

    private static float clamp(float v, float lo, float hi) {
        return lo > hi ? (lo + hi) / 2f : Math.max(lo, Math.min(hi, v));
    }

    // ------------------------------------------------------------------ lock-screen clock (V3.2)

    /** The round dial alone inside the dial bitmap (square, centred on the pin), dial px. */
    static final float DIAL_ONLY_X0 = 569f;
    static final float DIAL_ONLY_Y0 = 106f;
    static final float DIAL_ONLY_SIZE = 772f;
    /** The signature, turned horizontal (signature_h.png), px. */
    static final float SIGNATURE_W = 764f;
    static final float SIGNATURE_H = 142f;
    /** Signature width relative to the dial, and the gap under the dial, as in the approved design. */
    static final float SIGNATURE_REL_W = 0.72f;
    static final float SIGNATURE_REL_GAP = 0.18f;
    static final int DEFAULT_AOD_SIZE_PCT = 62;

    /** Where the lock-screen clock goes: dial centred on the screen, signature under it. */
    static final class AodLayout {
        final float dialLeft, dialTop, dialSize;
        final float sigLeft, sigTop, sigW, sigH;

        AodLayout(float dialLeft, float dialTop, float dialSize, float sigLeft, float sigTop, float sigW, float sigH) {
            this.dialLeft = dialLeft;
            this.dialTop = dialTop;
            this.dialSize = dialSize;
            this.sigLeft = sigLeft;
            this.sigTop = sigTop;
            this.sigW = sigW;
            this.sigH = sigH;
        }

        /** The dial bitmap's scale and offset that put its round dial in place. */
        Layout dialLayout() {
            float k = dialSize / DIAL_ONLY_SIZE;
            return new Layout(k, dialLeft - DIAL_ONLY_X0 * k, dialTop - DIAL_ONLY_Y0 * k);
        }

        float bottom() {
            return sigTop + sigH;
        }
    }

    /**
     * Lock-screen clock on a w x h screen: dial [sizePct] percent of the shorter side, its centre at
     * the centre of the screen; the signature 72 % of the dial wide, 18 % of the dial below it.
     * Everything stays on the screen. [shiftMinute] >= 0 adds the burn-in shift (+-9 px every 5 min).
     */
    static AodLayout aodLayout(int w, int h, int sizePct, long shiftMinute) {
        float dial = Math.min(w, h) * Math.max(30, Math.min(95, sizePct)) / 100f;
        // Dial + gap + signature must fit the height (landscape, big sizes): shrink if not.
        float group = 1f + SIGNATURE_REL_GAP + SIGNATURE_REL_W * SIGNATURE_H / SIGNATURE_W;
        dial = Math.min(dial, h / group);
        float sigW = dial * SIGNATURE_REL_W;
        float sigH = sigW * SIGNATURE_H / SIGNATURE_W;
        float gap = dial * SIGNATURE_REL_GAP;
        float dialTop = h / 2f - dial / 2f;
        float overflow = dialTop + dial + gap + sigH - h;
        if (overflow > 0) dialTop = Math.max(0, dialTop - overflow);
        float dx = 0, dy = 0;
        if (shiftMinute >= 0) {
            dx = offset(shiftMinute, 0) * 3;
            dy = offset(shiftMinute, 3) * 3;
        }
        float dialLeft = (w - dial) / 2f + dx;
        return new AodLayout(dialLeft, dialTop + dy, dial, (w - sigW) / 2f + dx, dialTop + dial + gap + dy, sigW, sigH);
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
