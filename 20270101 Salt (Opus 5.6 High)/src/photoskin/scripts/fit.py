#!/usr/bin/env python3
"""Turn an aligned target into a small text table: a coarse colour grid + soft strokes + a little grain.

  python fit.py target.png --mm-per-px 0.12 --out table.json --decoded back.png --demo page.html

Second round, after you drew the table in your own renderer and took the same shot again:
  python fit.py target.png --mm-per-px 0.12 --render shot.png --previous table.json --out table2.json
fits (previous table + what is still missing), so the renderer's own losses are paid back.
"""
import argparse, json, pathlib, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from bands import blur, fast, lab, load, measure, pair, positive, rgb, save, show, split, stop

HERE = pathlib.Path(__file__).resolve().parent
CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
COLS, SUB, CUT = 16, 64, np.exp(-4.5)   # tiles across; steps per tile; strokes end at 3 sigma
ROUND = [.04, .07, .115, .19]           # stroke radii in tiles; none may reach further than one tile
LONG = [[.035, .11], [.035, .26], [.06, .19], [.07, .33], [.12, .31]]  # across, along; 12 directions each

text = lambda v: "".join(CHARS[i] for i in np.asarray(v, int).ravel())
values = lambda s: np.array([CHARS.index(c) for c in s])


def spline(n, g, size):
    """(n, g) matrix: cubic B-spline with g knots over `size` pixels, read at n pixel centres."""
    z = (np.arange(n) + .5) / size * g - .5
    i, W = np.floor(z).astype(int), np.zeros((n, g))
    f = z - i
    for k, w in enumerate(((1 - f) ** 3, 3 * f ** 3 - 6 * f * f + 4, -3 * f ** 3 + 3 * f * f + 3 * f + 1, f ** 3)):
        np.add.at(W, (np.arange(n), np.clip(i + k - 1, 0, g - 1)), w / 6)
    return W


def grid_fit(x, gx, gy):
    c = np.linalg.pinv(spline(x.shape[0], gy, x.shape[0])) @ x @ np.linalg.pinv(spline(x.shape[1], gx, x.shape[1])).T
    lo, hi = float(c.min()), float(max(c.max(), c.min() + 1e-3))
    return [gx, gy, round(lo, 3), round(hi, 3), text(np.round((c - lo) / (hi - lo) * 63))]


def grid_draw(g, h, w):
    c = g[2] + values(g[4]).reshape(g[1], g[0]) / 63 * (g[3] - g[2])
    return (spline(h, g[1], h) @ c @ spline(w, g[0], w).T).astype(np.float32)


def shape(t, k):
    """-> across, along, angle; in tiles"""
    if k < len(t["round"]):
        return t["round"][k], t["round"][k], 0.
    j, q = divmod(k - len(t["round"]), 12)
    return *t["long"][j], q * np.pi / 12


def stroke(t, x, y, k, px, h, w):
    """One stroke (centre in tiles) as flat pixel indices and values."""
    a, l, th = shape(t, k)
    c, s = np.cos(th), np.sin(th)
    rx, ry = 3 * np.hypot(l * c, a * s), 3 * np.hypot(l * s, a * c)
    x0, x1 = max(0, int((x - rx) * px)), min(w, int((x + rx) * px) + 2)
    y0, y1 = max(0, int((y - ry) * px)), min(h, int((y + ry) * px) + 2)
    u, v = (np.arange(x0, x1) + .5) / px - x, ((np.arange(y0, y1) + .5) / px - y)[:, None]
    g = np.maximum(0, np.exp(-.5 * (((u * c + v * s) / l) ** 2 + ((v * c - u * s) / a) ** 2)) - CUT)
    i = (np.arange(y0, y1)[:, None] * w + np.arange(x0, x1))
    return i[g > 0], g[g > 0].astype(np.float32)


