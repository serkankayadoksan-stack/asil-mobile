package com.srkn.automatic;

import java.util.List;

/**
 * Which display is the rear screen. Not a fixed id 1: a cast screen, a USB-C monitor or a
 * simulated display can be listed too, and ids can differ between builds. The rear screen is
 * the display that is not the main one, not private to an app, and is 976 x 596 either way
 * round (Xiaomi 17 Pro Max); failing that, the one found last time if still there. A manual
 * choice from the app wins while that display exists. Pure Java, unit tested.
 * (Rule after Mi Back Screen's RearDisplayPick, MIT licence.)
 */
final class RearDisplayPick {
    private RearDisplayPick() {}

    static final int LONG_SIDE = 976;
    static final int SHORT_SIDE = 596;
    static final int MAIN_DISPLAY = 0;

    static final class Candidate {
        final int id;
        final int width;
        final int height;
        final boolean isPrivate;

        Candidate(int id, int width, int height, boolean isPrivate) {
            this.id = id;
            this.width = width;
            this.height = height;
            this.isPrivate = isPrivate;
        }

        boolean rearSized() {
            return Math.max(width, height) == LONG_SIDE && Math.min(width, height) == SHORT_SIDE;
        }
    }

    /**
     * The rear display's id among [candidates], or -1. [rememberedId]: last one found (-1 none).
     * [overrideId]: the user's manual choice (-1 automatic).
     */
    static int choose(List<Candidate> candidates, int rememberedId, int overrideId) {
        if (overrideId > MAIN_DISPLAY) {
            for (Candidate c : candidates) if (c.id == overrideId && !c.isPrivate) return c.id;
        }
        Candidate sizedRemembered = null;
        Candidate sizedLowest = null;
        Candidate otherRemembered = null;
        for (Candidate c : candidates) {
            if (c.id == MAIN_DISPLAY || c.isPrivate) continue;
            if (c.rearSized()) {
                if (c.id == rememberedId) sizedRemembered = c;
                if (sizedLowest == null || c.id < sizedLowest.id) sizedLowest = c;
            } else if (c.id == rememberedId) {
                otherRemembered = c;
            }
        }
        if (sizedRemembered != null) return sizedRemembered.id;
        if (sizedLowest != null) return sizedLowest.id;
        if (otherRemembered != null) return otherRemembered.id;
        return -1;
    }
}
