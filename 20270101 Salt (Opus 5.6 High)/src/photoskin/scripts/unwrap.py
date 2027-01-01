#!/usr/bin/env python3
"""Lay the photos of all views onto the model's surface and take the light out: one colour map in uv space.

  python unwrap.py shots/ --out maps                 colour, guessed roughness and guessed height as pictures
  python unwrap.py shots/ --out maps --as code       the same as one small text file, drawn by decoder/decode.js
  python unwrap.py shots/ --out maps2 --shot shots2  second round: shots2 = the model with the maps on, same cameras;
                                                     the colour that is still missing is paid back
  python unwrap.py shots/ --out maps_old --variant old --first maps
                                                     another look (generate.py --variant old), laid exactly on the first one,
                                                     with order.png: which places change first
  python unwrap.py shots/ --out mine --from beauty   the same for your own render, to compare the two with bands.py

Needs <view>_target.png from check.py / generate.py, and the uv and light frames. Slanted and edge pixels count little,
broad colour is averaged over all views, fine detail comes from the view that sees a spot best. What no view sees is
filled from a seen place of the same material.
"""
import argparse, json, pathlib
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from bands import FWHM, blur, delta_e, lab, load, measure, rgb, save, stop
from check import sample
from shots import Shots, png16, read_uv

SHARP = 2.5  # pixels of the smallest thing that a generated picture holds
linear = lambda v: np.where(v > .04045, ((v + .055) / 1.055) ** 2.4, v / 12.92)
encode = lambda v: np.where(v > .0031308, 1.055 * np.maximum(v, 0) ** (1 / 2.4) - .055, 12.92 * v)


