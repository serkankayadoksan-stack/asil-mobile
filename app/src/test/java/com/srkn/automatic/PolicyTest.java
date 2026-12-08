package com.srkn.automatic;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class PolicyTest {

    // ------------------------------------------------------------------ display state -> drawing

    @Test public void litPanelTicksEightTimesASecondWithSeconds() {
        Policy.RenderPlan p = Policy.RenderPlan.of(Policy.STATE_ON, true, false);
        assertEquals(125, p.tickMs);
        assertTrue(p.showSeconds);
        assertFalse(p.minutePush);
    }

    @Test public void userDimTicksOnceASecondWithoutSeconds() {
        Policy.RenderPlan p = Policy.RenderPlan.of(Policy.STATE_ON, true, true);
        assertEquals(1000, p.tickMs);
        assertFalse(p.showSeconds);
    }

    @Test public void systemDimStopsTickingAndPushesEachMinute() {
        for (int s : new int[] {Policy.STATE_DOZE, Policy.STATE_DOZE_SUSPEND, Policy.STATE_ON_SUSPEND}) {
            Policy.RenderPlan p = Policy.RenderPlan.of(s, true, false);
            assertEquals(0, p.tickMs);
            assertFalse("a frozen seconds hand would look stopped", p.showSeconds);
            assertTrue(p.minutePush);
        }
    }

    @Test public void offOrHiddenDrawsNothing() {
        Policy.RenderPlan off = Policy.RenderPlan.of(Policy.STATE_OFF, true, false);
        assertEquals(0, off.tickMs);
        assertFalse(off.minutePush);
        Policy.RenderPlan hidden = Policy.RenderPlan.of(Policy.STATE_ON, false, false);
        assertEquals(0, hidden.tickMs);
        assertFalse(hidden.minutePush);
        assertEquals(0, Policy.RenderPlan.of(Policy.STATE_UNKNOWN, true, false).tickMs);
    }

    @Test public void stateTransitionSequence() {
        // ON -> DOZE -> DOZE_SUSPEND -> OFF -> ON, as Xiaomi dims and wakes the rear.
        int[] seq = {Policy.STATE_ON, Policy.STATE_DOZE, Policy.STATE_DOZE_SUSPEND, Policy.STATE_OFF, Policy.STATE_ON};
        long[] tick = {125, 0, 0, 0, 125};
        boolean[] push = {false, true, true, false, false};
        for (int i = 0; i < seq.length; i++) {
            Policy.RenderPlan p = Policy.RenderPlan.of(seq[i], true, false);
            assertEquals("step " + i, tick[i], p.tickMs);
            assertEquals("step " + i, push[i], p.minutePush);
        }
    }

    // ------------------------------------------------------------------ retry / backoff

    @Test public void backoffGrowsAndIsCapped() {
        Policy.Retry r = new Policy.Retry();
        assertEquals(0, r.currentDelay());
        long[] expected = {2_000, 5_000, 10_000, 20_000, 40_000, 80_000, 160_000, 300_000, 300_000};
        for (long e : expected) assertEquals(e, r.onFailure());
        assertFalse(r.gaveUp());
        assertEquals(-1, r.onFailure()); // 10th failure: gives up
        assertTrue(r.gaveUp());
        assertEquals(-1, r.currentDelay());
    }

    @Test public void successAndChangesResetTheBackoff() {
        Policy.Retry r = new Policy.Retry();
        r.onFailure();
        r.onFailure();
        r.onSuccess();
        assertEquals(0, r.failures());
        assertEquals(2_000, r.onFailure());
        for (int i = 0; i < 20; i++) r.onFailure();
        assertTrue(r.gaveUp());
        r.reset(); // the rear woke, the phone was unlocked, Shizuku came back, or "Yeniden dene"
        assertFalse(r.gaveUp());
        assertEquals(2_000, r.onFailure());
    }

    @Test public void neverRetriesFasterThanTwoSeconds() {
        Policy.Retry r = new Policy.Retry();
        long total = 0;
        int tries = 0;
        long d;
        while ((d = r.onFailure()) >= 0) {
            assertTrue(d >= 2_000);
            total += d;
            tries++;
        }
        assertEquals(Policy.Retry.GIVE_UP_AFTER - 1, tries);
        assertTrue("no open-close loop: at most 9 tries over ~15 minutes", total >= 600_000);
    }

    // ------------------------------------------------------------------ health decisions

    private static Policy.Snapshot running() {
        Policy.Snapshot s = new Policy.Snapshot();
        s.wanted = true;
        s.shizukuReady = true;
        s.rearFound = true;
        s.rearState = Policy.STATE_ON;
        s.hostOnRear = true;
        s.hostVisible = true;
        s.frameAgeMs = 100;
        s.expectedFrameMs = 125;
        return s;
    }

    @Test public void healthyClockNeedsNothing() {
        assertEquals(Policy.Action.NONE, Policy.decide(running()));
    }

    @Test public void userStopWins() {
        Policy.Snapshot s = running();
        s.wanted = false;
        assertEquals(Policy.Action.STOP, Policy.decide(s));
    }

    @Test public void missingClockIsLaunchedOnlyWhenPossible() {
        Policy.Snapshot s = running();
        s.hostOnRear = false;
        s.hostVisible = false;
        assertEquals(Policy.Action.LAUNCH, Policy.decide(s));
        s.rearState = Policy.STATE_DOZE;
        assertEquals(Policy.Action.LAUNCH, Policy.decide(s));
        s.rearState = Policy.STATE_OFF;
        assertEquals("never pushed into a sleeping panel", Policy.Action.WAIT_REAR, Policy.decide(s));
        s.rearState = Policy.STATE_ON;
        s.shizukuReady = false;
        assertEquals(Policy.Action.WAIT_SHIZUKU, Policy.decide(s));
        s.rearFound = false;
        assertEquals(Policy.Action.WAIT_DISPLAY, Policy.decide(s));
    }

    @Test public void shizukuLossDoesNotStopARunningClock() {
        Policy.Snapshot s = running();
        s.shizukuReady = false;
        assertEquals(Policy.Action.NONE, Policy.decide(s));
        s.hostVisible = false; // covered, but nothing can be done without Shizuku
        assertEquals(Policy.Action.NONE, Policy.decide(s));
    }

    @Test public void coveredClockIsChecked() {
        Policy.Snapshot s = running();
        s.hostVisible = false;
        assertEquals(Policy.Action.CHECK_COVER, Policy.decide(s));
    }

    @Test public void dimmedOrOffPanelIsNotAFreeze() {
        Policy.Snapshot s = running();
        s.frameAgeMs = 600_000; // no frames for 10 minutes...
        for (int st : new int[] {Policy.STATE_DOZE, Policy.STATE_DOZE_SUSPEND, Policy.STATE_OFF}) {
            s.rearState = st; // ...is expected while dimmed or off
            assertEquals(Policy.Action.NONE, Policy.decide(s));
        }
    }

    @Test public void frozenDrawingIsRedrawnThenRecreated() {
        Policy.Snapshot s = running();
        s.frameAgeMs = 3_999;
        assertEquals(Policy.Action.NONE, Policy.decide(s));
        s.frameAgeMs = 4_001;
        assertEquals(Policy.Action.REDRAW, Policy.decide(s));
        s.redrawRequested = true;
        assertEquals(Policy.Action.RECREATE, Policy.decide(s));
        s.frameAgeMs = -1; // never drew at all
        assertEquals(Policy.Action.RECREATE, Policy.decide(s));
    }

    @Test public void userDimAllowsSlowerFrames() {
        Policy.Snapshot s = running();
        s.expectedFrameMs = 1_000;
        s.frameAgeMs = 3_500;
        assertEquals(Policy.Action.NONE, Policy.decide(s));
        assertEquals(4_000, Policy.staleAfterMs(1_000));
        assertEquals(4_000, Policy.staleAfterMs(125));
        assertEquals(8_000, Policy.staleAfterMs(2_000));
    }

    @Test public void coverRules() {
        String own = "com.srkn.automatic";
        assertEquals(Policy.Cover.NOTHING, Policy.cover(null, own));
        assertEquals(Policy.Cover.NOTHING, Policy.cover(own, own));
        assertEquals(Policy.Cover.BRING_BACK, Policy.cover("com.xiaomi.subscreencenter", own));
        assertEquals(Policy.Cover.BRING_BACK, Policy.cover("com.xiaomi.mirror", own));
        // Xiaomi Camera, or an app moved there with MRSS: never fought over.
        assertEquals(Policy.Cover.YIELD, Policy.cover("com.android.camera", own));
        assertEquals(Policy.Cover.YIELD, Policy.cover("com.google.android.youtube", own));
    }

    // ------------------------------------------------------------------ light

    @Test public void keepLitOnlyWhileInUse() {
        assertTrue(Policy.keepLit(true, true, true));
        assertFalse(Policy.keepLit(true, false, true));
        assertFalse(Policy.keepLit(true, true, false));
        assertFalse(Policy.keepLit(false, true, true));
    }

    @Test public void autoDim() {
        assertFalse(Policy.autoDimDue(0, 0, 1_000_000));
        assertFalse(Policy.autoDimDue(10, 1_000, 10_999));
        assertTrue(Policy.autoDimDue(10, 1_000, 11_000));
    }

    @Test public void stateHelpers() {
        assertTrue(Policy.isLit(Policy.STATE_ON));
        assertFalse(Policy.isLit(Policy.STATE_DOZE));
        assertTrue(Policy.isDimmed(Policy.STATE_DOZE_SUSPEND));
        assertFalse(Policy.isDimmed(Policy.STATE_OFF));
        assertEquals("DOZE_SUSPEND", Policy.stateName(4));
    }

    // ------------------------------------------------------------------ lock-screen clock (V3.2)

    @Test public void aodShowsOnlyWhenAllowed() {
        assertEquals(null, Policy.aodBlocked(true, false, 80, false, 15, true));
        assertTrue(Policy.aodBlocked(false, false, 80, false, 15, true).contains("kapalı"));
        assertTrue(Policy.aodBlocked(true, true, 80, false, 15, true).contains("kullanıcı"));
        assertTrue(Policy.aodBlocked(true, false, 14, false, 15, true).contains("pil"));
        assertEquals("charging overrides the battery limit", null, Policy.aodBlocked(true, false, 5, true, 15, true));
        assertTrue(Policy.aodBlocked(true, false, 80, false, 15, false).contains("Shizuku"));
        assertEquals("unknown battery is not a block", null, Policy.aodBlocked(true, false, -1, false, 15, true));
    }

    @Test public void powerButtonDuringAodKeepsItOff() {
        assertTrue(Policy.userTurnedOff(10_000, 9_000, 2_000));
        assertFalse(Policy.userTurnedOff(10_000, 5_000, 2_000)); // lock screen timed out long after it closed
        assertFalse(Policy.userTurnedOff(10_000, 0, 2_000));     // never shown
    }

    @Test public void ourScreenOnIsTold() {
        assertTrue(Policy.screenOnIsOurs(10_000, 8_000, 4_000));
        assertFalse(Policy.screenOnIsOurs(20_000, 8_000, 4_000));
        assertFalse(Policy.screenOnIsOurs(20_000, 0, 4_000));
    }

    @Test public void aodBrightnessIsDim() {
        assertEquals(0.275f, Policy.aodWindowBrightness(55), 1e-6);
        assertEquals(0.5f, Policy.aodWindowBrightness(100), 1e-6);
        assertEquals(0.02f, Policy.aodWindowBrightness(0), 1e-6);
    }
}
