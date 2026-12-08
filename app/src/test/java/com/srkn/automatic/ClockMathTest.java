package com.srkn.automatic;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertTrue;

import java.util.Calendar;
import java.util.TimeZone;

import org.junit.Test;

public class ClockMathTest {
    private static final double EPS = 1e-9;
    private static final TimeZone ISTANBUL = TimeZone.getTimeZone("Europe/Istanbul");
    private static final TimeZone UTC = TimeZone.getTimeZone("UTC");

    private static long at(TimeZone z, int y, int mo, int d, int h, int mi, int s, int ms) {
        Calendar c = Calendar.getInstance(z);
        c.clear();
        c.set(y, mo - 1, d, h, mi, s);
        c.set(Calendar.MILLISECOND, ms);
        return c.getTimeInMillis();
    }

    // V3's four original checks, kept.
    @Test public void midnight() {
        assertArrayEquals(new double[] {0, 0, 0}, ClockMath.angles(0, 0, 0, 0), EPS);
    }

    @Test public void quarterPastThree() {
        double[] a = ClockMath.angles(3, 15, 0, 0);
        assertEquals(97.5, a[0], EPS);
        assertEquals(90.0, a[1], EPS);
        assertEquals(0.0, a[2], EPS);
    }

    @Test public void secondsStepEightTimesPerSecond() {
        // 10.124 s is still the 10.000 s step; 10.125 s is the next one (0.75 degree per step).
        assertEquals(60.0, ClockMath.angles(0, 0, 10, 124)[2], EPS);
        assertEquals(60.75, ClockMath.angles(0, 0, 10, 125)[2], EPS);
        assertEquals(60.75, ClockMath.angles(0, 0, 10, 249)[2], EPS);
        assertEquals(354.0 + 0.75 * 7, ClockMath.angles(0, 0, 59, 999)[2], EPS);
    }

    @Test public void shiftStaysWithinThreePixels() {
        for (long m = 0; m < 10_000; m++) {
            int x = ClockMath.offset(m, 0), y = ClockMath.offset(m, 3);
            assertTrue(x >= -3 && x <= 3);
            assertTrue(y >= -3 && y <= 3);
        }
        // Moves only every 5 minutes.
        assertEquals(ClockMath.offset(10, 0), ClockMath.offset(14, 0));
        assertNotEquals(ClockMath.offset(14, 0), ClockMath.offset(15, 0));
    }

    // New checks.
    @Test public void twelveAndTwentyFourHourGiveTheSameHands() {
        for (int h = 0; h < 12; h++) {
            assertArrayEquals(ClockMath.angles(h, 37, 21, 500), ClockMath.angles(h + 12, 37, 21, 500), EPS);
        }
        assertEquals(0.0, ClockMath.angles(12, 0, 0, 0)[0], EPS);
        assertEquals(359.5, ClockMath.angles(23, 59, 0, 0)[0], EPS);
    }

    @Test public void handsSweepContinuously() {
        // Minute hand moves with the seconds, hour hand with the minutes.
        assertEquals(6.0 * 30.5, ClockMath.angles(0, 30, 30, 0)[1], EPS);
        assertEquals(30.0 * (9 + 30.5 / 60.0), ClockMath.angles(9, 30, 30, 0)[0], EPS);
    }

    @Test public void dateChangesExactlyAtMidnight() {
        long before = at(ISTANBUL, 2026, 12, 7, 23, 59, 59, 999);
        long after = before + 1;
        assertEquals("07", ClockMath.dayText(before, ISTANBUL));
        assertEquals("08", ClockMath.dayText(after, ISTANBUL));
        assertArrayEquals(new double[] {0, 0, 0}, ClockMath.anglesAt(after, ISTANBUL), EPS);
        // Month end, single digits padded.
        assertEquals("31", ClockMath.dayText(at(ISTANBUL, 2026, 12, 31, 12, 0, 0, 0), ISTANBUL));
        assertEquals("01", ClockMath.dayText(at(ISTANBUL, 2027, 1, 1, 0, 0, 0, 0), ISTANBUL));
    }

