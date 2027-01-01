#!/usr/bin/env python3
"""Compare two aligned images size by size: how strong is the detail in each, and does it sit in the same place?

  python bands.py target.png render.png --mm-per-px 0.12 [--mask m.png] [--sheet side.png] [--json out.json]

ratio  render strength / target strength. Below 1 your render is too smooth at that size, above 1 too busy.
match  correlation, -1 to 1. Near 0 with a ratio near 1 means "right strength, different pattern".
dir    main direction of the detail in degrees (0 = horizontal, 90 = vertical); blank when there is none.
"""
import argparse, io, json, sys
import numpy as np
from PIL import Image, ImageCms, ImageOps

FWHM = 2.355  # a blob of blur radius s is about 2.355 s wide


def stop(msg):
    print(f"STOP: {msg}", file=sys.stderr)
    sys.exit(2)


def load(path):
    """-> sRGB floats (h, w, 3) in 0..1 and a 0..1 mask taken from the alpha channel."""
    try:
        im = ImageOps.exif_transpose(Image.open(path))
    except (OSError, ValueError) as e:
        stop(f"cannot read image {path}: {e}")
    alpha = np.asarray(im.convert("RGBA"), np.float32)[..., 3] / 255
    if im.info.get("icc_profile"):  # phone photos are often Display P3
        try:
            src = ImageCms.ImageCmsProfile(io.BytesIO(im.info["icc_profile"]))
            im = ImageCms.profileToProfile(im.convert("RGB"), src, ImageCms.createProfile("sRGB"), outputMode="RGB")
        except ImageCms.PyCMSError:
            print(f"note: unreadable colour profile in {path}, read as sRGB", file=sys.stderr)
    return np.asarray(im.convert("RGB"), np.float32) / 255, alpha


def save(path, rgb, mask=None):
    a = np.uint8(np.clip(rgb, 0, 1) * 255 + .5)
    if mask is not None:
        a = np.dstack([a, np.uint8(np.clip(mask, 0, 1) * 255 + .5)])
    Image.fromarray(a).save(path)


M = np.array([[.4124564, .3575761, .1804375], [.2126729, .7151522, .0721750], [.0193339, .1191920, .9503041]])
WHITE = M.sum(1)


def lab(rgb):
    lin = np.where(rgb > .04045, ((rgb + .055) / 1.055) ** 2.4, rgb / 12.92)
    t = lin @ M.T / WHITE
    f = np.where(t > 216 / 24389, np.cbrt(t), (t * 24389 / 27 + 16) / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1).astype(np.float32)


def rgb(lab_):
    y = (lab_[..., 0] + 16) / 116
    f = np.stack([y + lab_[..., 1] / 500, y, y - lab_[..., 2] / 200], -1)
    t = np.where(f > 6 / 29, f ** 3, (116 * f - 16) * 27 / 24389)
    lin = np.clip((t * WHITE) @ np.linalg.inv(M).T, 0, 1)
    return np.where(lin > .0031308, 1.055 * lin ** (1 / 2.4) - .055, lin * 12.92).astype(np.float32)


def fast(n):
    """Next size the FFT likes (2^a 3^b 5^c)."""
    while True:
        k = n
        for f in (2, 3, 5):
            while k % f == 0:
                k //= f
        if k == 1:
            return n
        n += 1


def blur(x, s, m=None):
    """Gaussian blur; with a mask, only masked-in pixels contribute."""
    if m is not None:
        return blur(x * m, s) / (blur(m, s) + 1e-4)
    p = min(int(3 * s) + 2, min(x.shape) - 1)
    q = np.pad(x, p, "symmetric")
    size = [fast(v) for v in q.shape]
    fy, fx = np.fft.fftfreq(size[0])[:, None], np.fft.rfftfreq(size[1])[None]
    gain = np.exp(-2 * (np.pi * s) ** 2 * (fx * fx + fy * fy)).astype(np.float32)
    out = np.fft.irfft2(np.fft.rfft2(q, size) * gain, size)
    return out[p:p + x.shape[0], p:p + x.shape[1]].astype(np.float32)


def split(x, m, sigmas):
    low = [x] + [blur(x, s, m) for s in sigmas]
    return [(a - b) * m for a, b in zip(low, low[1:])]


def direction(d, m):
    gy, gx = np.gradient(d)
    a, b, c = (gx * gx * m).sum(), (gy * gy * m).sum(), (gx * gy * m).sum()
    if np.hypot(a - b, 2 * c) < .25 * (a + b + 1e-9):
        return None
    return round(float((90 - np.degrees(.5 * np.arctan2(2 * c, a - b))) % 180))  # image y points down


def delta_e(p, q):
    """CIEDE2000."""
    (L1, a1, b1), (L2, a2, b2) = np.moveaxis(np.float64(p), -1, 0), np.moveaxis(np.float64(q), -1, 0)
    c7 = ((np.hypot(a1, b1) + np.hypot(a2, b2)) / 2) ** 7
    g = 1.5 - .5 * np.sqrt(c7 / (c7 + 25 ** 7))
    a1, a2 = a1 * g, a2 * g
    C1, C2 = np.hypot(a1, b1), np.hypot(a2, b2)
    h1, h2 = np.degrees(np.arctan2(b1, a1)) % 360, np.degrees(np.arctan2(b2, a2)) % 360
    dh = (h2 - h1 + 180) % 360 - 180
    dH = 2 * np.sqrt(C1 * C2) * np.sin(np.radians(dh / 2))
    L, C, h = (L1 + L2) / 2, (C1 + C2) / 2, h1 + dh / 2
    cos = lambda x: np.cos(np.radians(x))
    T = 1 - .17 * cos(h - 30) + .24 * cos(2 * h) + .32 * cos(3 * h + 6) - .2 * cos(4 * h - 63)
    SL, SC, SH = 1 + .015 * (L - 50) ** 2 / np.sqrt(20 + (L - 50) ** 2), 1 + .045 * C, 1 + .015 * C * T
    RT = -2 * np.sqrt(C ** 7 / (C ** 7 + 25 ** 7)) * np.sin(np.radians(60 * np.exp(-((h % 360 - 275) / 25) ** 2)))
    x, y = (C2 - C1) / SC, dH / SH
    return np.sqrt(((L2 - L1) / SL) ** 2 + x * x + y * y + RT * x * y)


