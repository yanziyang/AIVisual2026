#!/usr/bin/env python3
"""Does the photo sit on the model's own frame? Moves and scales it, then compares the outlines, and looks for surface that
was left as plain as the drawing.

  python check.py shots/ right [--photo shots/right_photo.png]
Writes <view>_target.png (the photo on the render's pixels) when it fits. Exit code 2 when it does not.
"""
import argparse
import numpy as np
from PIL import Image
from align import align, cover, warp
from bands import blur, delta_e, lab, load, save, stop
from shots import Shots


def outline(m, L, on, reach):
    """Walk across the model's outline and find where the photo's outline is. What is object and what is backdrop is learned
    at every point from the colours just inside and just outside, so gradients and shadows on the backdrop do no harm.
    -> points (x, y), outward normals, offset in px (+ = the photo is larger there, nan = no clear edge)"""
    s = blur(m, 2.5)
    gy, gx = np.gradient(s)
    p = np.pad(m > .5, 1)
    edge = p[1:-1, 1:-1] & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
    edge[:2], edge[-2:], edge[:, :2], edge[:, -2:] = 0, 0, 0, 0
    y, x = np.nonzero(edge)
    n = -np.stack([gx[y, x], gy[y, x]], -1)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    t = np.arange(-reach - 6, reach + 6.25, .5)
    q = np.stack([x, y], -1)[:, None] + n[:, None] * t[None, :, None]
    v, ok = sample(L, q[..., 0], q[..., 1]), sample(on, q[..., 0], q[..., 1]).min(1) > .9
    back, W = np.median(v[:, -12:], 1)[:, None], 5
    run = np.cumsum(np.pad(v, ((0, 0), (1, 0), (0, 0))), 1)
    mean = (run[:, W:] - run[:, :-W]) / W  # mean of W steps starting at i
    step = np.linalg.norm(mean[:, :-W] - mean[:, W:], axis=-1)  # jump between i + W - 1 and i + W
    far = np.linalg.norm(mean[:, W:] - back, axis=-1)  # what follows the edge has to look like backdrop
    where = t[W - 1:W - 1 + step.shape[1]] + .25
    own = sample(m, q[..., 0], q[..., 1]) > .5  # stay between the model's own edges: do not jump over a gap or a thin part
    wrong = np.where(t > 1.6, own, np.where(t < -1.6, ~own, False))
    mid = np.searchsorted(t, 0)
    clear = np.concatenate([np.logical_or.accumulate(wrong[:, mid::-1], 1)[:, ::-1], np.logical_or.accumulate(wrong[:, mid + 1:], 1)], 1)
    k = step * ~clear[:, W:W + step.shape[1]] * np.exp(-(where / reach) ** 2) * np.exp(-(far / (.5 * step + 2)) ** 2) * (np.abs(where) < reach)
    i, j = np.arange(len(k)), np.clip(k.argmax(1), 1, k.shape[1] - 2)
    l, c, r = k[i, j - 1], k[i, j], k[i, j + 1]
    best = where[j] + .25 * (r - l) / np.maximum(2 * c - l - r, 1e-6) - .5  # the mask's last pixel centre lies half a pixel inside
    return np.stack([x, y], -1), n, np.where(ok & (step[i, j] > 3.5), best, np.nan)


def sample(a, x, y):
    """Bilinear."""
    h, w = a.shape[:2]
    x, y = np.clip(x, 0, w - 1.001), np.clip(y, 0, h - 1.001)
    i, j = x.astype(int), y.astype(int)
    f, g = x - i, y - j
    if a.ndim == 3:
        f, g = f[..., None], g[..., None]
    return (a[j, i] * (1 - f) + a[j, i + 1] * f) * (1 - g) + (a[j + 1, i] * (1 - f) + a[j + 1, i + 1] * f) * g


