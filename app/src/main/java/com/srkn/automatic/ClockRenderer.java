package com.srkn.automatic;

import android.content.res.Resources;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;

import java.util.TimeZone;

/**
 * Draws the clock exactly as the approved V2 SVG did: the V2 dial bitmap (old-hand traces
 * removed), the date in the window, the rose gold hour/minute hands with their highlight and
 * stroke, the two-layer pin, the seconds hand and the centre dot. Same coordinates, colours,
 * gradient stops and stacking order as V2_Canli.html. Every object is created once; a frame
 * allocates nothing.
 */
final class ClockRenderer {
    private static Bitmap dialCache;
    private static Bitmap signatureCache;

    private final Bitmap dial;
    private final RectF dialRect = new RectF(0, 0, ClockMath.DIAL_W, ClockMath.DIAL_H);
    private final Paint bitmapPaint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG | Paint.DITHER_FLAG);
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
    private final Paint dimPaint = new Paint();
    private final Paint notePaint = new Paint(Paint.ANTI_ALIAS_FLAG);

    // V2 <linearGradient id="gold">: #e1a17d, .45 #fff5e6, .5 #f4c3a3, 1 #a95129, across each shape's box.
    private static final int[] GOLD = {0xffe1a17d, 0xfffff5e6, 0xfff4c3a3, 0xffa95129};
    private static final float[] GOLD_POS = {0f, 0.45f, 0.5f, 1f};
    // V2 <radialGradient id="pin" cx=.32 cy=.28>: #fff1de, .55 #e4a67d, 1 #9c4a23.
    private static final int[] PIN = {0xfffff1de, 0xffe4a67d, 0xff9c4a23};
    private static final float[] PIN_POS = {0f, 0.55f, 1f};

    private final Path hourPath = new Path();
    private final Path hourLight = new Path();
    private final Path minutePath = new Path();
    private final Path minuteLight = new Path();
    private final Shader hourGold = new LinearGradient(-10, 0, 10, 0, GOLD, GOLD_POS, Shader.TileMode.CLAMP);
    private final Shader minuteGold = new LinearGradient(-7, 0, 7, 0, GOLD, GOLD_POS, Shader.TileMode.CLAMP);
    private final Shader secondGold = new LinearGradient(-2, 0, 2, 0, GOLD, GOLD_POS, Shader.TileMode.CLAMP);
    private final Shader pinOuter = new RadialGradient(-24 + 0.32f * 48, -24 + 0.28f * 48, 24, PIN, PIN_POS, Shader.TileMode.CLAMP);
    private final Shader pinInner = new RadialGradient(-18 + 0.32f * 36, -18 + 0.28f * 36, 18, PIN, PIN_POS, Shader.TileMode.CLAMP);

    private final Resources resourcesForSignature;

    ClockRenderer(Resources res) {
        resourcesForSignature = res;
        dial = loadDial(res);
        // M -8 8 L -10 -169 L 0 -212 L 10 -169 L 8 8 Z, highlight M0 -212 L-10 -169 L-8 8 L0 8 Z
        hourPath.moveTo(-8, 8); hourPath.lineTo(-10, -169); hourPath.lineTo(0, -212); hourPath.lineTo(10, -169); hourPath.lineTo(8, 8); hourPath.close();
        hourLight.moveTo(0, -212); hourLight.lineTo(-10, -169); hourLight.lineTo(-8, 8); hourLight.lineTo(0, 8); hourLight.close();
        // M -6 8 L -7 -263 L 0 -306 L 7 -263 L 6 8 Z, highlight M0 -306 L-7 -263 L-6 8 L0 8 Z
        minutePath.moveTo(-6, 8); minutePath.lineTo(-7, -263); minutePath.lineTo(0, -306); minutePath.lineTo(7, -263); minutePath.lineTo(6, 8); minutePath.close();
        minuteLight.moveTo(0, -306); minuteLight.lineTo(-7, -263); minuteLight.lineTo(-6, 8); minuteLight.lineTo(0, 8); minuteLight.close();

        fill.setStyle(Paint.Style.FILL);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeJoin(Paint.Join.MITER);
        text.setColor(Color.WHITE);
        text.setTextAlign(Paint.Align.CENTER);
        text.setTextSize(37f);
        // V2 asked for Arial; Android has none, so Chrome on the phone drew sans-serif (Roboto).
        text.setTypeface(Typeface.create("sans-serif", Typeface.NORMAL));
        dimPaint.setColor(0xb8000000);
        notePaint.setColor(0xffe7aa84);
        notePaint.setTextAlign(Paint.Align.CENTER);
        notePaint.setTypeface(Typeface.create("sans-serif", Typeface.NORMAL));
    }

    private static synchronized Bitmap loadDial(Resources res) {
        if (dialCache == null || dialCache.isRecycled()) {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inScaled = false;
            o.inPreferredConfig = Bitmap.Config.ARGB_8888;
            Bitmap b = BitmapFactory.decodeResource(res, R.drawable.dial, o);
            // Mipmaps: the 1448 px dial is drawn at ~795 px; this keeps the fine dots smooth.
            b.setHasMipMap(true);
            dialCache = b;
        }
        return dialCache;
    }

    private static synchronized Bitmap loadSignature(Resources res) {
        if (signatureCache == null || signatureCache.isRecycled()) {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inScaled = false;
            o.inPreferredConfig = Bitmap.Config.ARGB_8888;
            Bitmap b = BitmapFactory.decodeResource(res, R.drawable.signature_h, o);
            b.setHasMipMap(true);
            signatureCache = b;
        }
        return signatureCache;
    }

    private final android.graphics.Rect dialOnlySrc = new android.graphics.Rect(
            (int) ClockMath.DIAL_ONLY_X0, (int) ClockMath.DIAL_ONLY_Y0,
            (int) (ClockMath.DIAL_ONLY_X0 + ClockMath.DIAL_ONLY_SIZE), (int) (ClockMath.DIAL_ONLY_Y0 + ClockMath.DIAL_ONLY_SIZE));
    private final RectF dialOnlyDst = new RectF(dialOnlySrc);
    private final RectF sigDst = new RectF();
    private Bitmap signature;

    /**
     * Lock-screen clock (V3.2): the round dial alone with the same hands, date and pin, centred,
     * and the signature under it. [glow] 0..1 darkens the picture (the dim look of the design).
     */
    void drawAod(Canvas c, int w, int h, long nowMs, TimeZone zone, boolean showSeconds, int sizePct,
                 float glow, boolean shift, String note) {
        if (signature == null) signature = loadSignature(resourcesForSignature);
        c.drawColor(Color.BLACK);
        ClockMath.AodLayout A = ClockMath.aodLayout(w, h, sizePct, shift ? nowMs / 60_000L : -1);
        ClockMath.Layout L = A.dialLayout();
        c.save();
        c.translate(L.tx, L.ty);
        c.scale(L.scale, L.scale);
        c.drawBitmap(dial, dialOnlySrc, dialOnlyDst, bitmapPaint);
        drawFace(c, nowMs, zone, showSeconds);
        c.restore();
        sigDst.set(A.sigLeft, A.sigTop, A.sigLeft + A.sigW, A.sigTop + A.sigH);
        c.drawBitmap(signature, null, sigDst, bitmapPaint);
        if (glow < 0.999f) {
            int a = Math.round((1f - Math.max(0f, glow)) * 255f);
            dimPaint.setColor(Color.argb(a, 0, 0, 0));
            c.drawRect(0, 0, w, h, dimPaint);
            dimPaint.setColor(0xb8000000);
        }
        if (note != null) {
            notePaint.setTextSize(Math.max(14f, Math.min(w, h) * 0.036f));
            c.drawText(note, w / 2f, h - h * 0.06f, notePaint);
        }
    }

    /** Date, hands, pin, seconds and centre dot, in dial space (shared by both layouts). */
    private void drawFace(Canvas c, long nowMs, TimeZone zone, boolean showSeconds) {
        c.drawText(ClockMath.dayText(nowMs, zone), ClockMath.DATE_X, ClockMath.DATE_Y, text);
        double[] a = ClockMath.anglesAt(nowMs, zone);
        c.save();
        c.translate(ClockMath.CENTER_X, ClockMath.CENTER_Y);
        hand(c, (float) a[0], hourPath, hourLight, hourGold);
        hand(c, (float) a[1], minutePath, minuteLight, minuteGold);
        fill.setShader(pinOuter);
        c.drawCircle(0, 0, 24, fill);
        strokeCircle(c, 24, 0xffedbc9a, 1.5f);
        fill.setShader(pinInner);
        c.drawCircle(0, 0, 18, fill);
        strokeCircle(c, 18, 0xff9b502b, 1f);
        if (showSeconds) {
            c.save();
            c.rotate((float) a[2]);
            fill.setShader(secondGold);
            c.drawRect(-2, -309, 2, 82, fill);
            stroke.setColor(0xffffd9bc);
            stroke.setStrokeWidth(0.8f);
            c.drawRect(-2, -309, 2, 82, stroke);
            c.restore();
        }
        fill.setShader(null);
        fill.setColor(0xffa3532c);
        c.drawCircle(0, 0, 5, fill);
        strokeCircle(c, 5, 0xffe9b48c, 1.5f);
        c.restore();
    }

    /**
     * One frame at [nowMs] in [zone] on a w x h canvas. [shift]: the 5-minute burn-in shift.
     * [userDim]: the double-tap dim layer. [note]: a short message drawn at the bottom, or null.
     * [placement]: size and position (V3.1.1); null for the original V2 layout.
     */
    void draw(Canvas c, int w, int h, long nowMs, TimeZone zone, boolean showSeconds, boolean shift,
              boolean userDim, String note, ClockMath.Placement placement) {
        c.drawColor(Color.BLACK);
        ClockMath.Layout L = placement == null ? ClockMath.layout(w, h, nowMs / 60_000L, shift)
                : ClockMath.layout(w, h, nowMs / 60_000L, shift, placement);
        c.save();
        c.translate(L.tx, L.ty);
        c.scale(L.scale, L.scale);

        c.drawBitmap(dial, null, dialRect, bitmapPaint);
        c.drawText(ClockMath.dayText(nowMs, zone), ClockMath.DATE_X, ClockMath.DATE_Y, text);

        double[] a = ClockMath.anglesAt(nowMs, zone);
        c.translate(ClockMath.CENTER_X, ClockMath.CENTER_Y);
        hand(c, (float) a[0], hourPath, hourLight, hourGold);
        hand(c, (float) a[1], minutePath, minuteLight, minuteGold);

        // <circle r="24" fill="url(#pin)" stroke="#edbc9a" stroke-width="1.5"/>
        fill.setShader(pinOuter);
        c.drawCircle(0, 0, 24, fill);
        strokeCircle(c, 24, 0xffedbc9a, 1.5f);
        // <circle r="18" fill="url(#pin)" stroke="#9b502b"/>
        fill.setShader(pinInner);
        c.drawCircle(0, 0, 18, fill);
        strokeCircle(c, 18, 0xff9b502b, 1f);

        if (showSeconds) {
            // <path d="M-2 -309 L2 -309 L2 82 L-2 82 Z" fill="url(#gold)" stroke="#ffd9bc" stroke-width=".8"/>
            c.save();
            c.rotate((float) a[2]);
            fill.setShader(secondGold);
            c.drawRect(-2, -309, 2, 82, fill);
            stroke.setColor(0xffffd9bc);
            stroke.setStrokeWidth(0.8f);
            c.drawRect(-2, -309, 2, 82, stroke);
            c.restore();
        }
        // <circle r="5" fill="#a3532c" stroke="#e9b48c" stroke-width="1.5"/>
        fill.setShader(null);
        fill.setColor(0xffa3532c);
        c.drawCircle(0, 0, 5, fill);
        strokeCircle(c, 5, 0xffe9b48c, 1.5f);
        c.restore();

        if (userDim) c.drawRect(0, 0, w, h, dimPaint);
        if (note != null) {
            notePaint.setTextSize(Math.max(14f, h * 0.036f));
            c.drawText(note, w / 2f, h - h * 0.05f, notePaint);
        }
    }

    /** V2 hand: gold body with a 1 px #e8a47b stroke, then the #fff2df highlight on its left half. */
    private void hand(Canvas c, float deg, Path body, Path light, Shader gold) {
        c.save();
        c.rotate(deg);
        fill.setShader(gold);
        c.drawPath(body, fill);
        stroke.setColor(0xffe8a47b);
        stroke.setStrokeWidth(1f);
        c.drawPath(body, stroke);
        fill.setShader(null);
        fill.setColor(0xfffff2df);
        c.drawPath(light, fill);
        c.restore();
    }

    private void strokeCircle(Canvas c, float r, int color, float width) {
        stroke.setColor(color);
        stroke.setStrokeWidth(width);
        c.drawCircle(0, 0, r, stroke);
    }
}
