package com.srkn.automatic;

import android.content.Context;
import android.hardware.display.DisplayManager;
import android.util.DisplayMetrics;
import android.view.Display;
import android.view.DisplayCutout;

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

    /**
     * Free area of the rear panel: {left, right} px not covered by the camera cutout, as the
     * display reports it. A missing or implausible report falls back to the approved V2 layout's
     * signature edge (x 316), so the clock never moves under the cameras.
     */
    static int[] safeInsets(Display d) {
        int w = size(d)[0];
        int left = -1, right = 0;
        try {
            DisplayCutout c = d.getCutout();
            if (c != null) {
                left = c.getSafeInsetLeft();
                right = c.getSafeInsetRight();
            }
        } catch (RuntimeException ignored) {
            // Older or odd builds: fall back below.
        }
        if (left <= 0 || left >= w / 2) left = Math.round(ClockMath.DEFAULT_SAFE_LEFT * w / 976f);
        if (right < 0 || right >= w / 2) right = 0;
        return new int[] {left, right};
    }

    /** "kesit sol=296 sağ=0 (ekrandan)" or "(varsayılan)", for the log and the report. */
    static String describeCutout(Display d) {
        String reported = "yok";
        try {
            DisplayCutout c = d.getCutout();
            if (c != null) reported = "sol " + c.getSafeInsetLeft() + ", üst " + c.getSafeInsetTop()
                    + ", sağ " + c.getSafeInsetRight() + ", alt " + c.getSafeInsetBottom();
        } catch (RuntimeException e) {
            reported = "okunamadı";
        }
        int[] s = safeInsets(d);
        return "bildirilen kesit: " + reported + " -> kullanılan serbest alan sol " + s[0] + ", sağ " + s[1];
    }

    /** The user's size/position for the clock on display [d] (rear panel px). */
    static ClockMath.Placement placement(Context c, Display d) {
        int[] s = d == null ? new int[] {ClockMath.DEFAULT_SAFE_LEFT, 0} : safeInsets(d);
        return new ClockMath.Placement(Prefs.clockScalePct(c), s[0], s[1], Prefs.clockDx(c), Prefs.clockDy(c));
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
