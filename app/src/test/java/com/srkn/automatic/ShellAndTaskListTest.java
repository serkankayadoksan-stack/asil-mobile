package com.srkn.automatic;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.util.List;

import org.junit.Test;

public class ShellAndTaskListTest {
    private static final String OWN = "com.srkn.automatic";

    // Shape of `am stack list` on Android 12+ (HyperOS 3).
    private static final String STACKS =
            "RootTask id=1 bounds=[0,0][1440,3200] displayId=0 userId=0\n"
            + " configuration={1.0 ?mcc?mnc winConfig={ mWindowingMode=fullscreen mActivityType=home}}\n"
            + "  taskId=2: com.miui.home/.launcher.Launcher bounds=[0,0][1440,3200] userId=0 visible=true\n"
            + "RootTask id=40 bounds=[0,0][976,596] displayId=1 userId=0\n"
            + " configuration={1.0 winConfig={ mWindowingMode=fullscreen mActivityType=standard}}\n"
            + "  taskId=40: com.srkn.automatic/.ClockActivity bounds=[0,0][976,596] userId=0 visible=true\n"
            + "RootTask id=12 bounds=[0,0][976,596] displayId=1 userId=0\n"
            + " configuration={1.0 winConfig={ mWindowingMode=fullscreen mActivityType=standard}}\n"
            + "  taskId=12: com.xiaomi.subscreencenter/.SubScreenLauncher bounds=[0,0][976,596] userId=0 visible=false\n";

    @Test public void parsesTasksPerDisplay() {
        List<TaskList.Task> t = TaskList.parse(STACKS);
        assertEquals(3, t.size());
        assertEquals(40, t.get(1).id);
        assertEquals(OWN, t.get(1).packageName);
        assertEquals(1, t.get(1).displayId);
        assertEquals(OWN, TaskList.frontOn(STACKS, 1));
        assertEquals("com.miui.home", TaskList.frontOn(STACKS, 0));
        assertNull(TaskList.frontOn(STACKS, 3));
        assertNull(TaskList.frontOn(null, 1));
    }

    @Test public void seesXiaomiLauncherUnderTheClock() {
        assertTrue(TaskList.xiaomiLauncherUnder(STACKS, 1, OWN));
        // Launcher in front: not "under"; restarting it now would only bring it back.
        String launcherFront = STACKS.replace("taskId=40: com.srkn.automatic", "taskId=40: com.xiaomi.subscreencenter")
                .replace("taskId=12: com.xiaomi.subscreencenter", "taskId=12: com.srkn.automatic");
        assertFalse(TaskList.xiaomiLauncherUnder(launcherFront, 1, OWN));
        assertEquals("com.xiaomi.subscreencenter", TaskList.frontOn(launcherFront, 1));
        assertFalse(TaskList.xiaomiLauncherUnder(STACKS, 0, OWN));
    }

    @Test public void amStartSuccessAndBroughtToFrontAreOk() {
        assertEquals("ok", new ShellResult(0, "Starting: Intent { cmp=com.srkn.automatic/.ClockActivity (has extras) }", "").summary());
        assertTrue(new ShellResult(0, "Starting: Intent { ... }\nWarning: Activity not started, intent has been delivered to currently running top-most instance.", "").ok());
        assertTrue(new ShellResult(0, "", "").ok()); // move-stack prints nothing on success
    }

    @Test public void amStartErrorWithExitZeroIsAFailure() {
        ShellResult r = new ShellResult(0, "Starting: Intent { cmp=x/.Y }\nError: Activity class {x/x.Y} does not exist.", "");
        assertFalse(r.ok());
        assertTrue(r.summary().startsWith("failed: Error: Activity class"));
        ShellResult sec = new ShellResult(0, "", "java.lang.SecurityException: Permission Denial: starting Intent");
        assertFalse(sec.ok());
        ShellResult ex = new ShellResult(255, "", "Exception occurred while executing 'display':\njava.lang.IllegalArgumentException: Unknown task");
        assertFalse(ex.ok());
        assertTrue(ex.summary().startsWith("failed (255): Exception occurred"));
    }

    @Test public void timeoutAndNonZero() {
        assertEquals("timed out", new ShellResult(null, "", "").summary());
        assertFalse(new ShellResult(null, "", "").ok());
        assertEquals("failed (1): boom", new ShellResult(1, "", "boom").summary());
        assertFalse(ShellResult.failure("Shizuku hazır değil").ok());
    }

    @Test public void settingsGetOutput() {
        ShellResult unset = new ShellResult(0, "null\n", "");
        assertTrue(unset.ok());
        assertEquals("null", unset.out.trim());
        assertEquals("15000", new ShellResult(0, "15000\n", "").out.trim());
    }

    @Test public void briefIsBounded() {
        StringBuilder big = new StringBuilder();
        for (int i = 0; i < 100; i++) big.append("line ").append(i).append('\n');
        String b = new ShellResult(0, big.toString(), "warn").brief(50);
        assertEquals(53, b.length());
        assertFalse(b.contains("\n"));
    }
}
