#!/usr/bin/env python3
"""The fine band of the maps, taken from flat close-ups (swatch.py): thrown out where the photos only show it stretched or blurred, put
back from the close-up at the same size in mm. unwrap.py calls this; there is nothing to run here.

Every spot of the map has a size in mm below which the photos say nothing (`cut`): a few pixels of the view that sees it best, divided by the
cosine of its slant. Coarser than that the map keeps what the photos showed. Finer than that comes from the close-up, laid by
position on the object, three shifted pieces at a time, so it neither repeats nor stretches nor stops at a seam of the map.
Its strength follows the photos too: where the next coarser band is weak in the photo, the fine one is weak as well.
"""
import numpy as np
from PIL import Image
from bands import FWHM, blur, lab, load
from endless import facts, fetch, hash2, light

SIZE, HEX, SHARP, FACE = 512, .42, 8, 6  # pixels of a sample, piece size in samples, how sharp pieces and sides meet (the same in decoder/detail.js)
LOUD = .7  # softly limits single very bright or dark specks (log brightness)
BROAD = 11  # a sample keeps what is smaller than about a fifth of it
GREY = np.array([.2126, .7152, .0722])
linear = lambda v: np.where(v > .04045, ((v + .055) / 1.055) ** 2.4, v / 12.92)


def ring(x, s):
    """Blur of a picture that repeats."""
    if s < .3:
        return x
    n = x.shape[0]
    f = np.fft.fftfreq(n)[:, None] ** 2 + np.fft.rfftfreq(n)[None] ** 2
    k = np.exp(-2 * (np.pi * s) ** 2 * f)
    return np.stack([np.fft.irfft2(np.fft.rfft2(x[..., i]) * k, (n, n)) for i in range(x.shape[2])], -1).astype(np.float32)


def sample(photo, mm, size=SIZE):
    """Close-up -> log brightness around zero, repeating, plus what is known about it. mm = width of the picture."""
    f, _ = load(photo)
    a = min(f.shape[:2])
    y, x = (f.shape[0] - a) // 2, (f.shape[1] - a) // 2
    m = size + size // 8
    f = np.stack([np.asarray(Image.fromarray(np.float32(linear(f[y:y + a, x:x + a, i]))).resize((m, m), Image.Resampling.BOX if a >= 2 * m else Image.Resampling.LANCZOS)) for i in range(3)], -1)
    kind = facts(np.clip(f, 0, 1) ** (1 / 2.2))
    G = np.log(np.maximum(f, .004))
    G = G - np.stack([blur(G[..., i], size / BROAD) for i in range(3)], -1)
    e = np.sqrt(blur(np.float32((G @ GREY) ** 2), size / BROAD))  # one loud mark would be seen again and again: bring every place to nearly the same strength
    G = G * ((np.median(e) + .02) / (e + .02))[..., None] ** .4
    b = m - size
    for _ in range(2):  # the overlap runs into the other side; cos and sin keep the strength
        t = ((np.arange(b) + .5) / b * np.pi / 2)[:, None, None]
        out = G[:size].copy()
        out[:b] = G[:b] * np.sin(t) + G[size:] * np.cos(t)
        G = out.transpose(1, 0, 2)
    G = G - G.mean((0, 1))
    l = (G @ GREY)[..., None]
    G = l + .5 * (G - l)  # in dark, saturated colours the weakest channel is mostly noise: full colour detail turns into glittering flecks
    G = np.float32(LOUD * np.tanh(G / LOUD))
    span = float(np.clip(np.percentile(np.abs(G), 99.9), .15, 1.6))
    G = np.clip(G, -span, span)
    wide = mm * size / m
    l = ring(G @ GREY[:, None], .7)[..., 0]
    slope = np.sqrt(((np.roll(l, -1, 1) - l) ** 2 + (np.roll(l, -1, 0) - l) ** 2).mean()) / (wide / size)  # per mm
    directed = kind["direction"] > .3  # three woods measured .35 to .75, leather, crust and crumb .05 to .25
    return G, dict(mm=round(wide, 3), span=round(span, 4), axis=round(kind["axis"], 1) if directed else None, deep_mm=round(float(np.clip(min(.14, .5 * l.std()) / max(slope, 1e-6), .001, .005 * wide)), 4))  # a pale pattern is a flat one


def picture(G, t):
    return np.clip(.5 + .5 * G / t["span"], 0, 1)


