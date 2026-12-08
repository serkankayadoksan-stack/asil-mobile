package com.srkn.automatic;

import android.content.Context;
import android.hardware.display.DisplayManager;
import android.util.DisplayMetrics;
import android.view.Display;

import java.util.ArrayList;
import java.util.List;

/** Finds the rear display among the phone's displays (rule: RearDisplayPick). */
final class RearDisplays {
    private RearDisplays() {}

    static List<RearDisplayPick.Candidate> candidates(Display[] displays) {
        List<RearDisplayPick.Candidate> out = new ArrayList<>();
        for (Display d : displays) {
            int[] wh = size(d);
            out.add(new RearDisplayPick.Candidate(d.getDisplayId(), wh[0], wh[1], (d.getFlags() & Display.FLAG_PRIVATE) != 0));
        }
        return out;
    }

    /** The rear display, or null. Remembers it for next time. */
    static Display find(Context c) {
        DisplayManager dm = c.getSystemService(DisplayManager.class);
        Display[] all = dm.getDisplays();
        int remembered = Prefs.rememberedRear(c);
        int id = RearDisplayPick.choose(candidates(all), remembered, Prefs.displayOverride(c));
        if (id < 0) return null;
        if (id != remembered && Prefs.displayOverride(c) < 0) Prefs.setRememberedRear(c, id);
        for (Display d : all) if (d.getDisplayId() == id) return d;
        return null;
    }

    /** Pixel size as the display reports it now (real metrics; falls back to the mode). */
    @SuppressWarnings("deprecation")
    static int[] size(Display d) {
        DisplayMetrics m = new DisplayMetrics();
        d.getRealMetrics(m);
        int w = m.widthPixels, h = m.heightPixels;
        if (w <= 0 || h <= 0) {
            Display.Mode mode = d.getMode();
            w = mode.getPhysicalWidth();
            h = mode.getPhysicalHeight();
        }
        return new int[] {w, h};
    }

    /** One line per display, for the log and the report. */
    static String describeAll(Context c) {
        StringBuilder sb = new StringBuilder();
        Display[] all = c.getSystemService(DisplayManager.class).getDisplays();
        for (Display d : all) {
            int[] wh = size(d);
            sb.append("id=").append(d.getDisplayId())
                    .append(" ad=\"").append(d.getName()).append('"')
                    .append(' ').append(wh[0]).append('x').append(wh[1])
                    .append(" durum=").append(Policy.stateName(d.getState()))
                    .append(" bayrak=0x").append(Integer.toHexString(d.getFlags()))
                    .append(" döndürme=").append(d.getRotation())
                    .append(" hz=").append(Math.round(d.getRefreshRate()))
                    .append('\n');
        }
        return sb.toString();
    }
}
