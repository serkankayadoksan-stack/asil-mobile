"""Removes the old-hand traces baked into the V2 dial bitmap (1448x1086).

Only four small areas change; every other pixel stays byte-identical:
  1. 2 o'clock: the smear of an old hand over the index. Rebuilt from the 4 o'clock
     index flipped vertically (the dial is mirror-symmetric about y~501.5 on that side).
  2. Left of AUTOMATIC: a short grey streak. Filled from the same radius, a few degrees round.
  3. Up-left of GENEVE: a faint shadow band of an old hand. Filled the same way.
  4. Centre: the old pin with two hand roots. Filled with the sunburst texture from
     further out at the same angle; the app draws the V2 pin over it.
Usage: python3 clean_dial.py in.png out.png [debug_dir]
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CX, CY = 955.5, 492.0


def feather(mask_bool, radius):
    m = Image.fromarray((mask_bool * 255).astype("uint8"))
    m = m.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(radius))
    return np.asarray(m).astype(float) / 255.0


def polar_sample(img, xs, ys, dtheta_deg=0.0, dr=0.0):
    """Bilinear sample of img at the point rotated by dtheta and pushed out by dr about the centre."""
    dx, dy = xs - CX, ys - CY
    r = np.hypot(dx, dy) + dr
    t = np.arctan2(dy, dx) + np.radians(dtheta_deg)
    sx, sy = CX + r * np.cos(t), CY + r * np.sin(t)
    x0, y0 = np.floor(sx).astype(int), np.floor(sy).astype(int)
    fx, fy = (sx - x0)[..., None], (sy - y0)[..., None]
    h, w = img.shape[:2]
    x0c, y0c = np.clip(x0, 0, w - 2), np.clip(y0, 0, h - 2)
    a = img[y0c, x0c]
    b = img[y0c, x0c + 1]
    c = img[y0c + 1, x0c]
    d = img[y0c + 1, x0c + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def blend(out, src, alpha):
    a = alpha[..., None]
    return out * (1 - a) + src * a


def main(src_path, dst_path, debug=None):
    orig = np.asarray(Image.open(src_path).convert("RGB")).astype(float)
    out = orig.copy()
    H, W = orig.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(float)

    # ---- 1. 2 o'clock: vertical flip of the 4 o'clock area, axis fitted on clean pixels ----
    box = (1138, 318, 1262, 402)  # x0, y0, x1, y1
    x0, y0, x1, y1 = box
    best = None
    region = orig[y0:y1, x0:x1]
    for axis2 in range(996, 1011):  # source row = axis2 - row
        for dx in range(-3, 4):
            src = orig[axis2 - np.arange(y0, y1)][:, x0 + dx:x1 + dx]
            diff = np.abs(region - src).mean(axis=2)
            # Score only on pixels that already agree well (the clean neighbourhood).
            score = np.sort(diff.ravel())[: int(diff.size * 0.6)].mean()
            if best is None or score < best[0]:
                best = (score, axis2, dx)
    _, axis2, dx = best
    src = orig[axis2 - np.arange(y0, y1)][:, x0 + dx:x1 + dx]
    diff = np.abs(region - src).max(axis=2)
    smear = np.zeros((H, W), bool)
    # The smear: where the bitmap disagrees with its mirror image by a lot, inside the block's hull.
    hull = Image.new("L", (W, H), 0)
    ImageDraw.Draw(hull).polygon([(1141, 362), (1197, 329), (1216, 335), (1245, 331), (1249, 348),
                                  (1182, 395), (1158, 398)], fill=255)
    hull = np.asarray(hull) > 0
    smear[y0:y1, x0:x1] = diff > 18
    smear &= hull
    # Whole hull from the clean mirror (it also carries the faint outline of the block).
    alpha = feather(hull, 2.0)
    full_src = out.copy()
    full_src[y0:y1, x0:x1] = src
    out = blend(out, full_src, alpha)
    print("2 o'clock: axis2=%d dx=%d, %d px replaced" % (axis2, dx, smear.sum()))

    # ---- 2. AUTOMATIC streak ----
    # The streak runs into the A's apex and left leg. The A is symmetric about x=889.5
    # (apex 889/890, legs 888|891 at row 590, 885|894 at row 596), and its right half is clean:
    # rebuild the left half from it, then fill the rest of the streak from its dark surroundings.
    ys = np.arange(583, 600)
    for x in range(880, 890):
        out[ys, x] = orig[ys, 1779 - x]
    import cv2
    zone = np.zeros((H, W), bool)
    zone[574:595, 866:890] = True
    zone[583:600, 880:890] = False  # rebuilt above
    lum = orig.mean(axis=2)
    streak = zone & (lum > 9)
    streak = np.asarray(Image.fromarray((streak * 255).astype("uint8")).filter(ImageFilter.MaxFilter(3))) > 0
    streak &= zone
    tmp = np.clip(np.rint(out), 0, 255).astype("uint8")
    filled = cv2.inpaint(tmp, (streak * 255).astype("uint8"), 5, cv2.INPAINT_TELEA).astype(float)
    out[streak] = filled[streak]
    print("AUTOMATIC streak: %d px" % streak.sum())

    # ---- 3. GENEVE shadow band ----
    band = Image.new("L", (W, H), 0)
    ImageDraw.Draw(band).line([(779, 372), (934, 454)], fill=255, width=30)
    band = np.asarray(band) > 0
    band &= np.hypot(xx - CX, yy - CY) > 40
    # Keep clear of the lettering above.
    band &= yy > 360
    a3 = feather(band, 5.0)
    sel = a3 > 0
    out[sel] = blend(out[sel][None], polar_sample(orig, xx[sel], yy[sel], dtheta_deg=-19)[None], a3[sel][None])[0]
    print("GENEVE band: %d px" % band.sum())

    # ---- 4. Centre: old pin and hand roots ----
    r = np.hypot(xx - CX, yy - CY)
    core = r < 35
    a4 = np.clip((38.0 - r) / 5.0, 0, 1)
    sel = a4 > 0
    out[sel] = blend(out[sel][None], polar_sample(orig, xx[sel], yy[sel], dr=42)[None], a4[sel][None])[0]
    print("centre: %d px" % core.sum())

    result = np.clip(np.rint(out), 0, 255).astype("uint8")
    changed = np.any(result != orig.astype("uint8"), axis=2)
    print("changed pixels: %d (%.3f%%)" % (changed.sum(), 100 * changed.mean()))
    Image.fromarray(result).save(dst_path, optimize=True)

    if debug:
        def crop_pair(box, name, z):
            a = Image.fromarray(orig.astype("uint8")).crop(box)
            b = Image.fromarray(result).crop(box)
            w, h = a.size
            pair = Image.new("RGB", (w * 2 * z + 6, h * z))
            pair.paste(a.resize((w * z, h * z), Image.NEAREST), (0, 0))
            pair.paste(b.resize((w * z, h * z), Image.NEAREST), (w * z + 6, 0))
            pair.save("%s/%s" % (debug, name))
        crop_pair((1120, 310, 1270, 410), "fix_2oclock.png", 3)
        crop_pair((845, 560, 935, 605), "fix_automatic.png", 4)
        crop_pair((740, 340, 960, 470), "fix_geneve.png", 2)
        crop_pair((905, 442, 1006, 542), "fix_centre.png", 3)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
