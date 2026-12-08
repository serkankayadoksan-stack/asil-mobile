package com.srkn.automatic;

import android.content.pm.PackageManager;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;

import rikka.shizuku.Shizuku;

/**
 * The only privileged commands the app runs, through Shizuku (ADB shell rights). Arguments go
 * straight to the process, no shell, so nothing can be injected. Every command has a time
 * limit. Blocking: call from the keeper's shell thread, never the main thread.
 *
 * Why not Process.waitFor(timeout)? Shizuku's remote process does not implement it: Java's
 * default polls exitValue(), which on a running remote process fails across Binder as an
 * IllegalArgumentException (V3's KeeperService fell into this). Waiting happens on a helper
 * thread with join(timeout) instead, and both outputs are drained on their own threads.
 */
final class Shell {
    private Shell() {}

    static final long TIMEOUT_MS = 5_000L;
    private static final long STREAM_WAIT_MS = 500L;
    private static final String AM = "/system/bin/am";
    private static final String CMD = "/system/bin/cmd";
    private static final String INPUT = "/system/bin/input";
    static final String REAR_TIMEOUT_SETTING = "subscreen_display_time";

    // Xiaomi's rear launcher has had different names across HyperOS builds; the first that starts wins.
    private static final String[] XIAOMI_REAR_LAUNCHERS = {
            "com.xiaomi.subscreencenter/.SubScreenLauncher",
            "com.xiaomi.subscreencenter/.subscreenlauncher.SubScreenLauncherActivity",
            "com.xiaomi.mirror/.SubscreenLauncher",
    };

