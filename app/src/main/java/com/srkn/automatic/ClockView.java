package com.srkn.automatic;

import android.content.Context;
import android.graphics.Canvas;
import android.os.SystemClock;
import android.view.View;

import java.util.TimeZone;

/**
 * The clock surface, used on the rear display and as the in-app preview. The redraw timer is
 * separate from onDraw: it runs on the main thread, aligned to the wall clock (every 125 ms, or
 * 1 s in the user's dim mode), only while told to; each frame reads the system time afresh, so
 * the picture is right on the first frame after any pause, sleep or time change.
 */
final class ClockView extends View {
    interface FrameListener {
        /** A frame reached the screen (frame commit). */
        void onFrameCommitted();
    }

    private final ClockRenderer renderer;
    private final boolean shift;
    private long tickMs;
    private boolean showSeconds = true;
    private boolean userDim;
    private String note;
    private ClockMath.Placement placement;
    private boolean ticking;
    private boolean commitPending;
    private FrameListener frameListener;
    long framesDrawn;

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            if (!ticking) return;
            invalidate();
            postDelayed(this, ClockMath.delayToNextTick(System.currentTimeMillis(), tickMs));
        }
    };

    private final Runnable committed = () -> {
        commitPending = false;
        FrameListener l = frameListener;
        if (l != null) l.onFrameCommitted();
    };

    ClockView(Context c, boolean shift) {
        super(c);
        this.renderer = new ClockRenderer(c.getResources());
        this.shift = shift;
        setBackgroundColor(0xff000000);
        setKeepScreenOn(false);
    }

    void setFrameListener(FrameListener l) {
        frameListener = l;
    }

    /** [tickMs] 0 stops the timer (one more frame is drawn with the new settings). */
    void setPlan(long tickMs, boolean showSeconds, boolean userDim) {
        boolean changed = this.tickMs != tickMs || this.showSeconds != showSeconds || this.userDim != userDim;
        this.tickMs = tickMs;
        this.showSeconds = showSeconds;
        this.userDim = userDim;
        removeCallbacks(tick);
        ticking = tickMs > 0 && isAttachedToWindow();
        if (ticking) post(tick);
        else if (changed) invalidate();
    }

    void setPlacement(ClockMath.Placement p) {
        placement = p;
        invalidate();
    }

    void setNote(String note) {
        this.note = note;
        invalidate();
    }

    boolean isTicking() {
        return ticking;
    }

    long tickMs() {
        return tickMs;
    }

    @Override
    protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        if (tickMs > 0 && !ticking) {
            ticking = true;
            post(tick);
        }
    }

    @Override
    protected void onDetachedFromWindow() {
        ticking = false;
        removeCallbacks(tick);
        super.onDetachedFromWindow();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        renderer.draw(canvas, getWidth(), getHeight(), System.currentTimeMillis(), TimeZone.getDefault(),
                showSeconds, shift, userDim, note, placement);
        framesDrawn++;
        if (frameListener != null && !commitPending) {
            commitPending = true;
            getViewTreeObserver().registerFrameCommitCallback(committed);
        }
    }

    static long now() {
        return SystemClock.elapsedRealtime();
    }
}
