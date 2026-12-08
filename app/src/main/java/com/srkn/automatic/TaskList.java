package com.srkn.automatic;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Reads what `am stack list` prints. Pure Java, unit tested. */
final class TaskList {
    private TaskList() {}

    static final String XIAOMI_REAR_PACKAGE = "com.xiaomi.subscreencenter";

    private static final Pattern ROOT_TASK = Pattern.compile("^RootTask id=\\d+ .*\\bdisplayId=(\\d+)\\b");
    private static final Pattern TASK = Pattern.compile("^\\s+taskId=(\\d+): ([^/\\s]+)/");

    static final class Task {
        final int id;
        final String packageName;
        final int displayId;

        Task(int id, String packageName, int displayId) {
            this.id = id;
            this.packageName = packageName;
            this.displayId = displayId;
        }
    }

    /** Every task in the listing, in order (front first within a display). */
    static List<Task> parse(String output) {
        List<Task> found = new ArrayList<>();
        if (output == null) return found;
        int display = -1;
        for (String line : output.split("\n")) {
            Matcher root = ROOT_TASK.matcher(line);
            if (root.find()) {
                display = Integer.parseInt(root.group(1));
                continue;
            }
            if (display < 0) continue;
            Matcher t = TASK.matcher(line);
            if (t.find()) found.add(new Task(Integer.parseInt(t.group(1)), t.group(2), display));
        }
        return found;
    }

    /** Packages with a task on [displayId], front first, each once. */
    static List<String> packagesOn(String output, int displayId) {
        List<String> out = new ArrayList<>();
        for (Task t : parse(output)) {
            if (t.displayId == displayId && !out.contains(t.packageName)) out.add(t.packageName);
        }
        return out;
    }

    /** The package in front on [displayId], or null. */
    static String frontOn(String output, int displayId) {
        List<String> p = packagesOn(output, displayId);
        return p.isEmpty() ? null : p.get(0);
    }

    /**
     * Xiaomi's rear launcher sits under [ownPackage], which is in front. Once that launcher exists,
     * Xiaomi removes whatever is on top each time the rear dims; restarting Xiaomi's rear app once
     * brings it back without the launcher. (Behaviour documented by Mi Back Screen on HyperOS 3.)
     */
    static boolean xiaomiLauncherUnder(String output, int displayId, String ownPackage) {
        List<String> p = packagesOn(output, displayId);
        return !p.isEmpty() && ownPackage.equals(p.get(0)) && p.contains(XIAOMI_REAR_PACKAGE);
    }
}
