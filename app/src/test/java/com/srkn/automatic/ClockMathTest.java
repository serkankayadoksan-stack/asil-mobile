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

    // ------------------------------------------------------------------ V3.1.1 placement

    private static float left(ClockMath.Layout L) { return L.x(ClockMath.CONTENT_X0); }
    private static float right(ClockMath.Layout L) { return L.x(ClockMath.CONTENT_X1); }
    private static float top(ClockMath.Layout L) { return L.y(ClockMath.CONTENT_Y0); }
    private static float bottom(ClockMath.Layout L) { return L.y(ClockMath.CONTENT_Y1); }

    @Test public void tenPercentBiggerSignatureAndDialTogether() {
        ClockMath.Placement p = new ClockMath.Placement(110, 316, 0, 0, 0);
        ClockMath.Layout L = ClockMath.layout(976, 596, 0, false, p);
        assertEquals(1.10f * 596f / 1086f, L.scale, 1e-6);
        // Content (signature + dial) width grows by 10 % as one piece.
        float v2Width = 901f * 596f / 1086f;
        assertEquals(v2Width * 1.10f, right(L) - left(L), 0.01f);
    }

    @Test public void centredRightOfTheCameraAndVertically() {
        ClockMath.Placement p = new ClockMath.Placement(110, 316, 0, 0, 0);
        ClockMath.Layout L = ClockMath.layout(976, 596, 0, false, p);
        assertEquals((316f + 976f) / 2f, (left(L) + right(L)) / 2f, 0.01f);
        assertEquals(298f, (top(L) + bottom(L)) / 2f, 0.01f);
        assertEquals(right(L) - 976f, 316f - left(L), 0.01f); // equal margins either side
        assertTrue("signature stays clear of the camera", left(L) > 316f);
        assertTrue(top(L) > 0 && bottom(L) < 596);
        // Compared with V2: moved right (V2 content spans 315.7 - 810.1).
        assertTrue(left(L) > 315.7f + 40f);
    }

    @Test public void usesTheReportedCutout() {
        ClockMath.Layout a = ClockMath.layout(976, 596, 0, false, new ClockMath.Placement(110, 296, 0, 0, 0));
        ClockMath.Layout b = ClockMath.layout(976, 596, 0, false, new ClockMath.Placement(110, 340, 0, 0, 0));
        assertEquals(22f, left(b) - left(a), 0.01f); // centre follows the free area: (340-296)/2
    }

    @Test public void fineAdjustmentMovesExactly() {
        ClockMath.Layout a = ClockMath.layout(976, 596, 0, false, new ClockMath.Placement(110, 316, 0, 0, 0));
        ClockMath.Layout b = ClockMath.layout(976, 596, 0, false, new ClockMath.Placement(110, 316, 0, -20, 10));
        assertEquals(-20f, b.tx - a.tx, 1e-3);
        assertEquals(10f, b.ty - a.ty, 1e-3);
    }

    @Test public void neverLeavesThePanelOrStretches() {
        int[] scales = {100, 110, 120, 200};
        float[] offsets = {-400, 0, 400};
        for (int s : scales) for (float dx : offsets) for (float dy : offsets) {
            ClockMath.Layout L = ClockMath.layout(976, 596, 0, false, new ClockMath.Placement(s, 316, 0, dx, dy));
            assertTrue(left(L) >= -0.01f && right(L) <= 976.01f);
            assertTrue(top(L) >= -0.01f && bottom(L) <= 596.01f);
        }
        // Too big for the free area: limited so it still fits right of the camera.
        ClockMath.Layout big = ClockMath.layout(976, 596, 0, false, new ClockMath.Placement(200, 316, 0, 0, 0));
        assertEquals(660f, right(big) - left(big), 0.01f);
    }

    @Test public void previewScalesTheSamePlacement() {
        ClockMath.Placement p = new ClockMath.Placement(110, 316, 0, 20, -10);
        ClockMath.Layout rear = ClockMath.layout(976, 596, 0, false, p);
        ClockMath.Layout half = ClockMath.layout(488, 298, 0, false, p.scaled(0.5f));
        assertEquals(rear.scale / 2f, half.scale, 1e-6);
        assertEquals(rear.tx / 2f, half.tx, 1e-3);
        assertEquals(rear.ty / 2f, half.ty, 1e-3);
    }

    @Test public void contentBoundsMatchTheDialBitmap() {
        // Measured from dial.png: everything not black lies in x 410-1311, y 135-888.
        assertEquals(410f, ClockMath.CONTENT_X0, 0f);
        assertEquals(1311f, ClockMath.CONTENT_X1, 0f);
        // The V2 placement puts the content where the approved photo shows it (x 316 - 810).
        ClockMath.Layout v2 = ClockMath.layout(976, 596, 0, false);
        assertEquals(315.7f, left(v2), 0.1f);
        assertEquals(810.1f, right(v2), 0.1f);
    }

    // ------------------------------------------------------------------ lock-screen clock (V3.2)

    @Test public void aodDialIsCentredAndSignatureBelow() {
        ClockMath.AodLayout A = ClockMath.aodLayout(1200, 2608, 62, -1);
        assertEquals(744f, A.dialSize, 0.01f);
        assertEquals(600f, A.dialLeft + A.dialSize / 2f, 0.01f);       // horizontally centred
        assertEquals(1304f, A.dialTop + A.dialSize / 2f, 0.01f);       // dial centre = screen centre
        assertEquals(744f * 0.72f, A.sigW, 0.01f);
        assertEquals(A.sigW * 142f / 764f, A.sigH, 0.01f);
        assertEquals(600f, A.sigLeft + A.sigW / 2f, 0.01f);
        assertEquals(A.dialTop + A.dialSize + 744f * 0.18f, A.sigTop, 0.01f); // signature lower, 18 % gap
        assertTrue(A.bottom() < 2608f);
    }

    @Test public void aodDialLayoutMapsTheRoundDial() {
        ClockMath.AodLayout A = ClockMath.aodLayout(1200, 2608, 62, -1);
        ClockMath.Layout L = A.dialLayout();
        assertEquals(A.dialLeft, L.x(ClockMath.DIAL_ONLY_X0), 0.01f);
        assertEquals(A.dialTop, L.y(ClockMath.DIAL_ONLY_Y0), 0.01f);
        assertEquals(A.dialLeft + A.dialSize, L.x(ClockMath.DIAL_ONLY_X0 + ClockMath.DIAL_ONLY_SIZE), 0.01f);
        // The pin (hands' centre) lands at the centre of the screen, within half a pixel.
        assertEquals(600f, L.x(ClockMath.CENTER_X), 0.6f);
        assertEquals(1304f, L.y(ClockMath.CENTER_Y), 0.6f);
    }

    @Test public void aodAlwaysOnScreen() {
        int[][] sizes = {{1200, 2608}, {400, 869}, {2608, 1200}, {500, 500}};
        for (int[] s : sizes) for (int pct = 30; pct <= 95; pct += 5) for (long m = 0; m < 40; m += 5) {
            ClockMath.AodLayout A = ClockMath.aodLayout(s[0], s[1], pct, m);
            assertTrue(A.dialLeft >= -9.01f && A.dialLeft + A.dialSize <= s[0] + 9.01f);
            assertTrue(A.dialTop >= -9.01f && A.bottom() <= s[1] + 9.01f);
        }
    }

    @Test public void aodBurnInShiftIsSmall() {
        ClockMath.AodLayout still = ClockMath.aodLayout(1200, 2608, 62, -1);
        for (long m = 0; m < 100; m++) {
            ClockMath.AodLayout a = ClockMath.aodLayout(1200, 2608, 62, m);
            assertTrue(Math.abs(a.dialLeft - still.dialLeft) <= 9.001f);
            assertTrue(Math.abs(a.dialTop - still.dialTop) <= 9.001f);
            assertEquals(a.dialLeft - still.dialLeft, a.sigLeft - still.sigLeft, 0.001f); // moves as one piece
        }
    }
}