def soft(x, s, m=None):
    """Blur of one or more channels, computed small when it is wide. With m only weighted places count."""
    if m is not None:
        q = soft(np.dstack([x * (m if x.ndim == 2 else m[..., None]), m]), s)
        q = q[..., :-1] / (q[..., -1:] + 1e-9 + 1e-4 * (m.max() > .5))
        return q[..., 0] if x.ndim == 2 else q
    f, h, w = 1, *x.shape[:2]
    while s / f > 4 and h % (2 * f) == 0 and w % (2 * f) == 0:
        f *= 2
    a = np.atleast_3d(x)
    if f > 1:
        a = a.reshape(h // f, f, w // f, f, -1).mean((1, 3))
    with ThreadPoolExecutor(4) as pool:
        a = np.stack(list(pool.map(lambda i: blur(np.float32(a[..., i]), max(s * s / f / f - .3 * (f > 1), .2) ** .5), range(a.shape[-1]))), -1)
        if f > 1:  # Pillow's bilinear is quick and smooth enough after a blur
            a = np.stack(list(pool.map(lambda i: np.asarray(Image.fromarray(a[..., i]).resize((w, h), Image.Resampling.BILINEAR)), range(a.shape[-1]))), -1)
    return a[..., 0] if x.ndim == 2 else a


def trace(uv, m, N, normal=None):
    """For every texel the place in the picture where it is seen. -> x, y (nan = not seen), px per texel (area), distance fade"""
    h, w = m.shape
    q = uv * N
    dx, dy = np.zeros((h, w, 2)), np.zeros((h, w, 2))
    dx[:, :-1], dy[:-1] = q[:, 1:] - q[:, :-1], q[1:] - q[:-1]
    step = np.maximum(np.abs(dx).max(-1), np.abs(dy).max(-1))
    typical = np.median(step[m])
    whole = m & np.roll(m, -1, 0) & np.roll(m, -1, 1) & np.roll(m, (-1, -1), (0, 1))
    diag = np.zeros((h, w))
    diag[:-1, :-1] = np.abs(q[1:, 1:] - q[:-1, :-1]).max(-1)
    if normal is None:
        whole &= np.maximum(step, diag) < 8 * typical
    else:  # a crease is the end of a face, a long step on one face is only a slanted view
        for by in ((0, -1), (-1, 0), (-1, -1)):
            whole &= (normal * np.roll(normal, by, (0, 1))).sum(-1) > .7
        whole &= np.maximum(step, diag) < 16 * typical
    whole[-1], whole[:, -1] = False, False
    area = np.abs(dx[..., 0] * dy[..., 1] - dx[..., 1] * dy[..., 0])
    rate = blur(np.float32(np.where(whole, 1 / np.maximum(area, 1e-3), 0)), 1.5, np.float32(whole))
    inner = np.float32(whole | (blur(np.float32(whole), 1) > .55))
    fade = np.clip((blur(inner, 2) - .55) / .4, 0, 1) * np.float32(blur(np.float32(m), 1.2) > .97)
    j, i = np.nonzero(whole)
    k = int(np.clip(np.ceil(1.7 * np.percentile(step[whole], 97)), 1, 7))
    A, B, C, D = q[j, i], q[j, i + 1], q[j + 1, i], q[j + 1, i + 1]
    n, sx, sy = np.zeros(N * N), np.zeros(N * N), np.zeros(N * N)
    for b in (np.arange(k) + .5) / k:
        for a in (np.arange(k) + .5) / k:
            p = (A * (1 - a) + B * a) * (1 - b) + (C * (1 - a) + D * a) * b
            t = np.clip(p[:, 1].astype(int), 0, N - 1) * N + np.clip(p[:, 0].astype(int), 0, N - 1)
            n += np.bincount(t, minlength=N * N)
            sx += np.bincount(t, i + a, N * N)
            sy += np.bincount(t, j + b, N * N)
    seen = n > 0
    x, y = (np.where(seen, v / np.maximum(n, 1), np.nan).reshape(N, N) for v in (sx, sy))
    return x, y, rate, fade


def each(f, items, at_once=4):
    """The same work for every view, a few at a time (numpy lets go of the lock)."""
    with ThreadPoolExecutor(at_once) as pool:
        return list(pool.map(f, items))


def reader(x, y, shape):
    """-> function that reads a picture of this shape at texel positions x, y (0 where nothing is seen)"""
    (h, w), N, t = shape, len(x), np.flatnonzero(np.isfinite(x))
    x, y = np.clip(x.ravel()[t], 0, w - 1.001), np.clip(y.ravel()[t], 0, h - 1.001)
    i, j = x.astype(np.int64), y.astype(np.int64)
    f, g, k = np.float32(x - i), np.float32(y - j), j * w + i

    def at(a):
        q = np.float32(a).reshape(h * w, -1)
        out = np.zeros((N * N, q.shape[1]), np.float32)
        for c in range(q.shape[1]):
            z = q[:, c]
            out[t, c] = (z.take(k) * (1 - f) + z.take(k + 1) * f) * (1 - g) + (z.take(k + w) * (1 - f) + z.take(k + w + 1) * f) * g
        return out.reshape((N, N) + a.shape[2:])
    return at


def spread(v, w, levels=99):
    """Fill places without weight smoothly from around them (pull down, push up)."""
    h, wd = w.shape
    if levels == 0 or min(h, wd) < 4 or h % 2 or wd % 2:
        return np.where(w[..., None] > 0, v, (v * w[..., None]).sum((0, 1)) / max(w.sum(), 1e-9))
    q = (w[::2, ::2], w[1::2, ::2], w[::2, 1::2], w[1::2, 1::2])
    p = (v[::2, ::2], v[1::2, ::2], v[::2, 1::2], v[1::2, 1::2])
    s = sum(q)
    c = spread(sum(a * b[..., None] for a, b in zip(p, q)) / np.maximum(s, 1e-9)[..., None], np.minimum(s, 1), levels - 1)
    up = np.repeat(np.repeat(c, 2, 0), 2, 1)
    up = (up + np.roll(up, 1, 0) + np.roll(up, 1, 1) + np.roll(up, (1, 1), (0, 1))) / 4
    k = np.clip(w, 0, 1)[..., None]
    return np.float32(v * k + up * (1 - k))


def drift(a, b, m, limit):
    """Small local shifts from picture b to guide a, smoothed. -> dx, dy per pixel (where to read b)"""
    n = max(48, max(a.shape) // 14)
    n += n % 2
    flat = lambda z: (lambda d: d / (np.sqrt(np.maximum(blur(d * d, n / 3, m), 0)) + 1.5) * m)(blur(z, 1.5, m) - blur(z, n / 4, m))
    a, b, win = flat(a), flat(b), np.outer(np.hanning(n), np.hanning(n))
    ys, xs = range(0, a.shape[0] - n + 1, n // 2), range(0, a.shape[1] - n + 1, n // 2)
    D, W = np.zeros((len(ys), len(xs), 2), np.float32), np.zeros((len(ys), len(xs)), np.float32)
    for j, y in enumerate(ys):
        for i, x in enumerate(xs):
            s = np.s_[y:y + n, x:x + n]
            if m[s].mean() < .3:
                continue
            u, v = ((z[s] - z[s].mean()) * win for z in (a, b))
            c = np.fft.fftshift(np.fft.irfft2(np.fft.rfft2(v) * np.conj(np.fft.rfft2(u)), u.shape)) / (np.sqrt((u * u).sum() * (v * v).sum()) + 1e-6)
            r, k = min(int(limit) + 1, n // 3), n // 2
            c = c[k - r:k + r + 1, k - r:k + r + 1]
            q, p = np.unravel_index(c.argmax(), c.shape)
            if c.max() > .35 and c[r, r] < .97 * c.max() and 0 < q < 2 * r and 0 < p < 2 * r:
                f = lambda l, o, h: .5 * (l - h) / (l - 2 * o + h - 1e-9)
                D[j, i] = p - r + f(c[q, p - 1], c[q, p], c[q, p + 1]), q - r + f(c[q - 1, p], c[q, p], c[q + 1, p])
            W[j, i] = max(0, c.max() - .2)
    if not W.any():
        return np.zeros(a.shape + (2,), np.float32)
    W2 = blur(W, .8) + .05
    D = np.stack([blur(D[..., i] * W, .8) / W2 for i in (0, 1)], -1)
    y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    d = sample(D, (x - n / 2) / (n // 2), (y - n / 2) / (n // 2))
    return np.clip(d, -limit, limit).astype(np.float32)


def basis(n, light):
    """Slow functions of the surface direction, and the light itself (corners may be less dark in the photo)."""
    x, y, z = np.moveaxis(n, -1, 0)
    return np.stack([np.log(np.maximum(light.mean(-1), .03)) + .3, x, y, z - 1, x * y, y * z, x * x - y * y, 3 * z * z - 3], -1)


def true_light(views, solid):
    """The photo's light is never quite the render's. Broad brightness that follows the direction of the surface, on one and the
    same material, is light: solve it per view, together with one colour per material. -> log light per view and channel"""
    P, L, C = sorted({p for v in views for p in np.unique(v["part"][v["use"]])}), 8, 9
    nv, r = len(views), np.random.default_rng(0)
    X, Y, W = [], [], []
    for i, v in enumerate(views):
        j = np.nonzero(v["use"].ravel())[0]
        j = r.choice(j, min(len(j), 15000), False)
        q = np.zeros((len(j), nv * C + len(P)))
        q[:, i * C] = 1
        q[:, i * C + 1:(i + 1) * C] = basis(v["normal"].reshape(-1, 3)[j], v["light"].reshape(-1, 3)[j])
        q[np.arange(len(j)), nv * C + np.searchsorted(P, v["part"].ravel()[j])] = 1
        X.append(q), Y.append(v["log"].reshape(-1, 3)[j]), W.append(np.ones(len(j)))
    X, Y, W = np.concatenate(X), np.concatenate(Y), np.concatenate(W)
    hold = np.r_[np.tile([.02] + [.003] + [.01] * (L - 1), nv), np.zeros(len(P))] * len(X) / nv + 1e-6  # small unless the pictures insist
    for _ in range(6):
        c = np.linalg.solve((X * W[:, None]).T @ X + np.diag(hold), (X * W[:, None]).T @ Y)
        e = np.abs(Y - X @ c).mean(1)
        W = 1 / (1 + (e / (1.5 * np.median(e) + 1e-3)) ** 2)
    return [c[i * C] + basis(v["normal"], v["light"]) @ c[i * C + 1:(i + 1) * C] for i, v in enumerate(views)]


def openness(light, normal, m):
    """How much of the light a pixel gets compared with others that face the same way; low in corners and gaps, where the
    render's light and the photo's light agree least."""
    k = light.mean(-1)
    if normal is None:
        return np.ones_like(k)
    b = (np.clip((normal + 1) * 3, 0, 5).astype(int) * [1, 6, 36]).sum(-1)
    best = np.full(216, 1e9)
    for i in np.unique(b[m]):
        v = k[m & (b == i)]
        best[i] = np.percentile(v, 90) if len(v) > 60 else k.max()
    q = np.clip((k / best[b] - .5) / .35, 0, 1)
    return np.float32(q * q * (3 - 2 * q) * m)


def grow(m, r):
    """The mask, r pixels wider on every side."""
    for a in (0, 1):
        c = np.cumsum(np.pad(np.moveaxis(m, a, 0).astype(np.int32), ((r + 1, r), (0, 0))), 0)
        m = np.moveaxis(c[2 * r + 1:] - c[:-2 * r - 1] > 0, 0, a)
    return m


def strangers(views, solid):
    """A generator never draws a small part to the pixel: a buckle sits 4 px further left, a strap end is wider. Near the border of a
    part, pixels that look like the part next door or like the backdrop belong to those; they would leave thin wrong lines
    around everything. -> per view a picture, 1 = keep"""
    look = [lab(np.clip(encode(np.exp(v["log"])), 0, 1)) for v in views]
    kinds, out = {}, []
    for p in solid:
        core = [L[~grow(~(v["use"] & (v["part"] == p)), 4)] for v, L in zip(views, look)]
        core = np.concatenate(core)
        if len(core) < 300:  # nothing but rims, a wire frame for example
            core = np.concatenate([L[v["use"] & (v["part"] == p)] for v, L in zip(views, look)])
        if len(core) > 50:
            kinds[p] = np.median(core, 0), np.maximum(1.5 * np.median(np.abs(core - np.median(core, 0)), 0), (6, 4, 4))
    score = lambda a, c, w: (((a - c) / w) ** 2).sum(-1) + 2 * np.log(w).sum(-1)
    for v, L in zip(views, look):
        r, bad = max(4, round(max(v["m"].shape) / 85)), np.zeros(v["m"].shape, bool)
        near = {q: grow(v["part"] == q, r) for q in kinds}
        scores = {q: score(L, *k) for q, k in kinds.items()}
        wide = np.array([5., 3., 3.])  # and the backdrop, which may have a shadow on it
        back = score(lab(np.clip(v["img"], 0, 1)), lab(np.clip(soft(v["img"], 8, np.float32(~v["m"])), 0, 1)), wide)
        edge = grow(~v["m"], r)
        for p, (c, w) in kinds.items():
            mine = v["use"] & (v["part"] == p)
            own = scores[p]
            rim = mine & grow(~v["m"] | ((v["part"] != p) & v["m"]), 2)  # on the border itself two colours are mixed
            bad |= rim & (own - 2 * np.log(w).sum() > 9)
            for q, (c2, w2) in kinds.items():
                if q != p:
                    d = scores[q]
                    bad |= mine & near[q] & (own - d > 6) & (d - 2 * np.log(w2).sum() < 9)
            bad |= mine & edge & (own - back > 6) & (back - 2 * np.log(wide).sum() < 9)
            for q in kinds:  # from afar: where much of such a rim is wrong the rest is no better, a ragged seam is worse than none
                band = mine & near[q]
                if q != p and v.get("focus") is None and (bad & band).any():
                    y, x = np.nonzero(bad & band)
                    z = np.s_[max(0, y.min() - 2 * r):y.max() + 2 * r, max(0, x.min() - 2 * r):x.max() + 2 * r]
                    bad[z] |= band[z] & (blur(np.float32(bad[z] & band[z]), r) > .22 * np.maximum(blur(np.float32(band[z]), r), 1e-3))
        out.append(np.clip(1 - 2.5 * blur(np.float32(bad), 1.5), 0, 1))
    return out


def collect(s, names, source, N, nudge=0., first=None):
    """Read the views, line them up with each other (or with the first look's map), take the light out."""
    solid = s.solid()

    def read(v):
        img, alpha = s.image(v, source)
        if img is None:
            return None
        (uv, m), light, part = s.uv(v), s.image(v, "light")[0], s.part(v)
        if light is None or light.shape != img.shape:
            stop(f"{v}: the light frame is missing or has another size")
        normal = s.image(v, "normal")[0]
        normal = None if normal is None else normal * 2 - 1
        x, y, rate, whole = trace(uv, m, N, normal)
        close = s.views[v].get("close")
        if close:
            for f in s.views[v].get("twins", []):  # equal parts take the same pixels to their own place on the map
                x2, y2 = trace(*read_uv(s.dir, f), N, normal)[:2]
                x, y = np.where(np.isfinite(x2), x2, x), np.where(np.isfinite(y2), y2, y)  # also when the twin itself is seen at the edge of the frame
            Y, X = np.mgrid[0:m.shape[0], 0:m.shape[1]]  # the picture ends in the middle of a face: fade out towards its frame
            whole = whole * np.clip(np.minimum.reduce([X, Y, m.shape[1] - 1 - X, m.shape[0] - 1 - Y]) / (.12 * m.shape[0]), 0, 1)
            if s.focus(v) is not None:  # and it speaks for the small part and what lies right around it, not for the whole wall behind
                whole = whole * np.clip(1.6 * soft(np.float32(grow(s.focus(v) > 0, m.shape[0] // 12)), m.shape[0] / 14) - .1, 0, 1)
        k = linear(light)
        use = m & np.isin(part, solid) & (alpha > .9)
        at = reader(x, y, m.shape)
        fade = whole * use * np.clip((k.min(-1) - .06) / .25, 0, 1)
        if normal is not None:  # towards its own rim every object shines and blurs
            fade = fade * np.clip((normal[..., 2] - .1) / .3, 0, 1)
        slant = 1 / np.maximum(normal[..., 2], .05) if normal is not None else np.ones(m.shape)
        return (dict(name=v, close=bool(close), at=at, slant=at(slant), rate=at(rate), fade=at(fade), uv=uv, m=m, img=img, light=k, part=part, normal=normal,
                     dense=np.sqrt(np.maximum(rate, 0)) if close else None, use=use & (k.min(-1) > .1) & (whole > (.3 if close else .9)), open=at(openness(k, normal, m)), beauty=s.image(v, "beauty")[0],
                     focus=s.focus(v) if close else None, scale=s.mm(v) * float(np.median(np.sqrt(np.maximum(rate[use], 0)))) if use.any() else None))
    views = [v for v in each(read, names) if v]
    if not views:
        stop(f"no view has a {source} picture yet; run generate.py or check.py first")
    for v in views:
        v["log"] = np.log(np.maximum(linear(v["img"]), .002)) - np.log(np.maximum(v["light"], .03))
    if source != "beauty":
        if all(v["normal"] is not None for v in views):
            for v, l in zip(views, true_light(views, solid)):
                v["log"] = v["log"] - l
        for v in views:
            if v["focus"] is not None:
                v["log"] = unshade(v["log"], v["part"], v["m"], v["focus"] > 0)
        small = np.zeros((N, N), bool)
        for c in s.data.get("atlas", {}).get("charts", []):
            if c.get("scale", 1) > 1:  # the parts that got their own camera and more texels
                small[int(c["y"] * N) - 1:int((c["y"] + c["h"]) * N) + 2, int(c["x"] * N) - 1:int((c["x"] + c["w"]) * N) + 2] = True
        views[0]["small"] = small
    if nudge > 0:
        for i, v in enumerate(views):
            guide = lab(v["beauty"])[..., 0]
            if v["close"]:  # the views from afar are too coarse to guide it, the drawing's own edges have to
                pass
            elif i or first is not None:
                c, w = merge(views[:i], N) if first is None else first
                got, k = paint(c, w, v)
                guide = guide * (1 - k) + (lab(np.clip(encode(got * v["light"]), 0, 1))[..., 0]) * k
            d = drift(np.float32(guide), lab(np.clip(v["img"], 0, 1))[..., 0], np.float32(v["m"]), nudge * (3 if v["close"] else 1))
            Y, X = np.mgrid[0:v["m"].shape[0], 0:v["m"].shape[1]]
            v["img"] = np.float32(sample(v["img"], X + d[..., 0], Y + d[..., 1]))
            v["log"], v["moved"] = np.float32(sample(v["log"], X + d[..., 0], Y + d[..., 1])), float(np.percentile(np.hypot(*np.moveaxis(d[v["m"]], -1, 0)), 90)) * s.mm(v["name"])
    if source != "beauty":
        for v, k in zip(views, strangers(views, solid)):
            v["fade"] = v["fade"] * v["at"](k)
    for v in views:
        if v["close"]:
            v["log"] = thin_out(v["log"], v["part"], v["m"], .45 * v["dense"])
    return views


def unshade(x, part, m, focus):
    """The shadow that small parts throw on the wall right behind them is not in the render's soft light, or lies elsewhere. Beside them
    the wall gets the broad colour it has a little farther away; right at their border pixels
    of a very different colour go too, because they are theirs: crumbs of a strap, a dark line. A strap that bends through a buckle keeps its shading."""
    d, wall = len(m) // 14, np.bincount(np.int64(part[m])).argmax()
    own, others = m & (part == wall) & ~focus, m & (part != wall) | focus
    near = lambda a, r, s: np.clip(1.8 * soft(np.float32(grow(a, r)), s), 0, 1)[..., None]
    sure = own & ~grow(focus, 5 * d // 4) & ~grow(others, d // 2)
    if sure.sum() < 400:
        return x
    k = np.clip(6 * soft(np.float32(sure), d / 1.5), 0, 1)[..., None]
    goal = soft(x, d / 1.5, np.float32(sure)) * k + np.median(x[sure], 0) * (1 - k)
    out = x + (goal - soft(x, len(m) / 170, np.float32(own))) * np.maximum(near(focus, 3 * d // 4, d / 4), near(others, d // 3, d / 4))
    odd = np.clip(soft(np.float32(np.abs(out - goal).max(-1)), 1.2) / .5 - 1, 0, 1)[..., None]
    tight = near(others, d // 7, d / 12) * odd
    return np.float32(np.where(own[..., None], out * (1 - tight) + goal * tight, x))


def thin_out(x, part, m, s):
    """Blur every pixel by its own s before a coarse map picks single ones of them, or fine grain turns into speckles. Parts do not mix."""
    steps, out = (0, 1.2, 2.5, 5, 10, 20), x.copy()
    for p in np.unique(part[m]):
        own = m & (part == p)
        t, last = np.minimum(s, steps[-1]), x
        for a, b in zip(steps, steps[1:]):
            if not (own & (t > a)).any():
                break
            now = soft(x, b, np.float32(own))
            k = np.clip((t - a) / (b - a), 0, 1)[..., None]
            out = np.where((own & (t > a))[..., None], last * (1 - k) + now * k, out)
            last = now
    return np.float32(out)


def paint(c, w, v):
    """Draw a uv map (linear colour, weight) on a view. -> colour, how much is known"""
    N = len(w)
    x, y = v["uv"][..., 0] * N - .5, v["uv"][..., 1] * N - .5
    k = np.float32(w > 0)
    q = sample(k, x, y)
    sure = np.float32(np.clip(2 * q - 1, 0, 1) * v["m"])
    return sample(c * k[..., None], x, y) / np.maximum(q, 1e-3)[..., None], np.minimum(blur(sure, 1.5), sure)


def merge(views, N, info=None):
    """Broad colour from all views, fine detail from the best one. -> linear colour, weight"""
    near, far = [v for v in views if v["close"]], [v for v in views if not v["close"]]
    if near and far:  # close views lie on top, with a soft border
        (a, wa), (b, wb) = merge(far, N, info), merge(near, N)
        small = views[0].get("small")
        if small is not None and small.any():  # what the close view does not show of a small part: from afar only the broad colour is right
            m = np.float32(small & (wa > .02))
            a = np.where((m > 0)[..., None], np.exp(soft(np.log(np.maximum(a, 1e-4)), N / 170, m)), a)
        k = np.clip(1.5 * np.maximum.reduce([v["fade"] for v in near]), 0, 1) * (wb > 0)
        k = np.where(wa > .02, k * k * (3 - 2 * k), wb > 0)[..., None]
        if info is not None:
            info["views"].update({v["name"]: None for v in near})
        return np.float32(np.exp(np.log(np.maximum(a, 1e-4)) * (1 - k) + np.log(np.maximum(b, 1e-4)) * k) * (np.maximum(wa, wb) > 0)[..., None]), np.maximum(wa, wb)
    top = np.zeros((N, N), np.float32)
    for v in views:
        top = np.maximum(top, v["rate"] * (v["fade"] > .02))
    for a in (0, 1):  # one texel wider: at the rim of a face the best view fades out, and a slanted one must not take over
        top = np.maximum(top, np.maximum(np.roll(top, 1, a), np.roll(top, -1, a)))

    def one(v):
        share = np.clip(v["rate"] / np.maximum(top, 1e-9), 0, 1)
        w = v["fade"] * share ** 3 * (share > .12)
        c, m = v["at"](v["log"]), np.float32(w > 0)
        low = soft(c, N / 250, w + 1e-5 * m)
        clear = v["open"] * np.clip(4 * w, 0, 1)
        fine = c - low
        low = low * clear[..., None] + spread(low, clear) * (1 - clear[..., None])
        return low, w, fine, w ** 4 * share ** 6 + 1e-12 * m
    lows, highs, wl, wh, L = 0, 0, 0, 0, []
    for low, w, fine, k in each(one, views):
        lows, wl = lows + low * w[..., None], wl + w
        highs, wh = highs + fine * k[..., None], wh + k
        L.append((low, w))
    mean = lows / np.maximum(wl, 1e-9)[..., None]
    if info is not None:  # how far do the views disagree about broad colour?
        z = np.s_[::4, ::4]
        A = lab(np.clip(encode(np.exp(mean[z])), 0, 1))
        D = [np.where((w[z] > .1) & (wl[z] - w[z] > .1), delta_e(A, lab(np.clip(encode(np.exp(l[z])), 0, 1))), np.nan) for l, w in L]
        info["views"] = {v["name"]: (round(float(np.nanmedian(d)), 1) if np.isfinite(d).any() else None) for v, d in zip(views, D)}
        with np.errstate(all="ignore"):
            info["map"] = np.float32(np.nan_to_num(np.nanmax(np.where(np.isfinite(D), D, -1), 0)).clip(0))
    return np.float32(np.exp(mean + highs / np.maximum(wh, 1e-30)[..., None]) * (wl > 0)[..., None]), np.float32(wl)


LAST = {}  # the map of the last preview; close views share it


def preview(s, name, N=1024, source="target"):
    """The picture to send for the next view: known surfaces painted, the rest plain. -> picture, how much is known; None when nothing is known yet"""
    near = s.views[name].get("close")
    done = [v for v in s.views if s.path(v, source) and v != name and not (near and s.views[v].get("close"))]
    if not done or not s.path(name, "uv"):
        return None
    key = (str(s.dir), source, N, *((v, s.path(v, source).stat().st_mtime) for v in done))
    if key not in LAST:
        LAST.clear()
        views = collect(s, done, source, N, 2.5)
        LAST[key] = views, *merge(views, N)
    views, c, w = LAST[key]
    uv, m = s.uv(name)
    v = dict(uv=uv, m=m)
    got, k = paint(c, w, v)
    # what was only seen at a slant is a blur here: leave it plain, this view shows it better
    best = np.maximum.reduce([q["rate"] * (q["fade"] > .3) for q in views])
    normal = s.image(name, "normal")[0]
    rate, whole = trace(uv, m, N, None if normal is None else normal * 2 - 1)[2:]
    sharp = paint(best[..., None], np.float32(best > 0), v)[0][..., 0] / np.maximum(rate, 1e-9)
    k = k * np.where((whole > .5) & (not near), blur(np.float32(np.clip((sharp - .3) / .15, 0, 1) * m), 3, np.float32(m)), 1)
    if k[m].mean() < .03:
        return None
    light = linear(s.image(name, "light")[0])
    if near:  # from afar the small part and its surroundings are smeared: only their broad colour is of use
        focus, part, d = s.focus(name) > 0, s.part(name), len(m) // 16
        halo = soft(np.float32(grow(focus, d)), d / 3)
        for p in s.solid():
            here, sure = part == p, np.float32((part == p) & ~focus) * np.clip(2 * k - 1, 0, 1)
            if (sure > .5).sum() > 200:
                usual = np.median(got[sure > .5], 0)
                q = np.clip(soft(sure, d / 2) * 4, 0, 1)[..., None]
                broad = soft(got, d / 2, sure) * q + usual * (1 - q)
                h = np.maximum(halo, 1 - np.clip(blur(np.float32(k * here), 4, np.float32(here)) * 3 - 2, 0, 1))[..., None]
                got = np.where((here & ~focus)[..., None], got * (1 - h) + broad * h, got)
                k = np.where(here & ~focus, 1, k)
            here &= focus
            if (k[here] > .5).sum() > 200:
                got[here] = np.median(got[here & (k > .5)], 0)
                k[here] = .7
    return s.image(name, "beauty" if source == "target" else "target")[0] * (1 - k[..., None]) + np.clip(encode(got * light), 0, 1) * k[..., None], k


def texel(s, views, N):
    """mm per texel; without an atlas from the helper the scale comes from the most frontal pixels."""
    return float(s.data.get("atlas", {}).get("mm") or N * np.median([v["scale"] for v in views if v["scale"]])) / N


def grid(s, N, mm):
    """mm per texel at every texel: small parts have finer ones, hidden faces coarser ones."""
    out = np.full((N, N), mm, np.float32)
    for r in s.data.get("atlas", {}).get("charts", []):
        out[int(r["y"] * N):int((r["y"] + r["h"]) * N) + 2, int(r["x"] * N):int((r["x"] + r["w"]) * N) + 2] = mm / r.get("scale", 1)
    return out


def reach(s, views):
    """The finest detail (mm) that the photos really show at each texel, in the direction in which the best view sees it most foreshortened."""
    best = np.full(views[0]["rate"].shape, 1e9, np.float32)
    for v in views:
        best = np.minimum(best, np.where(v["fade"] > .15, SHARP * s.mm(v["name"]) * np.maximum(v["slant"], 1), 1e9))
    return best


def owner(s, N, w):
    """Part number of every texel (0 = unused)."""
    n = s.data.get("atlas", {}).get("part")
    if n and (s.dir / n).is_file():
        a = Image.open(s.dir / n).convert("L").resize((N, N), Image.Resampling.NEAREST)
        return np.asarray(a).astype(int)
    return (w > 0).astype(int)


def donors(ok, sizes=(.3, .22, .16, .11, .08, .05, .03)):
    """The largest well seen rectangle. -> y, x, h, w"""
    N = len(ok)
    S = np.pad(np.cumsum(np.cumsum(ok, 0), 1), ((1, 0), (1, 0)))
    best = None
    for h in sizes:
        for k in (3, 2, 1.4, 1):
            a, b = int(h * N), int(h * k * N)
            if b >= N or a < 6 or (best and a * b <= best[2] * best[3]):
                continue
            q = S[a:, b:] - S[:-a, b:] - S[a:, :-b] + S[:-a, :-b]
            y, x = np.unravel_index(q.argmax(), q.shape)
            if q[y, x] >= .985 * a * b:
                best = (y, x, a, b)
    return best


def fill(c, w, own, solid, plain, charts, N):
    """Unseen places: near ones grow in from the side, large ones get the pattern of a seen place of the same part."""
    logc, seen = np.log(np.maximum(c, 1e-3)), np.float32(w > .04)
    out, near = np.zeros_like(logc), spread(logc, seen, 4)
    for p in np.unique(own[own > 0]):
        mine = own == p
        have = seen * mine
        if p not in solid or have.sum() < 30:
            out[mine] = np.log(np.maximum(plain.get(p, [.5] * 3), 1e-3))
            continue
        usual = np.median(logc[(have * w > .3 * w[have > 0].max())], 0)
        sure = have * np.clip((w - .04) * 3, 0, 1)
        reach = np.clip(2.5 * soft(sure, N / 40, np.float32(mine)), 0, 1)[..., None]  # the colour next door counts fully near by, half far away
        base = usual + (.5 + .5 * reach) * (soft(spread(logc, sure), N / 100, np.float32(mine)) - usual)
        rect = donors(have * (w > .1))
        tile = base.copy()
        if rect:
            y, x, a, b = rect
            e = max(1, a // 12)  # stay off the rim of a face: worn or chipped edges must not turn up in the middle of another one
            y, x, a, b = y + e, x + e, a - 2 * e, b - 2 * e
            piece = logc[y:y + a, x:x + b]
            piece = piece - soft(piece, a / 5)
            fold = lambda i, n: np.abs((i + n) % (2 * n) - n) - ((i + n) % (2 * n) - n == -n)
            Y, X = np.arange(N), np.arange(N)
            layer = piece[np.clip(fold(Y * 1 + 7, a), 0, a - 1)][:, np.clip(fold(X * 1 + 13, b), 0, b - 1)]
            for k, r in enumerate(charts):  # another place of the pattern for every piece, or the repeat shows
                ys, xs = slice(max(0, int(r["y"] * N) - 2), int((r["y"] + r["h"]) * N) + 3), slice(max(0, int(r["x"] * N) - 2), int((r["x"] + r["w"]) * N) + 3)
                if have[ys, xs].mean() < .98 * mine[ys, xs].mean():
                    layer[ys, xs] = piece[np.clip(fold(Y[ys] + 37 * k * k, a), 0, a - 1)][:, np.clip(fold(X[xs] + 101 * k, b), 0, b - 1)]
            tile = base + layer
        close = np.clip((soft(np.float32(have), 6, np.float32(mine)) - .25) * 4, 0, 1)[..., None]
        q = near * close + tile * (1 - close) if rect is None else tile
        q = q + (logc - q) * sure[..., None]
        out[mine] = q[mine]
    return np.exp(spread(np.float32(out), np.float32(own > 0)))


def sky(s, N, cells=300, ways=96):
    """How much of the sky each spot of the object sees (ambient occlusion). unwrap takes the render's light out of the photos, and with it the
    dark places in corners and under things; the renderer's own soft light does not bring them back, this map does. From the atlas alone."""
    n, a = min(N, 1024), s.data["atlas"]
    pick = lambda f: np.stack([np.asarray(Image.fromarray(np.float32(f[..., i])).resize((n, n), Image.Resampling.NEAREST)) for i in range(3)], -1)
    P, D = pick(png16(s.dir / a["pos"])[0]) * a["box"][1], pick(load(s.dir / a["normal"])[0]) * 2 - 1
    on = P.sum(-1) > 0
    p, d, size = np.float32(P[on]), np.float32(D[on]), float(np.linalg.norm(a["box"][1]))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    p, step = p - np.float32(a["box"][1]) / 2, size / cells
    p = p + d * step * .6

    def one(i):
        z = 1 - (2 * i + 1) / ways
        r, f = (1 - z * z) ** .5, i * 2.39996
        w = np.float32([r * np.cos(f), r * np.sin(f), z])
        u = np.cross(w, [1, 0, 0] if abs(w[0]) < .8 else [0, 1, 0])
        u = np.float32(u / np.linalg.norm(u))
        v = np.cross(w, u)
        x, y = (np.clip((p @ q / step + cells / 2 + 2).astype(np.int32), 1, cells + 2) for q in (u, v))
        h, k, face = p @ w, None, np.maximum(d @ w, 0)
        k = y * (cells + 4) + x
        top = np.full((cells + 4) ** 2, -1e9, np.float32)
        np.maximum.at(top, k, h)
        top = top.reshape(cells + 4, -1)
        side = [np.roll(top, q, (0, 1)) for q in ((0, 1), (0, -1), (1, 0), (-1, 0))]
        top = np.maximum(top, np.minimum(np.maximum(side[0], side[2]), np.maximum(side[1], side[3])))  # close pin holes
        return face * (top.ravel()[k] < h + step * (1.2 + 1.5 * (1 - face))), face
    got = sum_ = 0
    with ThreadPoolExecutor(4) as pool:
        for g, f in pool.map(one, range(ways)):
            got, sum_ = got + g, sum_ + f
    out = np.ones((n, n), np.float32)
    out[on] = np.clip(got / np.maximum(sum_, 1e-6) * 1.06, 0, 1)
    out = soft(out, 1.2, np.float32(on))
    out = spread(np.where(on, out, 0)[..., None], np.float32(on))[..., 0]
    return np.asarray(Image.fromarray(np.float32(out)).resize((N, N), Image.Resampling.BILINEAR))


def fine_band(s, full, own, views, mm, N, out, bake):
    """Colour finer than what the photos really show goes out, the close-ups' takes its place: here (bake) or later in the shader.
    -> colour, two more channels for the roughness map, the table for maps.json"""
    import detail
    logc, P = np.float32(np.log(np.maximum(full, 1e-4))), {int(p): q for p, q in s.data["swatches"].items()}
    cut, tiles, look, one = reach(s, views) / FWHM, [], logc @ detail.GREY, grid(s, N, mm)
    # seen well, the photo keeps all it shows and the close-up only adds what is finer than a pixel; beyond about 60 degrees, and where no view looks, it replaces
    swap = np.clip((cut * FWHM / (SHARP * np.median([s.mm(v["name"]) for v in views])) - 1.5) / .7, 0, 1)
    swap = swap * swap * (3 - 2 * swap)
    cut = cut * (.45 + .55 * swap)
    seen, strong, add = cut < 1e3, np.ones((N, N), np.float32), np.zeros_like(logc)
    charts = s.data["atlas"].get("charts") or [dict(x=0, y=0, w=1, h=1)]
    at = [charts[i] for i in range(len(charts))]
    angle = [detail.grain(np.float32(look * 30), own, seen & (swap < .5), r, N) for r in at]  # the direction of a smear is not the grain
    pos, box = png16(s.dir / s.data["atlas"]["pos"])[0], s.data["atlas"]["box"]
    pick = lambda a: np.stack([np.asarray(Image.fromarray(np.float32(a[..., i])).resize((N, N), Image.Resampling.NEAREST)) for i in range(3)], -1)
    pos, turn = pick(pos) * box[1] + box[0], pick(s.dir and load(s.dir / s.data["atlas"]["normal"])[0]) * 2 - 1
    turn = turn / np.maximum(np.linalg.norm(turn, axis=-1, keepdims=True), 1e-6)
    lines = np.zeros((N, N, 3), np.float32)
    for r, deg in zip(at, angle):  # the grain as a direction on the object
        z = np.s_[int(r["y"] * N):int((r["y"] + r["h"]) * N) + 1, int(r["x"] * N):int((r["x"] + r["w"]) * N) + 1]
        m, q = own[z] > 0, pos[z]
        if min(m.shape) < 3:
            continue
        du, dv = ((np.roll(q, -1, a) - q)[m & np.roll(m, -1, a) & (np.abs(np.roll(q, -1, a) - q).max(-1) < 4 * mm / r.get("scale", 1))] for a in (1, 0))
        if len(du) > 5 and len(dv) > 5:
            e = np.cos(np.radians(deg or 0)) * du.mean(0) + np.sin(np.radians(deg or 0)) * dv.mean(0)
            lines[z][m] = e / max(np.linalg.norm(e), 1e-6)
    for p, q in P.items():
        G, t = detail.sample(s.dir / q["photo"], q["mm"])
        file, mine = f"detail_{p}.webp", own == p
        far = min(t["mm"] / (detail.BROAD + 1), 2 * float(np.median(cut[mine & seen])) if (mine & seen).any() else 1e9)  # where no photo looks, a borrowed pattern carries the coarse part
        c = np.exp(soft(np.log(np.clip(cut, .8 * one, np.maximum(far, one))), max(2., 1.5 / mm), np.float32(mine)))
        cut = np.where(mine, np.maximum(c, .8 * one), cut)
        strong = np.where(mine, detail.strength(logc, own, p, G, t, cut, seen & (one == np.float32(mm)), mm), strong)
        strong = np.where(mine, strong * (.6 + .4 * swap), strong)
        tiles.append(dict(part=p, name=s.parts[p]["name"], file=file) | t)
        Image.fromarray(np.uint8(detail.picture(G, t) * 255 + .5)).save(out / file, quality=92, method=6)
        if bake:
            k = np.flatnonzero(mine)
            add.reshape(-1, 3)[k] = detail.lay(G, t, pos.reshape(-1, 3)[k], turn.reshape(-1, 3)[k], lines.reshape(-1, 3)[k] if t["axis"] is not None else np.zeros((len(k), 3)), cut.ravel()[k]) * strong.ravel()[k, None]
    has = np.isin(own, list(P))
    clean = thin_out(logc, own, has, np.where(has, np.where(cut > .9 * one, cut / one, 0) * soft(np.float32(swap), 2., np.float32(own > 0)), 0))
    top = float(max(t["mm"] for t in tiles) / (detail.BROAD + 1))
    more = np.sqrt(np.clip(cut / top, 0, 1)) * has, np.clip(strong / 2, 0, 1) * has
    print("fine detail from close-ups: " + "; ".join(f"{t['name']} finer than {FWHM * np.median(cut[(own == t['part']) & seen]) if ((own == t['part']) & seen).any() else 0:.1f} mm where seen, strength {np.median(strong[own == t['part']]):.2f}" for t in tiles))
    return np.exp(clean), more, add, dict(cut_mm=round(top, 4), tiles=tiles, grain=angle)


def order(a, b, own, mm):
    """Which places change first on the way from look a to look b (both L*a*b*): 0 = first, 1 = last. The most changed ones lead,
    by rank, so that half way really means half of the surface."""
    m, d = np.float32(own > 0), 0
    for s, k in ((1.5, 1), (6, 1), (25, .5)):  # mm: a chip, a patch, a worn corner
        d = d + k * delta_e(soft(a, max(s / mm, .7), m), soft(b, max(s / mm, .7), m))
    d = d / (soft(np.float32(d), 150 / mm, m) + 3) + d / (6 * d[own > 0].mean() + 1)  # mostly compared with its surroundings, or one whole board would go first
    v, out = d[own > 0], np.ones(own.shape, np.float32)
    rank = np.empty(len(v), np.float32)
    rank[np.argsort(v)] = np.linspace(1, 0, len(v))
    out[own > 0] = rank
    return out


def guess(color, own, parts, mm, N):
    """Roughness and height from light and dark. A guess, not a measurement."""
    L = lab(np.clip(encode(color), 0, 1))[..., 0]
    m = np.float32(own > 0)
    d = L - soft(L, max(2., N / 400), m)
    d = np.clip(d / (3 * np.sqrt((d * d * m).sum() / max(m.sum(), 1)) + 1e-3), -1, 1) * m
    rough = np.full((N, N), .8, np.float32)
    for p, q in parts.items():
        rough[own == p] = q.get("roughness", .8)
    return np.clip(rough * (1 - .16 * d), .05, 1), .5 + .5 * blur(np.float32(d), .6) * m


def as_code(color, own, s, mm, N, kb):
    """Every visible flat piece of the atlas becomes one small table (see fit.py). Hidden pieces only keep their part's colour."""
    from fit import fit, resize
    L, pieces = lab(color), []
    charts = s.data.get("atlas", {}).get("charts") or [dict(x=0, y=0, w=1, h=1)]
    for r in charts:
        x, y = int(r["x"] * N), int(r["y"] * N)
        w, h = min(N - x, int(np.ceil(r["w"] * N)) + 1), min(N - y, int(np.ceil(r["h"] * N)) + 1)
        m = np.float32(own[y:y + h, x:x + w] > 0)
        if r.get("scale", 1) == 1 and min(w, h) > 1 and m.any() and np.isin(np.bincount(own[y:y + h, x:x + w][m > 0]).argmax(), s.solid()):
            pieces.append((x, y, w, h, m))
    knots = lambda w, h: 24 if w * h > 20000 else 8
    fixed = lambda w, h: 260 + (knots(w, h) ** 2 * 1.5 + 256) * max(h / w, 1 / 16)  # what a piece costs before its first stroke
    need = lambda q: q[4].sum() ** .75  # narrow boards need more strokes than their area says
    area, room = sum(map(need, pieces)), kb * 1024 - 400 - sum(fixed(q[2], q[3]) for q in pieces)
    if room < 0:
        stop(f"--kb {kb} is too small for {len(pieces)} pieces; use {int(kb - room / 1024) + 20} or more")

    def one(q):
        x, y, w, h, m = q
        k = min(1, 512 / w) if w >= 32 and h >= 32 else 1
        a, b = max(16, round(w * k)), max(2, round(h * k))
        goal, m2 = resize(L[y:y + h, x:x + w], a, b), np.clip(resize(m[..., None], a, b)[..., 0], 0, 1)
        t = fit(goal, np.maximum(m2, 1e-3), (w * mm, h * mm), (fixed(w, h) + room * need(q) / area) / 1024, least=0, knots=knots(w, h))
        t.pop("round"), t.pop("long"), t.pop("v")
        t["grain"] = [round(.5 * g, 3) for g in t["grain"]]  # what the strokes missed is mostly lines here; as noise it looks like stains
        part = int(np.bincount(own[y:y + h, x:x + w][m > 0]).argmax())
        return dict(at=[round(v / N, 5) for v in (x, y, w, h)], part=part, **t)
    print(f"fitting {len(pieces)} flat pieces, this takes a few minutes", flush=True)
    out = each(one, pieces, 2)
    from fit import LONG, ROUND
    mean = {int(p): [round(float(v), 1) for v in np.median(L[own == p], 0)] for p in np.unique(own[own > 0])}
    return dict(v=1, mm=round(float(mm * N), 2), round=ROUND, long=LONG, parts={p: dict(lab=c, rough=s.parts.get(p, {}).get("roughness", .8)) for p, c in mean.items()}, pieces=out)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("shots"), p.add_argument("--out", required=True, help="folder for the maps")
    p.add_argument("--as", dest="kind", choices=("image", "code"), default="image"), p.add_argument("--size", type=int, default=2048, help="map size, a power of two (default 2048)")
    p.add_argument("--from", dest="source", choices=("target", "beauty"), default="target", help="target = the photos (default), beauty = your own render")
    p.add_argument("--variant", help="another look, made with generate.py --variant"), p.add_argument("--first", help="with --variant: folder with the maps of the first look")
    p.add_argument("--shot", help="folder with the model drawn again with the maps on (beauty frames are enough)")
    p.add_argument("--views", help="use only these"), p.add_argument("--nudge", type=float, default=2.5, help="pull views onto each other by up to this many pixels (default 2.5, 0 = off)")
    p.add_argument("--detail", choices=("live", "baked", "off"), default="live", help="with close-ups from generate.py: their fine detail as small pictures for apply(..., { detail }) (default), drawn into the maps, or not at all")
    p.add_argument("--regions", nargs="*", default=[], help="masks in uv space (white = region): print scale and crop for fit.py and bands.py")
    p.add_argument("--kb", type=float, default=200, help="--as code: size limit of all tables together (default 200)")
    o = p.parse_args()
    s, N, out = Shots(o.shots), o.size, pathlib.Path(o.out)
    if N < 256 or N & (N - 1):
        stop("--size must be a power of two, 256 or more")
    if o.variant and (o.source == "beauty" or not o.first or not (pathlib.Path(o.first) / "color.png").is_file()):
        stop("--variant needs --first, the folder with the finished maps of the first look")
    before = linear(np.asarray(Image.open(pathlib.Path(o.first) / "color.png").convert("RGB").resize((N, N), Image.Resampling.LANCZOS), np.float32) / 255) if o.variant else None
    source = f"target_{o.variant}" if o.variant else o.source
    views = collect(s, o.views.split(",") if o.views else list(s.views), source, N, 0 if o.source == "beauty" else o.nudge, None if before is None else (np.float32(before), np.ones((N, N), np.float32)))
    info = {}
    c, w = merge(views, N, info=info)
    own = owner(s, N, w)
    mm = texel(s, views, N)
    plain = {i: linear(np.array([int((q.get("color") or "#808080")[k:k + 2], 16) / 255 for k in (1, 3, 5)])) for i, q in s.parts.items()}
    if o.shot:  # what the renderer made of the last maps, seen from the same cameras
        again, both = Shots(o.shot), [v for v in views if (pathlib.Path(o.shot) / f"{v['name']}_beauty.png").is_file()]
        if not both:
            stop(f"{o.shot} has none of the views that have photos")
        mine = [v | dict(log=np.log(np.maximum(linear(again.image(v["name"], "beauty")[0]), .002)) - np.log(np.maximum(v["light"], .03))) for v in both]
        c2, w2 = merge(mine, N)
        d = soft(np.clip(np.log(np.maximum(c, 1e-3)) - np.log(np.maximum(c2, 1e-3)), -.5, .5), N / 250, np.minimum(w, w2) + 1e-6)
        print(f"last round was off by {100 * np.abs(np.expm1(d[(w > .3) & (w2 > .3)])).mean():.1f}% in broad colour")
        c = c * np.exp(.9 * d * (np.minimum(w, w2) > .01)[..., None])
    fine = {int(p) for p in s.data.get("swatches", {})} if o.detail != "off" and o.source != "beauty" and not o.variant and s.data.get("atlas", {}).get("pos") else set()
    if fine:  # what is only seen at 70 degrees and more is smeared and often shows the backdrop; the close-up is the better witness
        flat = reach(s, views) / (SHARP * np.median([s.mm(v["name"]) for v in views]))
        w = np.where(np.isin(own, list(fine)), w * np.clip((4 - flat) / 1.5, 0, 1), w)
    full = fill(c, w, own, s.solid(), plain, s.data.get("atlas", {}).get("charts", []), N)
    out.mkdir(parents=True, exist_ok=True)
    more = table = None
    if fine:
        full, more, add, table = fine_band(s, full, own, views, mm, N, out, o.detail == "baked" or o.kind == "code")
        if o.detail == "baked" or o.kind == "code":
            full, more, table = full * np.exp(add), None, None
    color = np.clip(encode(full), 0, 1)
    rough, height = guess(full, own, s.parts, mm, N)
    if o.kind == "code":
        t = json.dumps(as_code(color, own, s, mm, N, o.kb), separators=(",", ":"))
        (out / "surface.json").write_text(t)
        print(f"wrote {out / 'surface.json'}: {len(t) / 1024:.0f} KB of text, no picture files; draw it with decodeSurface() in decoder/decode.js")
    save(out / "color.png", color), save(out / "rough.png", np.repeat(rough[..., None], 3, -1) if more is None else np.dstack([more[0], rough, more[1]])), save(out / "height.png", np.repeat(height[..., None], 3, -1))
    Image.open(out / "color.png").save(out / "color.webp", quality=90)
    if o.variant:
        save(out / "order.png", np.repeat(order(lab(np.clip(encode(before), 0, 1)), lab(color), own, mm)[..., None], 3, -1))
    if s.data.get("atlas", {}).get("pos") and not o.variant:
        save(out / "ao.png", np.repeat(sky(s, N)[..., None], 3, -1))
    save(out / "seen.png", np.repeat(np.clip(w, 0, 1)[..., None], 3, -1)), save(out / "disagree.png", np.repeat(np.clip(info["map"] / 20, 0, 1)[..., None], 3, -1))
    used = own > 0
    print(f"{len(views)} views, {mm:.3f} mm per texel, {(w[used] > .01).mean():.0%} of the surface seen, the rest is filled from the same material")
    for v in views:
        d = info["views"][v["name"]]
        print(f"  {v['name']}: " + (("lies on top of the others" if v["close"] else "nothing to compare with") if d is None else f"broad colour differs from the common map by dE {d}" + ("  <- does not agree, look at it or leave it out with --views" if d > 6 else "")) + (f", pulled by up to {v['moved']:.1f} mm" if "moved" in v else ""))
    for r in o.regions:
        a = np.asarray(Image.open(r).convert("L").resize((N, N), Image.Resampling.NEAREST)) > 127
        q = donors(a & (w > .04))
        print(f"  {pathlib.Path(r).stem}: " + ("no seen rectangle in it, too small or not photographed" if not q else f"{q[3] * mm:.0f} x {q[2] * mm:.0f} mm, use color.png with --mm-per-px {mm:.4f} --crop {q[1]},{q[0]},{q[3]},{q[2]}"))
    json.dump(dict(mm_per_texel=round(float(mm), 4), views=info["views"], seen=round(float((w[used] > .01).mean()), 3)) | (dict(detail=table) if table else {}), open(out / "maps.json", "w"))
    print(f"wrote color, rough, height{', order' if o.variant else ''} (rough and height are guessed from light and dark) to {out}")


if __name__ == "__main__":
    main()