def places(p, n, g, t):
    """p (k, 3) in mm, n directions, g grain directions (or zeros) -> three sides of (weight, x, y) in sample widths, x along the sample's own lines"""
    W = np.abs(n) ** FACE
    W = W / np.maximum(W.sum(-1, keepdims=True), 1e-9)
    W = np.where(W < .06, 0, W)
    W = W / np.sqrt(np.maximum((W * W).sum(-1, keepdims=True), 1e-9))
    a, out = np.radians(t["axis"] or 0), []
    for k in range(3):
        i, j = (k + 1) % 3, (k + 2) % 3
        gi, gj = g[:, i], g[:, j]
        r = np.hypot(gi, gj)
        gi, gj = np.where(r > .3, gi / np.maximum(r, 1e-6), 1), np.where(r > .3, gj / np.maximum(r, 1e-6), 0)
        u, v = p[:, i] * gi + p[:, j] * gj, p[:, j] * gi - p[:, i] * gj
        out.append((W[:, k], (u * np.cos(a) - v * np.sin(a)) / t["mm"] + .37 * k, (u * np.sin(a) + v * np.cos(a)) / t["mm"] + .61 * k))
    return out


def pieces(x, y):
    """Three shifted pieces around every place -> weight, x, y"""
    u, v = (x - y / np.sqrt(3)) / HEX, 2 * y / np.sqrt(3) / HEX
    iu, iv = np.floor(u), np.floor(v)
    fu, fv = u - iu, v - iv
    up = fu + fv < 1
    W = [np.where(up, 1 - fu - fv, fu + fv - 1) ** SHARP, np.where(up, fu, 1 - fu) ** SHARP, np.where(up, fv, 1 - fv) ** SHARP]
    n = np.sqrt(sum(w * w for w in W))
    for w, du, dv in zip(W, (np.where(up, 0, 1), np.where(up, 1, 0), np.where(up, 0, 1)), (np.where(up, 0, 1), np.where(up, 0, 1), np.where(up, 1, 0))):
        r, s = hash2(iu + du, iv + dv)
        yield w / n, x + r, y + s


def lay(G, t, p, n, g, cut):
    """The close-up's detail finer than `cut` (blur radius in mm) at places on the object -> log colour (k, 3)"""
    px = t["mm"] / len(G)
    steps = [0, *(.75 * 2 ** (i / 2) for i in range(16) if .75 * 2 ** (i / 2) < len(G) / 6)]
    s = np.clip(cut / px, 0, steps[-1])
    k = np.interp(s, steps, np.arange(len(steps)))
    out = np.zeros((len(p), 3), np.float32)
    stack = [G - ring(G, v) for v in steps]
    for w, x, y in places(p, n, g, t):
        on = np.flatnonzero(w > 0)
        if not len(on):
            continue
        for q, a, b in pieces(x[on], y[on]):
            for i in range(int(k[on].min()), min(int(k[on].max()) + 1, len(steps) - 1) + 1):
                h = np.clip(1 - np.abs(k[on] - i), 0, 1) * q * w[on]
                j = h > 1e-4
                out[on[j]] += np.float32(h[j, None] * fetch(stack[i], a[j], b[j]))
    return out


def grain(L, own, seen, r, N):
    """Direction of the lines in one piece of the map, degrees from u towards v; None when there is none"""
    z = np.s_[int(r["y"] * N):int((r["y"] + r["h"]) * N) + 1, int(r["x"] * N):int((r["x"] + r["w"]) * N) + 1]
    m = np.float32(own[z] > 0)
    if min(m.shape) < 12 or m.sum() < 400 or (m * seen[z]).sum() < .5 * m.sum():  # not seen: along the long side
        return None
    m = m * seen[z]
    a = L[z]
    a = blur(a, 1.2, m) - blur(a, 8, m)
    m = np.float32(blur(m, 3) > .97)
    gy, gx = np.gradient(a)
    A, B, C = (gx * gx * m).sum(), (gy * gy * m).sum(), (gx * gy * m).sum()
    if np.hypot(A - B, 2 * C) < .3 * (A + B + 1e-9):
        return None
    return round(float((np.degrees(np.arctan2(2 * C, A - B)) / 2 + 90) % 180), 1)


def strength(logc, own, p, G, t, cut, ok, mm):
    """How strong is the band just above the cut in the photos compared with the close-up? -> per texel, 1 = the same"""
    mine = own == p
    s = float(np.median(cut[mine & ok])) if (mine & ok).sum() > 300 else None
    if s is None:
        return np.ones(own.shape, np.float32)
    s = max(s, .8 * mm)
    px, m = t["mm"] / len(G), np.float32(mine & ok & (cut < 1.6 * s))
    if m.sum() < 300:
        return np.ones(own.shape, np.float32)
    l = np.float32(logc @ GREY)
    d = blur(l, s / mm, m) - blur(l, 2.5 * s / mm, m)
    a = (G @ GREY)[..., None]
    a = ring(a, s / px) - ring(a, 2.5 * s / px)
    from unwrap import soft
    wide = 6 * s / mm
    q = soft(np.dstack([d * d * m, m]), wide)
    usual = np.sqrt((d * d * m).sum() / m.sum())
    e = np.sqrt((q[..., 0] + .15 * usual ** 2) / (q[..., 1] + .15))
    return np.float32(np.clip(.8 * e / max(float(a.std()), 1e-4), .35, 1.2))
