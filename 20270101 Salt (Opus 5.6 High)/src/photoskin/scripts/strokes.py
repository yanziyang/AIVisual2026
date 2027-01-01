#!/usr/bin/env python3
"""Soft strokes that repaint the light and dark of a whole uv layout at once; as_code.py calls this, there is nothing to run here.

A stroke is one of 64 soft spots (KINDS: four round ones, five long ones in 12 directions), at a place of half a texel, with a strength: 24 bits, four
characters. They are chosen greedily: every round looks where which spot would remove the most of what is still missing, takes the best places all over
the layout, and then sets all strengths again together. So the strokes gather by themselves where something is to be seen, a stitch or a scratch.
"""
import base64, json, pathlib, shutil, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from bands import blur

CHARS = np.frombuffer(b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", np.uint8)
TILE, CUT = 32, np.exp(-4.5)                                             # texels; a stroke ends at 3 sigma
ROUND, LONG = [.75, 1.4, 2.6, 4.8], [[.7, 1.9], [.7, 4.5], [1.1, 3.2], [1.6, 7], [.8, 12]]  # sigma in texels: across, along
KINDS = [(a, a, 0.) for a in ROUND] + [(a, l, q * np.pi / 12) for a, l in LONG for q in range(12)]
SLIM = np.float32([a / l for a, l, _ in KINDS])
HOLD = np.array([.02 + .03 * np.pi * a * l for a, l, _ in KINDS])        # holds a strength back when little of the stroke lies on its piece, or two strokes would cancel each other


def spots(x, y, kind, own, step=1):
    """Strokes (centre in texels) as flat texel numbers, values, and where each one starts. A stroke stays on the piece it was put on.
    step: strokes that were made for a layout step times smaller"""
    n, home = own.shape[0], own[np.clip(y.astype(int), 0, len(own) - 1), np.clip(x.astype(int), 0, len(own) - 1)]
    I, V, W = [], [], []
    for k in np.unique(kind):
        a, l, t = KINDS[k][0] * step, KINDS[k][1] * step, KINDS[k][2]
        r, w = int(np.ceil(3 * l)) + 1, np.flatnonzero(kind == k)
        dy, dx = (v.ravel() for v in np.mgrid[-r:r + 1, -r:r + 1])
        c, s = np.cos(t), np.sin(t)
        near = ((dx * c + dy * s) / l) ** 2 + ((dy * c - dx * s) / a) ** 2 < (3 + 1 / a) ** 2
        dx, dy = dx[near], dy[near]
        for q in np.array_split(w, len(w) // 4000 + 1):
            i, j = np.floor(x[q]).astype(int)[:, None] + dx, np.floor(y[q]).astype(int)[:, None] + dy
            u, v = i + .5 - x[q][:, None], j + .5 - y[q][:, None]
            g = np.exp(-.5 * (((u * c + v * s) / l) ** 2 + ((v * c - u * s) / a) ** 2)) - CUT
            i, j = np.clip(i, 0, n - 1), np.clip(j, 0, n - 1)
            keep = (g > 0) & (own[j, i] == home[q][:, None])
            I.append((j * n + i)[keep]), V.append(g[keep].astype(np.float32)), W.append(np.broadcast_to(q[:, None], g.shape)[keep])
    return np.concatenate(I), np.concatenate(V), np.concatenate(W)


def random(B, own):
    """0 where everything runs one way (grain, a scratch), up to 1.2 where it does not (specks): there one of twelve directions always fits a little by chance, and long strokes would look like loose fibres."""
    m = np.float32(own > 0)
    y, x = np.gradient(blur(B * m, .7))
    a, b, c = (blur(v * m, 6) for v in (x * x, y * y, x * y))
    return np.float32(1.2 * (1 - np.sqrt((a - b) ** 2 + 4 * c * c) / np.maximum(a + b, 1e-6)).clip(0, 1))


def solve(B, m, i, v, w, e, hold, rounds):
    """Best strengths for all strokes together (conjugate gradient on the least squares problem)."""
    A = lambda e: np.bincount(i, v * e[w], B.size) * m
    T = lambda r: np.bincount(w, (r * m)[i] * v, len(e))
    r = T(B * m - A(e)) - hold * e
    p, rr = r, r @ r
    for _ in range(rounds):
        q = T(A(p)) + hold * p
        s = rr / (p @ q + 1e-12)
        e, r = e + s * p, r - s * q
        new = r @ r
        p, rr = r + new / (rr + 1e-12) * p, new
    return e


def search(B, own, count, weight=None, rounds=20, say=lambda t: None):
    """B: what the strokes shall show (n, n); own: number of the piece at every texel, 0 = none; weight: how much a place matters
    -> x, y (texels), kind, strength"""
    n, m = len(B), (own > 0).astype(np.float32)
    fy, fx = np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]
    lift, F, E = (.0015 + fx * fx + fy * fy).astype(np.float32), [], []  # weigh fine detail up, or big soft spots eat the budget
    y, x = np.mgrid[0:n, 0:n] + .5
    for a, l, t in KINDS:
        z, r, h = np.zeros((n, n), np.float32), int(np.ceil(3 * l)) + 1, n // 2
        s = np.s_[h - r:h + r + 1, h - r:h + r + 1]
        u, v, c, d = x[s] - h - .5, y[s] - h - .5, np.cos(t), np.sin(t)
        z[s] = np.maximum(0, np.exp(-.5 * (((u * c + v * d) / l) ** 2 + ((v * c - u * d) / a) ** 2)) - CUT)
        f = np.conj(np.fft.rfft2(np.roll(z, (-h, -h), (0, 1))))
        E.append(float(np.sqrt(np.fft.irfft2(np.abs(f) ** 2 * lift, (n, n))[0, 0])))
        F.append((f * lift / E[-1]).astype(np.complex64))
    E, weight = np.array(E, np.float32), m if weight is None else m * weight
    free = random(B, own)
    like = {r: r ** free for r in map(float, np.unique(SLIM))}
    X, Y, K, e, left = np.zeros(0), np.zeros(0), np.zeros(0, int), np.zeros(0), B * m
    I, V, W = np.zeros(0, int), np.zeros(0, np.float32), np.zeros(0, int)
    with ThreadPoolExecutor(4) as pool:
        for turn in range(rounds):
            S = np.fft.rfft2(left.astype(np.float32))

            def part(ks):
                best, kind = np.zeros((n, n), np.float32), np.zeros((n, n), np.int8)
                for k in ks:
                    c = np.fft.irfft2(S * F[k], (n, n)) * like[float(SLIM[k])]
                    g = np.abs(c) > np.abs(best)
                    best[g], kind[g] = c[g], k
                return best, kind
            (best, kind), *others = pool.map(part, np.array_split(np.arange(len(KINDS)), 4))
            for c, k in others:
                g = np.abs(c) > np.abs(best)
                best[g], kind[g] = c[g], k[g]
            best = best / SLIM[kind] ** free
            s = np.abs(best) * weight
            top = s
            for ax in (0, 1):
                top = np.max([np.roll(top, o, ax) for o in range(-2, 3)], 0)
            j, i = np.nonzero((s >= top) & (s > 0))
            want = int(np.ceil((count - len(X)) / (rounds - turn)))
            o = np.argpartition(-s[j, i], min(want, len(j) - 1))[:want]
            j, i, k = j[o], i[o], kind[j[o], i[o]].astype(int)
            half = lambda p, a, b: np.floor((p + .5 + np.clip(.5 * (b - a) / (2 * s[j, i] - a - b + 1e-9), -.49, .49)) * 2) / 2 + .25  # the peak between the texels, in steps of a half
            x1, y1 = half(i, s[j, np.maximum(i - 1, 0)], s[j, np.minimum(i + 1, n - 1)]), half(j, s[np.maximum(j - 1, 0), i], s[np.minimum(j + 1, n - 1), i])
            a, b, c = spots(x1, y1, k, own)
            I, V, W = np.r_[I, a], np.r_[V, b], np.r_[W, c + len(X)]
            X, Y, K, e = np.r_[X, x1], np.r_[Y, y1], np.r_[K, k], np.r_[e, 0 * x1]  # their strengths come out of solve(): neighbours picked in the same round overlap, and each at full strength would be too much
            e = solve(B.ravel(), m.ravel(), I, V, W, e, HOLD[K], 30 if turn == rounds - 1 else 5)
            left = (B - np.bincount(I, V * e[W], n * n).reshape(n, n)) * m
            say(f"{len(X)} / {count}")
    return X, Y, K, e


def card(B, own, count, weight=None, rounds=20):
    """search() on the graphics card, in an invisible Chrome or Edge: the same steps, seconds instead of minutes. None when there is no Node, browser or card for it."""
    n, S, m = len(B), 128, (own > 0).astype(np.float32)
    if not shutil.which("node") or n % 2:
        return None
    fy, fx = np.fft.fftfreq(S)[:, None], np.fft.rfftfreq(S)[None]
    lift, taps, spans, power = .0015 + fx * fx + fy * fy, [], [], []
    d = (np.arange(S) + S // 2) % S - S // 2
    dx, dy = d[None], d[:, None]
    for a, l, t in KINDS:
        c, s = np.cos(t), np.sin(t)
        f = np.fft.rfft2(np.maximum(0, np.exp(-.5 * (((dx * c + dy * s) / l) ** 2 + ((dy * c - dx * s) / a) ** 2)) - CUT))
        power.append(float(np.sqrt(np.fft.irfft2(np.abs(f) ** 2 * lift, (S, S))[0, 0])))
        h, half = np.fft.irfft2(f * lift, (S, S)) / power[-1], int(a >= 3)  # broad soft spots are looked for at half size
        if half:
            h = 4 * h[::2, ::2]
        j, i = np.nonzero(np.abs(h) > .004 * np.abs(h).max())
        q = len(h)
        spans.append([sum(map(len, taps)), len(j), half])
        taps.append(np.stack([(i + q // 2) % q - q // 2, (j + q // 2) % q - q // 2, h[j, i], 0 * i], -1))
    text = lambda v, kind=np.float32: base64.b64encode(np.ascontiguousarray(v, kind).tobytes()).decode()
    data = dict(n=n, count=int(count), rounds=rounds, cut=float(CUT), shapes=KINDS, power=power, slim=SLIM.tolist(), free=text(random(B, own)), hold=HOLD.tolist(), spans=spans, taps=text(np.concatenate(taps)), B=text(B * m), own=text(own, np.uint16), weight=text(m if weight is None else m * weight))
    helpers = pathlib.Path(__file__).resolve().parents[1] / "helpers"
    with tempfile.TemporaryDirectory(prefix="strokes_", ignore_cleanup_errors=True) as tmp:
        page = pathlib.Path(tmp) / "page.html"
        page.write_text(f'<!doctype html><meta charset="utf-8"><script>const DATA = {json.dumps(data)};\n{(helpers / "strokes.js").read_text(encoding="utf-8")}</script>', encoding="utf-8")
        r = subprocess.run(["node", str(helpers / "shoot.mjs"), page.as_uri(), "--out", tmp, "--call", "strokes()"], capture_output=True, text=True)
        if r.returncode or not (page.parent / "strokes").is_file():
            print("the graphics card did not help, so the processor searches:", (r.stderr.strip().splitlines() or ["no answer"])[0][:200], flush=True)
            return None
        q = np.frombuffer((page.parent / "strokes").read_bytes(), np.float32).reshape(-1, 4).astype(float)
    return q[:, 0], q[:, 1], q[:, 2].astype(int), q[:, 3]


def pack(X, Y, K, e, n):
    """-> text: two characters per tile of 32 texels (how many strokes), then four per stroke; and the strength of the strongest one"""
    top = float(np.percentile(np.abs(e), 99.98))
    q = np.round(np.sign(e) * np.sqrt(np.minimum(np.abs(e) / top, 1)) * 31).astype(int)
    x, y = np.floor(X * 2).astype(int), np.floor(Y * 2).astype(int)
    tile, side = y // 64 * (n // TILE) + x // 64, n // TILE
    o = np.lexsort((K, tile))
    o = o[q[o] != 0]
    many = np.bincount(tile[o], minlength=side * side)
    a = np.stack([x[o] % 64, y[o] % 64, K[o], q[o] + 32], -1)
    return (CHARS[np.stack([many // 64, many % 64], -1).ravel()].tobytes() + CHARS[a.ravel()].tobytes()).decode(), round(top, 3)


def unpack(text, top, n):
    side = n // TILE
    v = np.zeros(128, int)
    v[CHARS] = np.arange(64)
    d = v[np.frombuffer(text.encode(), np.uint8)]
    many = d[:2 * side * side:2] * 64 + d[1:2 * side * side:2]
    a, tile = d[2 * side * side:].reshape(-1, 4), np.repeat(np.arange(side * side), many)
    e = (a[:, 3] - 32) / 31
    return tile % side * TILE + a[:, 0] / 2 + .25, tile // side * TILE + a[:, 1] / 2 + .25, a[:, 2], np.sign(e) * e * e * top


def draw(X, Y, K, e, own, step=1):
    i, v, w = spots(X * step, Y * step, K, own, step)
    return np.bincount(i, v * e[w], own.size).reshape(own.shape).astype(np.float32)