def noise(h, w, n, seed):
    """Value noise, n lattice points across; the same integers as in decode.js and decode.wgsl."""
    x, y = (np.arange(w) + .5) / w * n - .5, (np.arange(h) + .5) / w * n - .5
    i, j = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    f, g = (lambda z: z * z * (3 - 2 * z))(x - i), (lambda z: z * z * (3 - 2 * z))(y - j)[:, None]
    big = np.uint64(0xffffffff)

    def at(a, b):
        q = (a.astype(np.uint64) * np.uint64(0x9e3779b1) + b.astype(np.uint64)[:, None] * np.uint64(0x85ebca77) + np.uint64(seed * 0x3c6ef372)) & big
        q = ((q ^ (q >> np.uint64(15))) * np.uint64(0x2c1b3c6d)) & big
        q = ((q ^ (q >> np.uint64(12))) * np.uint64(0x297a2d39)) & big
        return (q ^ (q >> np.uint64(15))) / 2147483648. - 1
    i, j = i + 1, j + 1
    return ((at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g).astype(np.float32)


def strokes_of(t):
    n, d = values(t["count"]), values(t["strokes"]).reshape(-1, 4)
    tile = np.repeat(np.arange(len(n)), n)
    e = (d[:, 3] - 32) / 31
    return tile % COLS + (d[:, 0] + .5) / SUB, tile // COLS + (d[:, 1] + .5) / SUB, d[:, 2], np.sign(e) * e * e * t["amp"]


def decode(t, w, base=1, strokes=1, grain=1):
    """Table -> Lab image, w pixels wide."""
    h = max(1, round(w * t["mm"][1] / t["mm"][0]))
    g = [grid_draw(t[c], h, w) for c in "Lab"]
    d = np.zeros(h * w, np.float32)
    for x, y, k, e in zip(*strokes_of(t)):
        i, v = stroke(t, x, y, k, w / COLS, h, w)
        d[i] += v * e
    d = strokes * d.reshape(h, w) + grain * sum(a * noise(h, w, COLS * 32 >> q, q + 1) for q, a in enumerate(t["grain"]))
    g = [m + base * (c - m) for c in g for m in [c.mean()]]
    return np.stack([g[0] + d, g[1] + t["link"][0] * d, g[2] + t["link"][1] * d], -1)


def solve(B, m, i, v, at, e, rounds=25):
    """Best strengths for all strokes together: conjugate gradient on the least squares problem."""
    n = np.diff(np.r_[at, len(i)])
    A = lambda e: np.bincount(i, v * np.repeat(e, n), B.size) * m
    T = lambda r: np.add.reduceat((r * m)[i] * v, at)
    r = T(B * m - A(e)) - .02 * e
    p, rr = r, r @ r
    for _ in range(rounds):
        q = T(A(p)) + .02 * p
        s = rr / (p @ q + 1e-12)
        e, r = e + s * p, r - s * q
        new = r @ r
        p, rr = r + new / (rr + 1e-12) * p, new
    return e, B - np.bincount(i, v * np.repeat(e, n), B.size)


def search(B, m, t, count, rounds=36, least=1):
    """Greedy matching: where would which stroke remove the most? Solve all strengths again every few rounds."""
    h, w = B.shape
    px, pad = w / COLS, int(np.ceil(w / COLS)) + 2
    rows, kinds = int(np.ceil(h / px)), len(t["round"]) + 12 * len(t["long"])
    H, W = fast(h + pad), fast(w + pad)
    fy, fx = np.fft.fftfreq(H)[:, None], np.fft.rfftfreq(W)[None]
    lift = (.0015 + fx * fx + fy * fy).astype(np.float32)  # weigh fine detail up, or big soft blobs eat the budget
    F, E = [], []
    for k in range(kinds):
        z = np.zeros((H, W), np.float32)
        i, v = stroke(t, (W // 2 + .5) / px, (H // 2 + .5) / px, k, px, H, W)
        z.ravel()[i] = v
        f = np.conj(np.fft.rfft2(np.roll(z, (-(H // 2), -(W // 2)), (0, 1))))
        E.append(np.sqrt(np.fft.irfft2(np.abs(f) ** 2 * lift, (H, W))[0, 0]))
        F.append((f * lift / E[-1]).astype(np.complex64))
    left, full = B * m, np.zeros(rows * COLS, int)
    P, I, V, e, per = [], [], [], np.zeros(0), int(np.ceil(count / rounds))
    pool = ThreadPoolExecutor(4)
    for turn in range(3 * rounds):
        S = np.fft.rfft2(left, (H, W))

        def part(ks):
            best, kind = np.zeros((h, w), np.float32), np.zeros((h, w), np.int16)
            for k in ks:
                c = np.fft.irfft2(S * F[k], (H, W))[:h, :w].astype(np.float32)
                g = np.abs(c) > np.abs(best)
                best[g], kind[g] = c[g], k
            return best, kind
        (best, kind), *others = pool.map(part, np.array_split(np.arange(kinds), 4))
        for c, k in others:
            g = np.abs(c) > np.abs(best)
            best[g], kind[g] = c[g], k[g]
        s = np.abs(best) * (m > .5)
        top = s
        for ax in (0, 1):
            q = np.pad(top, 4, constant_values=0)
            top = np.max([np.roll(q, o, ax) for o in range(-4, 5)], 0)[4:-4, 4:-4]
        y, x = np.nonzero((s >= top) & (s > 0))
        added = []
        for j in np.argsort(-s[y, x])[:per * 2]:
            if len(added) == min(per, count - len(P)):
                break
            q, c = [], (int(y[j]), int(x[j]))
            for ax, v in enumerate(c):  # sub-pixel peak, then the table's own steps
                a, b = (s[tuple(np.clip(np.add(c, np.eye(2, dtype=int)[ax] * o), 0, (h - 1, w - 1)))] for o in (-1, 1))
                u = (v + .5 + np.clip(.5 * (b - a) / (2 * s[c] - a - b + 1e-9), -.5, .5)) / px
                q.append(min(int(u * SUB), (rows if ax == 0 else COLS) * SUB - 1))
            tile = q[0] // SUB * COLS + q[1] // SUB
            if full[tile] == 63:
                continue
            i, v = stroke(t, (q[1] + .5) / SUB, (q[0] + .5) / SUB, kind[c], px, h, w)
            if not len(i):  # on a very narrow piece a rounded stroke can miss every pixel
                continue
            full[tile] += 1
            added.append((tile, q[1] % SUB, q[0] % SUB, kind[c]))
            e = np.r_[e, .8 * best[c] / E[kind[c]]]
            left.ravel()[i] -= v * e[-1]
            I.append(i), V.append(v)
        P += added
        done = len(P) >= count or not added
        if done or turn % 6 == 5:
            at = np.r_[0, np.cumsum([len(i) for i in I])[:-1]]
            e, r = solve(B.ravel(), m.ravel(), np.concatenate(I), np.concatenate(V), at, e, 40 if done else 12)
            soft = blur(r.reshape(h, w).astype(np.float32), w / 48, m)  # belongs to the grid, which is fitted again at the end
            B, left = B - soft, (r.reshape(h, w) - soft).astype(np.float32) * m
        if least:
            print(f"\r{len(P)} / {count} strokes", end="", file=sys.stderr)
        if done:
            break
    if least:
        print(file=sys.stderr)
    pool.shutdown()
    return np.array(P), e


def fit(goal, m, mm, kb=11.5, grain=True, least=50, knots=24):
    """goal: Lab image; mm: its size (width, height); least: fewer strokes than this are an error; knots: colour grid -> table"""
    h, w = goal.shape[:2]
    goal = np.stack([goal[..., i] * m + blur(goal[..., i], w / 24, m) * (1 - m) for i in range(3)], -1)
    gy = lambda g: max(2 if knots < 24 else 4, round(g * h / w))
    t = dict(v=1, mm=[round(v, 3) for v in mm], round=ROUND, long=LONG)
    for c, g in zip("Lab", (knots, knots // 2, knots // 2)):
        t[c] = grid_fit(goal[..., "Lab".index(c)], g, gy(g))
    t.update(link=[0, 0], amp=0, grain=[0, 0], count="", strokes="")
    rows = int(np.ceil(h / w * COLS))
    count = int((kb * 1024 - len(json.dumps(t, separators=(",", ":"))) - rows * COLS - 60) // 4)
    count = max(count, 0)
    if count < least:
        stop(f"--kb {kb} leaves no room for strokes")
    if count < 20:
        return t | dict(count="A" * (rows * COLS))
    P, e = search(goal[..., 0] - grid_draw(t["L"], h, w), m, t, count, least=least)
    top = np.percentile(np.abs(e), 99.7)
    q = np.round(np.sign(e) * np.sqrt(np.minimum(np.abs(e) / top, 1)) * 31).astype(int)
    P, q = P[q != 0], q[q != 0]
    o = np.argsort(P[:, 0], kind="stable")
    t.update(amp=round(float(top), 3), count=text(np.bincount(P[:, 0], minlength=rows * COLS)), strokes=text(np.column_stack([P[:, 1:], q + 32])[o]))
    d = decode(t, w, 0)[..., 0] - decode(t, w, 0, 0)[..., 0]
    t["L"] = grid_fit(goal[..., 0] - d, knots, gy(knots))
    fine = lambda x: (x - blur(x, w / 24, m)) * m
    e = fine(d)
    t["link"] = [round(float((e * fine(goal[..., i])).sum() / ((e * e).sum() + 1e-6)), 3) for i in (1, 2)]
    for i in (1, 2):
        t["Lab"[i]] = grid_fit(goal[..., i] - t["link"][i - 1] * d, knots // 2, gy(knots // 2))
    if grain:  # what the strokes cannot follow comes back as noise of the right strength
        power = lambda x: np.array([(b ** 2).sum() / m.sum() for b in split(x, m, (1, 2))])
        lost = np.maximum(0, power(goal[..., 0]) - power(decode(t, w)[..., 0]))
        N = np.stack([power(noise(h, w, COLS * 32 >> i, i + 1)) for i in (0, 1)], 1)
        a = np.linalg.solve(N, lost)
        if a.min() < 0:
            a = np.where(a < 0, 0, np.maximum(0, (N * lost[:, None]).sum(0) / (N * N).sum(0)))
        t["grain"] = [round(float(v), 3) for v in np.sqrt(a)]
    return t


def resize(x, w, h):
    return np.stack([np.asarray(Image.fromarray(x[..., i]).resize((w, h), Image.Resampling.LANCZOS)) for i in range(x.shape[-1])], -1)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("target", help="aligned target (output of align.py), or a straight-on photo of a flat patch")
    p.add_argument("--mm-per-px", type=positive, required=True, help="real size of one target pixel; photograph a ruler, do not guess")
    p.add_argument("--out", required=True, help="table, JSON")
    p.add_argument("--crop", help="x,y,width,height in target pixels: fit only this patch")
    p.add_argument("--mask", help="white = use")
    p.add_argument("--kb", type=positive, default=11.5, help="size limit of the table (default 11.5)")
    p.add_argument("--no-grain", action="store_true", help="leave the noise out (it also copies camera noise)")
    p.add_argument("--render", help="your latest shot, same frame as the target"), p.add_argument("--previous", help="the table that shot was drawn with")
    p.add_argument("--gain", type=float, default=.8, help="share of the difference to add back per round (default 0.8)")
    p.add_argument("--decoded", help="write the table drawn back as an image")
    p.add_argument("--demo", help="write a self-contained page with the surface on a turning ball"), p.add_argument("--title", default="A surface")
    o = p.parse_args()
    if bool(o.render) != bool(o.previous):
        stop("--render and --previous belong together")
    if o.render:
        A, B, m = pair(o.target, o.render, o.mask)
    else:
        a, m = load(o.target)
        A = B = lab(a)
        m = m * load(o.mask)[0][..., 0] if o.mask else m
    if o.crop:
        x, y, w, h = map(int, o.crop.split(","))
        if x < 0 or y < 0 or x + w > A.shape[1] or y + h > A.shape[0]:
            stop("--crop reaches outside the image")
        A, B, m = (z[y:y + h, x:x + w] for z in (A, B, m))
    h, w = m.shape
    if w < 256 or not .25 <= h / w <= 4:
        stop(f"the patch is {w}x{h}; it needs to be at least 256 px wide and no longer than 4:1")
    if m.mean() < .5:
        stop("less than half of the patch is usable; choose one with --crop x,y,width,height")
    mm, W = (w * o.mm_per_px, h * o.mm_per_px), min(w, 512)
    H = round(W * h / w)
    if W < w:
        print(f"working at {W} px: detail below {2 * mm[0] / W:.2f} mm is not kept. Crop a smaller patch to go finer.")
        A, B, m = resize(A, W, H), resize(B, W, H), np.clip(resize(m[..., None], W, H)[..., 0], 0, 1)
    goal = A
    if o.render:
        old = json.load(open(o.previous))
        if abs(old["mm"][0] / mm[0] - 1) > .01 or abs(old["mm"][1] / mm[1] - 1) > .01:
            stop(f"the previous table covers {old['mm']} mm, this patch {[round(v, 2) for v in mm]} mm; use the same --crop and --mm-per-px")
        goal = resize(decode(old, W), W, H) + o.gain * (A - B)
    t = fit(goal, m, mm, o.kb, not o.no_grain)
    s = json.dumps(t, separators=(",", ":"))
    open(o.out, "w", newline="\n").write(s)
    back = resize(decode(t, W), W, H)
    print(f"wrote {o.out}: {len(s) / 1024:.1f} KB, {len(t['strokes']) // 4} strokes, {mm[0]:.1f} x {mm[1]:.1f} mm")
    print("table against the " + ("target plus the fed-back difference:" if o.render else "target:"))
    show(measure(goal, back, m, mm[0] / W))
    if o.decoded:
        save(o.decoded, rgb(resize(back, w, h) if W < w else back))
    if o.demo:
        page = (HERE / "../decoder/demo.html").read_text(encoding="utf-8")
        for k, v in (("TITLE", o.title.replace("<", "&lt;")), ("TABLE", s), ("WGSL", (HERE / "../decoder/decode.wgsl").read_text(encoding="utf-8")),
                     ("DECODE", (HERE / "../decoder/decode.js").read_text(encoding="utf-8").replace("export ", ""))):
            page = page.replace(f"/*{k}*/", v)
        open(o.demo, "w", encoding="utf-8", newline="\n").write(page)
        print("wrote", o.demo)


if __name__ == "__main__":
    main()