def shift_check(A, B, m):
    """Stop when the same pattern is present in both images but moved."""
    a, b = (blur(x, 1, m) - blur(x, 8, m) for x in (A, B))
    a, b = a * m, b * m
    n = np.sqrt((a * a).sum() * (b * b).sum()) + 1e-9
    c = np.fft.irfft2(np.fft.rfft2(a) * np.conj(np.fft.rfft2(b)), a.shape) / n
    y, x = np.unravel_index(c.argmax(), c.shape)
    dy, dx = ((v + s // 2) % s - s // 2 for v, s in zip((y, x), c.shape))
    if c.max() > .3 and c.max() > 1.3 * c[0, 0] and np.hypot(dx, dy) > 1.5:
        stop(f"not aligned: the render has to move by ({dx}, {dy}) px to match the target. Run align.py first.")


def measure(A, B, m, mm, sigmas=(1, 2, 4, 8, 16)):
    """A, B: Lab images of the target and the render, same frame. -> dict"""
    sigmas = [s for s in sigmas if s < min(m.shape) / 6]
    rows, w, lo = [], m.sum(), 0
    for s, a, b in zip(sigmas, split(A[..., 0], m, sigmas), split(B[..., 0], m, sigmas)):
        a, b = a - a.sum() / w * m, b - b.sum() / w * m
        sa, sb = np.sqrt((a * a).sum() / w), np.sqrt((b * b).sum() / w)
        rows.append(dict(width_mm=[round(lo, 3), round(FWHM * s * mm, 3)], target=round(float(sa), 3), render=round(float(sb), 3),
                         ratio=round(float(sb / (sa + 1e-6)), 3), match=round(float((a * b).sum() / w / (sa * sb + 1e-6)), 3),
                         dir_target=direction(a, m), dir_render=direction(b, m)))
        lo = FWHM * s * mm
    broad = [np.stack([blur(x[..., i], sigmas[-1], m) for i in range(3)], -1) for x in (A, B)]
    d = delta_e(*broad)
    return dict(mm_per_px=mm, bands=rows, colour_delta_e=round(float((d * m).sum() / w), 2),
                mean_lab_difference=[round(float(((B - A)[..., i] * m).sum() / w), 2) for i in range(3)])


def show(r):
    print(f"{'detail width, mm':>18} {'target L*':>10} {'render L*':>10} {'ratio':>6} {'match':>6}  dir")
    for b in r["bands"]:
        d = [("-" if v is None else str(v)) for v in (b["dir_target"], b["dir_render"])]
        print(f"{b['width_mm'][0]:>8.2f} - {b['width_mm'][1]:<7.2f} {b['target']:>10.2f} {b['render']:>10.2f} "
              f"{b['ratio']:>6.2f} {b['match']:>6.2f}  {d[0]} / {d[1]}")
    print(f"broad colour: dE00 {r['colour_delta_e']}; render minus target L* a* b* = {r['mean_lab_difference']}")


def positive(v):
    v = float(v)
    if not v > 0:
        raise argparse.ArgumentTypeError("must be greater than 0")
    return v


def pair(target, render, mask=None):
    """Load two images of one frame. -> Lab, Lab, shared mask"""
    (a, ma), (b, mb) = load(target), load(render)
    if a.shape != b.shape:
        stop(f"sizes differ: target {a.shape[1]}x{a.shape[0]}, render {b.shape[1]}x{b.shape[0]}. Run align.py first.")
    m = ma * mb
    if mask:
        k = load(mask)[0][..., 0]
        if k.shape != m.shape:
            stop("the mask must have the same size as the images")
        m = m * k
    if m.sum() < 4096:
        stop("the usable area is almost empty (check the mask and the alpha channel)")
    A, B = lab(a), lab(b)
    shift_check(A[..., 0], B[..., 0], m)
    return A, B, m


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("target"), p.add_argument("render")
    p.add_argument("--mm-per-px", type=positive, required=True, help="real size of one pixel; photograph a ruler, do not guess")
    p.add_argument("--mask", help="white = measure here")
    p.add_argument("--widths", help="band limits in mm, e.g. 0.3,0.6,1.2,2.4 (default: doubling from about 2.4 px)")
    p.add_argument("--sheet", help="write target | render | difference x4")
    p.add_argument("--json", help="write the numbers")
    o = p.parse_args()
    A, B, m = pair(o.target, o.render, o.mask)
    sig = [float(v) / FWHM / o.mm_per_px for v in o.widths.split(",")] if o.widths else (1, 2, 4, 8, 16)
    if min(sig) < .4 or list(sig) != sorted(set(sig)):
        stop("--widths must rise and start at 1 pixel or more")
    r = measure(A, B, m, o.mm_per_px, sig)
    show(r)
    if o.json:
        json.dump(r, open(o.json, "w"), indent=1)
    if o.sheet:
        d = np.zeros_like(A)
        d[..., 0] = np.clip(50 + 4 * ((B - A)[..., 0] - r["mean_lab_difference"][0]), 0, 100) * m
        save(o.sheet, np.hstack([rgb(A) * m[..., None], rgb(B) * m[..., None], rgb(d)]))


if __name__ == "__main__":
    main()
