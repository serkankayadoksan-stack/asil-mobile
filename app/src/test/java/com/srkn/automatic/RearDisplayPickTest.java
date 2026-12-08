package com.srkn.automatic;

import static org.junit.Assert.assertEquals;

import java.util.Arrays;
import java.util.List;

import org.junit.Test;

public class RearDisplayPickTest {
    private static RearDisplayPick.Candidate c(int id, int w, int h, boolean priv) {
        return new RearDisplayPick.Candidate(id, w, h, priv);
    }

    private static final RearDisplayPick.Candidate MAIN = c(0, 1440, 3200, false);

    @Test public void findsTheRearScreenAtIdOne() {
        assertEquals(1, RearDisplayPick.choose(Arrays.asList(MAIN, c(1, 976, 596, false)), -1, -1));
    }

    @Test public void findsItWhateverItsIdAndRotation() {
        assertEquals(4, RearDisplayPick.choose(Arrays.asList(MAIN, c(4, 596, 976, false)), -1, -1));
    }

    @Test public void castOrSimulatedDisplaysListedFirstAreSkipped() {
        List<RearDisplayPick.Candidate> l = Arrays.asList(MAIN, c(2, 1920, 1080, false), c(3, 1280, 720, false), c(5, 976, 596, false));
        assertEquals(5, RearDisplayPick.choose(l, -1, -1));
    }

    @Test public void privateDisplaysAreNeverChosen() {
        List<RearDisplayPick.Candidate> l = Arrays.asList(MAIN, c(7, 976, 596, true), c(8, 976, 596, false));
        assertEquals(8, RearDisplayPick.choose(l, -1, -1));
        assertEquals(-1, RearDisplayPick.choose(Arrays.asList(MAIN, c(7, 976, 596, true)), -1, -1));
    }

    @Test public void neverTheMainDisplay() {
        assertEquals(-1, RearDisplayPick.choose(Arrays.asList(c(0, 976, 596, false)), 0, 0));
        assertEquals(-1, RearDisplayPick.choose(Arrays.asList(MAIN), -1, -1));
    }

    @Test public void rememberedWinsAmongEquals() {
        List<RearDisplayPick.Candidate> l = Arrays.asList(MAIN, c(1, 976, 596, false), c(6, 976, 596, false));
        assertEquals(6, RearDisplayPick.choose(l, 6, -1));
        assertEquals(1, RearDisplayPick.choose(l, -1, -1));
    }

    @Test public void rememberedUsedWhenSizeReportsOddly() {
        // E.g. the rear reporting a different size while an app changed its density.
        List<RearDisplayPick.Candidate> l = Arrays.asList(MAIN, c(1, 900, 550, false));
        assertEquals(1, RearDisplayPick.choose(l, 1, -1));
        assertEquals(-1, RearDisplayPick.choose(l, -1, -1));
    }

    @Test public void manualChoiceWinsWhileItExists() {
        List<RearDisplayPick.Candidate> l = Arrays.asList(MAIN, c(1, 976, 596, false), c(2, 1920, 1080, false));
        assertEquals(2, RearDisplayPick.choose(l, 1, 2));
        // Gone: back to automatic.
        assertEquals(1, RearDisplayPick.choose(l, 1, 9));
    }
}