def bare(shots, view, image):
    """Share of the surface that still looks like the plain drawing (generators like to leave what they were not told about).
    Only places where the drawing itself is smooth can tell; "bare" = next to no detail, or far less than the rest of the same part."""
    detail = lambda a: (lambda L: np.abs(blur(L, 1) - blur(L, 5)))(lab(np.clip(a, 0, 1))[..., 0])
    m, part, n = shots.mask(view), shots.part(view), max(16, shots.mask(view).shape[1] // 32)
    plain = np.float32((blur(m, 4) > .98) & (blur(np.float32(detail(shots.image(view, "beauty")[0]) > 1), 3) < .05))
    tiles = lambda x: np.add.reduceat(np.add.reduceat(x, np.arange(0, x.shape[0], n), 0), np.arange(0, x.shape[1], n), 1)
    d, left, all_ = detail(image), 0., 0.
    for p in shots.solid():
        own = plain * (part == p)
        a = tiles(own)
        ok = a > .3 * n * n
        if ok.sum() < 6:
            continue
        q = tiles(d * own)[ok] / a[ok]
        left, all_ = left + a[ok][q < max(.06, .2 * np.percentile(q, 75))].sum(), all_ + a[ok].sum()
    return left / max(all_, 1)


def snap(img, on, pts, n, d, limit):
    """Pull the photo's edges onto the model's, a few pixels at most: a generator draws a buckle a little too thin or a corner a little
    too round. The pull is strongest at the edge and fades within a few edge widths. -> image, mask, what is left"""
    h, w = img.shape[:2]
    ok = np.isfinite(d)
    e, L = np.where(ok, d, 0), lab(np.clip(img, 0, 1))
    at = lambda t: sample(L, pts[:, 0] + n[:, 0] * t, pts[:, 1] + n[:, 1] * t)
    ok &= (e < 1.2) | (np.linalg.norm(at(np.maximum(e - 1.5, .5)) - at(np.full(len(e), -4.)), axis=-1) < 14)  # farther out it must still be the object, not the shadow it throws on the floor
    grid = lambda v: np.bincount(pts[:, 1] * w + pts[:, 0], v, h * w).reshape(h, w).astype(np.float32)
    for _ in range(2):  # a single point that disagrees with its neighbours saw a scratch or a shadow
        near = blur(grid(np.where(ok, d, 0)), 7) / (blur(grid(ok * 1.), 7) + 1e-6)
        ok = ok & (np.abs(d - near[pts[:, 1], pts[:, 0]]) < 2.5)
    move, sure = np.zeros((h, w, 2), np.float32), np.zeros((h, w), np.float32)
    e = np.where(ok, np.clip(d, -limit, limit), 0)
    for s in (4, 12, 30):  # thin parts need the narrow one
        k = blur(grid(ok * 1.), s)
        v = np.stack([blur(grid(e * n[:, i] * ok), s) for i in (0, 1)], -1) / (k[..., None] + 1e-6)
        a = np.clip(k * s * 2, 0, 1) * (1 - sure)
        move, sure = move + v * a[..., None] * (1 if s < 30 else .5), sure + a
    Y, X = np.mgrid[0:h, 0:w]
    x, y = X + move[..., 0], Y + move[..., 1]
    return sample(img, x, y), sample(on, x, y), move


blur3 = lambda a, s: np.stack([blur(np.float32(a[..., i]), s) for i in range(3)], -1)


def fit_photo(shots, view, photo, turn=False, fixed=False, base="beauty"):
    """-> dict with the verdict, the photo on the render's frame and its mask. base: what it has to lie on, the drawing or the photo of the first look"""
    (b, _), m, (f, fm) = shots.image(view, base), shots.mask(view), load(photo)
    h, w = m.shape
    size = lambda x: np.asarray(Image.fromarray(x).resize((w, h), Image.Resampling.LANCZOS if f.shape[1] > w else Image.Resampling.BICUBIC))
    shape = f.shape[1] / f.shape[0] / (w / h)
    if abs(np.log(shape)) > .12:
        return dict(ok=False, why=f"the picture has another shape ({f.shape[1]}x{f.shape[0]})", view=view)
    ch, near = [size(f[..., i]) for i in range(3)], np.float32(blur(m, max(h, w) / 90) > .02)
    fm = size(fm)
    A, share = np.eye(3)[:2], 1.
    if not fixed:
        _, A, _, _, share = align(lab(b)[..., 0], lab(np.clip(np.stack(ch, -1), 0, 1))[..., 0], near, fm, turn)
    focus = shots.focus(view)  # a close view has no outline against the backdrop, but the small part has one against its surroundings
    m = m if focus is None else focus
    span = max(np.ptp(np.nonzero(m.any(0))[0]), np.ptp(np.nonzero(m.any(1))[0]))
    best = None
    for B in [A] if focus is None or fixed else [np.eye(3)[:2], A]:  # new detail everywhere in a close view can mislead align()
        out = np.clip(np.stack([warp(c, B, (h, w)) for c in ch], -1), 0, 1)
        on = cover(fm, B, (h, w))
        pts, n, d = outline(m, lab(out), on, max(8, .025 * span))
        near_ = np.abs(d) < max(3, .008 * span)
        if best is None or near_.mean() > best[0] + .03:
            best = near_.mean(), B, out, on, pts, n, d, near_
    _, A, out, on, pts, n, d, near_ = best
    s = 1 / np.hypot(A[0, 0], A[1, 0])
    r = dict(view=view, scale=round(float(s), 4), shift=[round(float(q), 1) for q in np.array([w / 2, h / 2]) - A[:, :2] @ [w / 2, h / 2] - A[:, 2]], outline=round(float(near_.mean()), 3),
             median_px=round(float(np.nanmedian(np.abs(d))), 2) if np.isfinite(d).any() else None, tiles=round(float(share), 2), image=out, mask=on, points=pts, normals=n, offset=d)
    r["bare"] = round(float(bare(shots, view, out)), 3)
    # nearly everywhere right, or two thirds right and the rest close by: a rounder corner, another handle. unwrap.py sorts out such rims
    sits = bool((r["outline"] >= .8 or r["outline"] >= .65 and (r["median_px"] or 9) <= (.0025 if focus is None else .006) * span) and abs(np.log(s)) < .12)
    r["sits"] = sits
    r["ok"] = sits and r["bare"] < .1
    if sits and not fixed:
        part, edges = shots.part(view), [(pts, n, d)]
        for p in np.unique(part[part > 0]):  # straps, knobs and panels have edges too
            own = np.float32(part == p)
            if own.sum() > 1500 and own.sum() < .98 * (part > 0).sum():
                edges.append(outline(own, lab(out), on, max(8, .025 * span)))
        r["image"], r["mask"], _ = snap(out, on, *(np.concatenate(q) for q in zip(*edges)), .02 * span)
    if base != "beauty":  # another look: did anything change at all?
        r["changed"] = round(float(np.percentile(delta_e(lab(blur3(out, 2)), lab(blur3(b, 2)))[m > .5], 90)), 1)
        r["ok"] = r["ok"] and r["changed"] > 5
    r["why"] = "" if r["ok"] else "it still shows the first look" if r.get("changed", 9) <= 5 and sits else f"{r['bare']:.0%} of the surface is still as plain as the drawing" if sits else f"only {near_.mean():.0%} of the outline is where the model has it" if abs(np.log(s)) < .12 else f"the object is {1 / s:.2f} times the model's size"
    return r


def verdict(r):
    if "outline" not in r:
        return f"{r['view']}: does not fit: {r['why']}"
    return (f"{r['view']}: {'fits' if r['ok'] else 'does not fit: ' + r['why']}; outline {r['outline']:.0%} within reach, median {r['median_px']} px, "
            f"scaled by {r['scale']}, moved by {r['shift'][0]}, {r['shift'][1]} px, inner tiles agree {r['tiles']:.0%}")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("shots"), p.add_argument("views", nargs="*", help="view names (default: all that have a photo)")
    p.add_argument("--photo", help="picture to check (one view only; default <view>_photo.* in the folder)")
    p.add_argument("--turn", action="store_true", help="the picture may be rotated too (your own camera, held by hand)")
    p.add_argument("--fixed", action="store_true", help="the picture has exactly the render's frame: compare only, do not move it")
    p.add_argument("--force", action="store_true", help="keep the picture even when it does not fit")
    p.add_argument("--variant", help="the photos show another look of the same object (see generate.py): <view>_<variant>_photo.*")
    o = p.parse_args()
    s, bad, tag, key = Shots(o.shots), 0, f"_{o.variant}" if o.variant else "", f"target_{o.variant}" if o.variant else "target"
    for v in o.views or list(s.views):
        if v not in s.views:
            stop(f"no view called {v}; there are {', '.join(s.views)}")
        f = o.photo or next((str(q) for q in s.dir.glob(f"{v}{tag}_photo.*")), None)
        if not f:
            continue
        r = fit_photo(s, v, f, o.turn, o.fixed, "target" if tag and s.path(v, "target") else "beauty")
        print(verdict(r))
        if r["ok"] or (o.force and "image" in r):
            save(s.dir / f"{v}{tag}_target.png", r["image"], r["mask"])
            s.views[v][key] = f"{v}{tag}_target.png"
        else:
            bad += 1
    s.save()
    if bad:
        stop(f"{bad} picture(s) do not fit the model")


if __name__ == "__main__":
    main()