    @Test public void timeZoneChangeMovesHourAndDate() {
        // Same instant: 01:30 in Istanbul (UTC+3) is 22:30 the day before in UTC.
        long t = at(ISTANBUL, 2026, 12, 8, 1, 30, 0, 0);
        assertEquals(45.0, ClockMath.anglesAt(t, ISTANBUL)[0], EPS);
        assertEquals(30.0 * (10 + 0.5), ClockMath.anglesAt(t, UTC)[0], EPS);
        assertEquals("08", ClockMath.dayText(t, ISTANBUL));
        assertEquals("07", ClockMath.dayText(t, UTC));
        // The minute hand doesn't care about whole-hour zones.
        assertEquals(ClockMath.anglesAt(t, ISTANBUL)[1], ClockMath.anglesAt(t, UTC)[1], EPS);
    }

    @Test public void halfHourZone() {
        long t = at(UTC, 2026, 12, 8, 10, 0, 0, 0);
        TimeZone india = TimeZone.getTimeZone("Asia/Kolkata"); // UTC+5:30 -> 15:30
        assertEquals(180.0, ClockMath.anglesAt(t, india)[1], EPS);
        assertEquals(30.0 * 3.5, ClockMath.anglesAt(t, india)[0], EPS);
    }

    @Test public void rearPanelLayoutMatchesApprovedV2Screen() {
        // 976 x 596: contain-fit, the placement measured against the photo of the rear screen.
        ClockMath.Layout L = ClockMath.layout(976, 596, 0, false);
        assertEquals(596f / 1086f, L.scale, 1e-6);
        assertEquals(90.67f, L.tx, 0.01f);
        assertEquals(0f, L.ty, 0.001f);
        assertEquals(614.77f, L.x(ClockMath.CENTER_X), 0.01f);
        assertEquals(270.01f, L.y(ClockMath.CENTER_Y), 0.01f);
        // Whole dial inside the panel: no crop, no stretch.
        assertTrue(L.x(0) >= 0 && L.x(ClockMath.DIAL_W) <= 976.001f);
        assertTrue(L.y(0) >= -0.001f && L.y(ClockMath.DIAL_H) <= 596.001f);
    }

    @Test public void layoutNeverStretches() {
        int[][] sizes = {{976, 596}, {596, 976}, {1080, 2400}, {300, 200}, {1448, 1086}};
        for (int[] s : sizes) {
            ClockMath.Layout L = ClockMath.layout(s[0], s[1], 0, false);
            float w = ClockMath.DIAL_W * L.scale, h = ClockMath.DIAL_H * L.scale;
            assertTrue(w <= s[0] + 0.01f && h <= s[1] + 0.01f);
            assertTrue(Math.abs(w - s[0]) < 0.01f || Math.abs(h - s[1]) < 0.01f);
        }
    }

    @Test public void shiftIsAppliedInScreenPixels() {
        long minute = 17; // offset(17,0) = (3+0)%7-3 = 0; offset(17,3) = (3+3)%7-3 = 3
        ClockMath.Layout a = ClockMath.layout(976, 596, minute, false);
        ClockMath.Layout b = ClockMath.layout(976, 596, minute, true);
        assertEquals(ClockMath.offset(minute, 0), b.tx - a.tx, 1e-4);
        assertEquals(ClockMath.offset(minute, 3), b.ty - a.ty, 1e-4);
    }

    @Test public void ticksAlignToTheWallClock() {
        assertEquals(125, ClockMath.delayToNextTick(1_000_000, 125));
        assertEquals(1, ClockMath.delayToNextTick(1_000_124, 125));
        assertEquals(1000, ClockMath.delayToNextTick(5_000, 1000));
        assertEquals(60_000, ClockMath.nextMinute(59_999));
        assertEquals(120_000, ClockMath.nextMinute(60_000));
    }
}
