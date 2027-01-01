#!/usr/bin/env python3
"""Lay a target photo over your own render: shift, rotation and scale only.

  python align.py render.png photo.jpg --out target.png [--mask m.png]

The render is the fixed frame. The output has the render's size; pixels the photo does not cover are
transparent, and the other scripts skip them. If the two images do not agree afterwards (wrong picture,
another viewpoint, another lens) the script stops with exit code 2 and writes nothing.
"""
import argparse
import numpy as np
from PIL import Image
from bands import blur, lab, load, save, stop


def flat(L, m):
    """Local contrast normalisation, so that lighting and colour do not matter."""
    s = max(L.shape) / 25
    d = blur(L, 1, m) - blur(L, s, m)
    return d / (np.sqrt(np.maximum(blur(d * d, s, m), 0)) + 1.5) * m


def warp(x, A, shape, how=Image.Resampling.BICUBIC):
    """A (2x3) maps output pixel centres to input pixel centres."""
    c = A[:, 2] + .5 - A[:, :2] @ [.5, .5]  # Pillow counts from pixel corners
    return np.asarray(Image.fromarray(x).transform(shape[::-1], Image.Transform.AFFINE, (*A[0, :2], c[0], *A[1, :2], c[1]), how))


def matrix(s, deg, tx, ty, shape):
    """Rotation and scale around the image centre."""
    a, b = s * np.cos(np.radians(deg)), s * np.sin(np.radians(deg))
    c = (np.array(shape[::-1]) - 1) / 2
    R = np.array([[a, -b], [b, a]])
    return np.column_stack([R, c + [tx, ty] - R @ c])


def small(x, w):
    k = w / max(x.shape)
    return x if k >= 1 else np.asarray(Image.fromarray(x).resize([max(8, round(v * k)) for v in x.shape[::-1]], Image.Resampling.BOX))


def coarse(a, b, turn=True, keep=6):
    """Try every angle and scale on thumbnails; the shift comes from one FFT each."""
    h, w = a.shape
    taper = np.outer(np.hanning(h + 2)[1:-1], np.hanning(w + 2)[1:-1]) ** .25
    a = (a * taper).astype(np.float32)
    Fa, na, found = np.conj(np.fft.rfft2(a, (2 * h, 2 * w))), np.sqrt((a * a).sum()), []
    for s in 1.025 ** np.arange(-14, 15):
        for deg in np.arange(-20, 20.1, 1.25) if turn else [0]:
            q = warp(b, matrix(s, deg, 0, 0, a.shape), a.shape, Image.Resampling.BILINEAR)
            c = np.fft.irfft2(np.fft.rfft2(q, (2 * h, 2 * w)) * Fa, (2 * h, 2 * w))
            y, x = np.unravel_index(c.argmax(), c.shape)
            t = np.array([(x + w) % (2 * w) - w, (y + h) % (2 * h) - h])  # shift inside the warped image
            r, i = np.radians(deg), s * t
            found.append((c[y, x] / (na * np.sqrt((q * q).sum()) + 1e-6), s, deg,
                          (i[0] * np.cos(r) - i[1] * np.sin(r)) / w, (i[0] * np.sin(r) + i[1] * np.cos(r)) / w))
    return sorted(found, reverse=True)[:keep]


def cover(m_p, A, shape):
    """Render pixels that the photo really covers."""
    return np.float32(warp(m_p, A, shape, Image.Resampling.BILINEAR) > .99)


def refine(a, b, m_r, m_p, A, turn=True, rounds=25):
    """Gauss-Newton on four numbers, with weights that ignore pixels that will never agree."""
    h, w = a.shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    x, y, A = (x - w / 2) / w, (y - h / 2) / w, A.copy()
    for _ in range(rounds):
        q, m = warp(b, A, a.shape), m_r * cover(m_p, A, a.shape)
        if m.sum() < .2 * m_r.sum():
            return 0, A
        gy, gx = np.gradient(q)
        g = (a * q * m).sum() / ((q * q * m).sum() + 1e-6)
        r = a - g * q
        k = m / (1 + (r / (1.5 * np.median(np.abs(r[m > .5])) + 1e-3)) ** 2)
        # d(output shift, turn, stretch), expressed in the output frame
        ux, uy = gx * A[0, 0] + gy * A[1, 0], gx * A[0, 1] + gy * A[1, 1]
        J = np.stack([v.ravel() for v in (ux, uy, ux * x + uy * y, -ux * y + uy * x)]) * g
        p = np.linalg.solve((J * k.ravel()) @ J.T + 1e-3 * np.eye(4), (J * k.ravel()) @ r.ravel()) * [1, 1, 1, turn]
        D = np.array([[1 + p[2] / w, -p[3] / w], [p[3] / w, 1 + p[2] / w]])
        c = np.array([w / 2, h / 2])
        A = np.column_stack([A[:, :2] @ D, A[:, :2] @ (c - D @ c + p[:2]) + A[:, 2]])
        if np.abs(p).max() < .01:
            break
    q, m = warp(b, A, a.shape), m_r * cover(m_p, A, a.shape)
    return (a * q * m).sum() / np.sqrt((a * a * m).sum() * (q * q * m).sum() + 1e-6), A


def looks_round(a, m):
    """How little the render changes under its least visible move (0 = a move nobody could see, like turning a plain ball)."""
    h, w = a.shape
    y, x = np.mgrid[0:h, 0:w] / w - np.array([h / w, 1]).reshape(2, 1, 1) / 2
    gy, gx = np.gradient(blur(a, 2))
    J = np.stack([(v * m).ravel() for v in (gx, gy, (gx * x + gy * y) * 3.5, (gy * x - gx * y) * 3.5)])
    e = np.linalg.eigvalsh(J @ J.T)
    return e[0] / e[-1]


