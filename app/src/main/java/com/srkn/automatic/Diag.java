package com.srkn.automatic;

import android.content.Context;
import android.util.Log;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.FileReader;
import java.io.IOException;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayDeque;
import java.util.Date;
import java.util.Iterator;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The local diagnostic log: date/time, display id/state, lifecycle, heartbeat, Shizuku, service
 * start/stop, every relaunch with its reason and result, and errors. No personal data: no
 * notifications, accounts, contacts, locations or network. Kept in the app's private storage,
 * capped, and shared only when the user taps "Tanı raporunu paylaş".
 */
final class Diag {
    private Diag() {}

    private static final String TAG = "SRKN";
    private static final int MAX_LINES = 800;
    private static final int COMPACT_EVERY = 200;

    private static final ArrayDeque<String> lines = new ArrayDeque<>();
    private static final ExecutorService io = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "srkn-diag");
        t.setDaemon(true);
        return t;
    });
    private static final SimpleDateFormat time = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss.SSS", Locale.US);
    private static File file;
    private static int sinceCompact;

    static void init(Context context) {
        synchronized (lines) {
            if (file != null) return;
            file = new File(context.getFilesDir(), "diag.log");
            try (BufferedReader r = new BufferedReader(new FileReader(file))) {
                String l;
                while ((l = r.readLine()) != null) {
                    lines.addLast(l);
                    while (lines.size() > MAX_LINES) lines.removeFirst();
                }
            } catch (IOException ignored) {
                // First run.
            }
        }
    }

    /** One line: "2026-12-08 13:45:12.345 [TAG] message". */
    static void log(String tag, String msg) {
        String line;
        synchronized (time) {
            line = time.format(new Date()) + " [" + tag + "] " + msg;
        }
        Log.i(TAG, line);
        final boolean compact;
        synchronized (lines) {
            lines.addLast(line);
            while (lines.size() > MAX_LINES) lines.removeFirst();
            compact = ++sinceCompact >= COMPACT_EVERY;
            if (compact) sinceCompact = 0;
        }
        final File f = file;
        if (f == null) return;
        io.execute(() -> {
            if (compact) rewrite(f);
            else append(f, line);
        });
    }

    /** Frequent things: only to logcat, not to the kept log. */
    static void trace(String msg) {
        Log.d(TAG, msg);
    }

    /** The last [max] lines, oldest first. */
    static String text(int max) {
        StringBuilder sb = new StringBuilder();
        synchronized (lines) {
            int skip = Math.max(0, lines.size() - max);
            Iterator<String> it = lines.iterator();
            while (it.hasNext()) {
                String l = it.next();
                if (skip-- > 0) continue;
                sb.append(l).append('\n');
            }
        }
        return sb.toString();
    }

    static String last() {
        synchronized (lines) {
            return lines.isEmpty() ? "" : lines.peekLast();
        }
    }

    static void clear() {
        synchronized (lines) {
            lines.clear();
        }
        final File f = file;
        if (f != null) io.execute(() -> rewrite(f));
        log("DIAG", "Kayıt temizlendi");
    }

    private static void append(File f, String line) {
        try (Writer w = new OutputStreamWriter(new FileOutputStream(f, true), StandardCharsets.UTF_8)) {
            w.write(line);
            w.write('\n');
        } catch (IOException e) {
            Log.w(TAG, "diag append failed: " + e);
        }
    }

    private static void rewrite(File f) {
        String all;
        synchronized (lines) {
            StringBuilder sb = new StringBuilder();
            for (String l : lines) sb.append(l).append('\n');
            all = sb.toString();
        }
        try (Writer w = new OutputStreamWriter(new FileOutputStream(f, false), StandardCharsets.UTF_8)) {
            w.write(all);
        } catch (IOException e) {
            Log.w(TAG, "diag rewrite failed: " + e);
        }
    }
}
