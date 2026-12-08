package com.srkn.automatic;

/**
 * How a shell command ended: exit code (null if it ran out of time) and what it printed.
 * `am start` can exit 0 yet print "Error: ..." without starting anything, so the text is read
 * too. Pure Java, unit tested.
 */
final class ShellResult {
    final Integer code;
    final String out;
    final String err;

    ShellResult(Integer code, String out, String err) {
        this.code = code;
        this.out = out == null ? "" : out;
        this.err = err == null ? "" : err;
    }

    static ShellResult failure(String why) {
        return new ShellResult(-1, "", why);
    }

    /** The first line that reports a failure, or null. */
    String errorLine() {
        String all = out + "\n" + err;
        for (String raw : all.split("\n")) {
            String line = raw.trim();
            if (line.startsWith("Error") || line.startsWith("Exception occurred")
                    || line.startsWith("java.lang.") || line.contains("SecurityException")
                    || line.startsWith("Security exception")) {
                return line;
            }
        }
        return null;
    }

    boolean ok() {
        return code != null && code == 0 && errorLine() == null;
    }

    /** "ok", "timed out", "failed (code): last line" or "failed: Error ...". */
    String summary() {
        if (code == null) return "timed out";
        String error = errorLine();
        if (code != 0) {
            String text = (out.trim() + "\n" + err.trim()).trim();
            String[] lines = text.split("\n");
            String last = lines.length == 0 ? "" : lines[lines.length - 1];
            return "failed (" + code + "): " + clip(error != null ? error : last);
        }
        if (error != null) return "failed: " + clip(error);
        return "ok";
    }

    /** Output trimmed for the diagnostic log: never more than [max] characters. */
    String brief(int max) {
        String s = (out.trim() + (err.trim().isEmpty() ? "" : " | err: " + err.trim())).replace('\n', ' ');
        return s.length() <= max ? s : s.substring(0, max) + "...";
    }

    private static String clip(String s) {
        return s.length() <= 160 ? s : s.substring(0, 160) + "...";
    }
}