def leftovers(a, q, m):
    """Tile by tile: how far does the photo still sit from the render? -> distances of tiles that agree, tiles tried"""
    n, d, tried = max(32, max(a.shape) // 9), [], 0
    win = np.outer(np.hanning(n), np.hanning(n))
    busy = np.sqrt((a * a * m).sum() / m.sum())
    for y in range(0, a.shape[0] - n + 1, n // 2):
        for x in range(0, a.shape[1] - n + 1, n // 2):
            s = np.s_[y:y + n, x:x + n]
            if m[s].mean() < .9 or a[s].std() < .5 * busy:
                continue
            tried += 1
            u, v = ((z[s] - z[s].mean()) * win for z in (a, q))
            c = np.fft.irfft2(np.fft.rfft2(v) * np.conj(np.fft.rfft2(u)), u.shape) / (np.sqrt((u * u).sum() * (v * v).sum()) + 1e-6)
            j, i = np.unravel_index(c.argmax(), c.shape)
            if c[0, 0] > .95 * c.max() > .28:  # a straight edge may slide along itself
                d.append(0)
            elif c.max() > .3:
                d.append(np.hypot(*((k + n // 2) % n - n // 2 for k in (j, i))))
    return np.array(d), tried


def align(render, photo, m_r, m_p, turn=True):
    """L* images -> (score, 2x3 matrix from render pixels to photo pixels, leftover p50, p90, share of tiles that agree)"""
    a, b, best = flat(render, m_r), flat(photo, m_p), []
    if turn and looks_round(small(a, 512), small(m_r, 512)) < .02:
        stop("the render looks the same when it is turned, so the rotation cannot be measured. "
             "Give it a mark or some texture, or pass --no-turn if the camera did not roll.")
    ta, tb = small(a, 128), small(b, 128)
    if ta.shape != tb.shape:
        stop("align() expects both images in one size")
    for _, s, deg, tx, ty in coarse(ta, tb, turn):
        k = small(a, 256)
        A = matrix(s, deg, tx * k.shape[1], ty * k.shape[1], k.shape)
        best.append(refine(k, small(b, 256), small(m_r, 256), small(m_p, 256), A, turn))
    A, w0 = max(best, key=lambda t: t[0])[1], small(a, 256).shape[1]
    for size in (512, 1024, max(a.shape)):
        k = small(a, size)
        z = k.shape[1] / w0
        A[:, 2] = z * (A[:, 2] + .5 - A[:, :2] @ [.5, .5]) + A[:, :2] @ [.5, .5] - .5
        score, A = refine(k, small(b, size), small(m_r, size), small(m_p, size), A, turn, 12)
        w0 = k.shape[1]
        if size >= max(a.shape):
            break
    q = warp(b, A, a.shape)
    d, tried = leftovers(a, q, m_r * cover(m_p, A, a.shape))
    share = np.mean(d < 4) * len(d) / tried if len(d) else 0
    return score, A, *(np.percentile(d, [50, 90]) if len(d) else (99, 99)), share


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("render"), p.add_argument("photo")
    p.add_argument("--out", required=True, help="aligned target, PNG")
    p.add_argument("--mask", help="white = use this part of the render (leave the background out)")
    p.add_argument("--max-left", type=float, default=2.5, help="stop when a tenth of the tiles is further off than this, px (default 2.5)")
    p.add_argument("--no-turn", action="store_true", help="the camera did not roll: measure shift and scale only")
    p.add_argument("--force", action="store_true", help="write the output even when the check fails")
    o = p.parse_args()
    (r, m_r), (f, m_f) = load(o.render), load(o.photo)
    if min(r.shape[:2]) < 128:
        stop("the render is too small to align; use at least 128 px")
    if o.mask:
        k = load(o.mask)[0][..., 0]
        if k.shape != m_r.shape:
            stop("the mask must have the render's size")
        m_r = m_r * k
    if m_r.sum() < 4096:
        stop("the mask leaves almost nothing to align")
    h, w = r.shape[:2]
    if abs(np.log(f.shape[1] / f.shape[0] * h / w)) > .02:
        print("note: the photo has another shape than the render; it is scaled to the same width")
    z = f.shape[1] / w  # bring the photo to the render's width, padded or cut to its height
    fit = lambda x: np.asarray(Image.fromarray(x).resize((w, max(1, round(x.shape[0] / z))), Image.Resampling.LANCZOS))
    pad = lambda x: np.pad(x[:h], ((0, max(0, h - x.shape[0])), (0, 0)))
    ch, mask = [pad(fit(f[..., i])) for i in range(3)], pad(fit(m_f))
    score, A, p50, p90, share = align(lab(r)[..., 0], lab(np.stack(ch, -1))[..., 0], m_r, mask, not o.no_turn)
    s = 1 / np.hypot(A[0, 0], A[1, 0])
    print(f"photo -> render: scale {s:.4f}, rotation {np.degrees(np.arctan2(A[1, 0], A[0, 0])):+.2f} deg counter-clockwise, "
          f"shift {-A[0, 2] * s:+.1f}, {-A[1, 2] * s:+.1f} px")
    print(f"left over: median {p50:.1f} px, 90% {p90:.1f} px; {share:.0%} of the textured tiles agree; correlation {score:.2f}")
    if (p90 > o.max_left or share < .4) and not o.force:
        stop("the images do not line up. This tool fixes shift, rotation and scale only, not another viewpoint or lens. "
             "Same camera? Same object? A background that needs --mask? Nothing was written.")
    save(o.out, np.stack([warp(c, A, (h, w)) for c in ch], -1), cover(mask, A, (h, w)))
    print("wrote", o.out)


if __name__ == "__main__":
    main()
