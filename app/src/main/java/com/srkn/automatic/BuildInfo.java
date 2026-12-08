package com.srkn.automatic;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.os.Build;

final class BuildInfo {
    private BuildInfo() {}

    static String versionName(Context c) {
        try {
            PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            return p.versionName + " (" + p.getLongVersionCode() + ")";
        } catch (Exception e) {
            return "?";
        }
    }

    /** Device and OS, no personal data. Build.DISPLAY / INCREMENTAL carry the HyperOS build (e.g. OS3.0...). */
    static String device() {
        return Build.MANUFACTURER + " " + Build.MODEL + " (" + Build.DEVICE + "), Android " + Build.VERSION.RELEASE
                + " / API " + Build.VERSION.SDK_INT + ", yapı " + Build.DISPLAY + ", " + Build.VERSION.INCREMENTAL;
    }
}