    /** Shizuku answers and allows this app. */
    static boolean ready() {
        try {
            return Shizuku.pingBinder() && Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED;
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** "yetkili", "izin gerekiyor", "kapalı" and the server version when known. */
    static String describe() {
        try {
            if (!Shizuku.pingBinder()) return "kapalı (Shizuku çalışmıyor)";
            String v = " (sunucu v" + Shizuku.getVersion() + ", uid " + Shizuku.getUid() + ")";
            if (Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED) return "yetkili" + v;
            return (Shizuku.shouldShowRequestPermissionRationale() ? "izin reddedildi (Shizuku uygulamasından verin)" : "izin gerekiyor") + v;
        } catch (RuntimeException e) {
            return "durum okunamadı: " + e.getClass().getSimpleName();
        }
    }

    // ------------------------------------------------------------------ commands

    static ShellResult startClock(String pkg, int displayId, String token) {
        return exec(TIMEOUT_MS, AM, "start", "--display", Integer.toString(displayId),
                "-n", pkg + "/.ClockActivity", "--es", ClockActivity.EXTRA_TOKEN, token);
    }

    /** The lock-screen clock on the main display (it turns the screen on itself). */
    static ShellResult startAod(String pkg, String token) {
        return exec(TIMEOUT_MS, AM, "start", "--display", "0", "-n", pkg + "/.AodActivity",
                "--es", AodActivity.EXTRA_TOKEN, token);
    }

    /** Screen off, as the power button does (phone in a pocket). */
    static ShellResult sleepScreen() {
        return exec(TIMEOUT_MS, INPUT, "keyevent", "KEYCODE_SLEEP");
    }

    static ShellResult moveTask(int taskId, int displayId) {
        return exec(TIMEOUT_MS, AM, "display", "move-stack", Integer.toString(taskId), Integer.toString(displayId));
    }

    static ShellResult stackList() {
        return exec(3_000L, AM, "stack", "list");
    }

    /** Lights that display as a tap would (about 16 s on the rear, then Xiaomi's timeout applies). */
    static ShellResult wake(int displayId) {
        return exec(TIMEOUT_MS, INPUT, "-d", Integer.toString(displayId), "keyevent", "KEYCODE_WAKEUP");
    }

    /** Xiaomi's rear app restarts by itself at once, without its launcher. */
    static ShellResult restartXiaomiRear() {
        return exec(TIMEOUT_MS, AM, "force-stop", TaskList.XIAOMI_REAR_PACKAGE);
    }

    static ShellResult restoreXiaomiLauncher(int displayId) {
        ShellResult last = ShellResult.failure("no launcher");
        for (String c : XIAOMI_REAR_LAUNCHERS) {
            last = exec(TIMEOUT_MS, AM, "start", "--display", Integer.toString(displayId), "-n", c);
            if (last.ok()) return last;
        }
        return last;
    }

    /** Xiaomi's rear "stays lit for" in ms, as text ("null" when unset). */
    static ShellResult getRearTimeout() {
        return exec(TIMEOUT_MS, CMD, "settings", "get", "system", REAR_TIMEOUT_SETTING);
    }

    static ShellResult setRearTimeout(int ms) {
        return exec(TIMEOUT_MS, CMD, "settings", "put", "system", REAR_TIMEOUT_SETTING, Integer.toString(ms));
    }

    static ShellResult putRearTimeoutText(String value) {
        return exec(TIMEOUT_MS, CMD, "settings", "put", "system", REAR_TIMEOUT_SETTING, value);
    }

    static ShellResult deleteRearTimeout() {
        return exec(TIMEOUT_MS, CMD, "settings", "delete", "system", REAR_TIMEOUT_SETTING);
    }

    /** For the diagnostic report: the display section of dumpsys, first lines only. */
    static ShellResult dumpDisplays() {
        return exec(TIMEOUT_MS, "/system/bin/dumpsys", "display");
    }

    // ------------------------------------------------------------------ execution

    static ShellResult exec(long timeoutMs, String... command) {
        if (!ready()) return ShellResult.failure("Shizuku hazır değil");
        final Process process;
        try {
            process = newProcess(command);
        } catch (Throwable t) {
            Throwable c = t.getCause() != null ? t.getCause() : t;
            return ShellResult.failure("başlatılamadı: " + c.getClass().getSimpleName() + ": " + c.getMessage());
        }
        Drain out = new Drain(process.getInputStream());
        Drain err = new Drain(process.getErrorStream());
        final int[] code = {0};
        final Throwable[] failure = {null};
        Thread waiter = new Thread(() -> {
            try {
                code[0] = process.waitFor();
            } catch (Throwable t) {
                failure[0] = t;
            }
        }, "srkn-wait");
        waiter.setDaemon(true);
        waiter.start();
        try {
            waiter.join(timeoutMs);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        if (waiter.isAlive() || failure[0] != null) {
            try {
                process.destroy();
            } catch (Throwable ignored) {
                // Gone already.
            }
            out.close();
            err.close();
            if (failure[0] != null) return ShellResult.failure("bekleme hatası: " + failure[0]);
            return new ShellResult(null, out.text(), err.text());
        }
        return new ShellResult(code[0], out.text(), err.text());
    }

    // Shizuku.newProcess is private in API 13 (deprecated, "planned to be removed from API 14").
    // It is still the simplest way to run one command on the Shizuku server; Mi Back Screen uses
    // the same call on the Xiaomi 17 Pro Max with current Shizuku. Pinned to API 13.1.5.
    private static Method newProcessMethod;

    private static synchronized Process newProcess(String[] command) throws Exception {
        if (newProcessMethod == null) {
            Method m = Shizuku.class.getDeclaredMethod("newProcess", String[].class, String[].class, String.class);
            m.setAccessible(true);
            newProcessMethod = m;
        }
        return (Process) newProcessMethod.invoke(null, command, null, null);
    }

    private static final class Drain {
        private final InputStream stream;
        private final ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        private final Thread reader;

        Drain(InputStream stream) {
            this.stream = stream;
            reader = new Thread(() -> {
                byte[] buf = new byte[4096];
                try {
                    int n;
                    while ((n = stream.read(buf)) > 0) {
                        synchronized (bytes) {
                            bytes.write(buf, 0, n);
                        }
                    }
                } catch (IOException | RuntimeException ignored) {
                    // Closed after a timeout.
                }
            }, "srkn-read");
            reader.setDaemon(true);
            reader.start();
        }

        String text() {
            try {
                reader.join(STREAM_WAIT_MS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            synchronized (bytes) {
                return new String(bytes.toByteArray(), StandardCharsets.UTF_8);
            }
        }

        void close() {
            try {
                stream.close();
            } catch (IOException | RuntimeException ignored) {
                // Closed already.
            }
        }
    }
}
