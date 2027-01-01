#!/usr/bin/env python3
"""Turn a small picture of a material into a surface of any size whose layout never repeats.

  python endless.py peel.jpg --out peel [--crop x,y,w,h] [--mm-per-px 0.12] [--preview peel_preview.jpg]

Writes peel.webp (or .avif), an ordinary small picture that also tiles on its own, and peel.json (about 2 KB: colour axes, tables back to the
real colours, tile size). decoder/endless.js and decoder/endless.wgsl draw them in the pixel shader: three randomly shifted pieces per pixel on a
triangle grid, mixed so that the distribution of colours stays that of the sample.

It measures first whether this can work. Large motifs, curved grain and regular patterns are torn apart by it: then it prints
STOP with what to do instead and returns 2 (--force draws it anyway, --plain writes only the seamless picture).

Method: Heitz and Neyret, "High-Performance By-Example Noise using a Histogram-Preserving Blending Operator" (HPG 2018);
Deliot and Heitz, "Procedural Stochastic Textures by Tiling and Blending" (GPU Zen 2, 2019).
"""
import argparse, io, json, pathlib
from statistics import NormalDist
import numpy as np
from PIL import Image
from bands import blur, lab, load, positive, stop
from shrink import smallest, usable

KNOTS, REACH, OVERLAP = 65, 3.2, 8  # table entries, table range in sigmas, 1/8 of the picture is crossfaded to make it tile
_g = np.linspace(-6, 6, 4097)
_p = np.array([NormalDist().cdf(v) for v in _g])
linear = lambda c: np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)
encode = lambda c: np.where(c > .0031308, 1.055 * np.clip(c, .0031308, None) ** (1 / 2.4) - .055, c * 12.92)


def gauss(v):
    """Ranks -> normal distribution; equal values share one rank."""
    u, back, n = np.unique(v.ravel(), return_inverse=True, return_counts=True)
    return np.interp((np.cumsum(n) - n / 2) / v.size, _p, _g)[back].reshape(v.shape).astype(np.float32)


def even(rgb, share):
    """Take out light and blotches broader than `share` of the picture; they would betray the pieces."""
    if share <= 0:
        return rgb
    x = linear(rgb)
    low = np.stack([blur(x[..., i], share * min(x.shape[:2])) for i in range(3)], -1)
    return encode(np.clip(x * x.mean((0, 1)) / np.maximum(low, 1e-3), 0, 1))


def square(rgb, size):
    """Centre square, scaled so that `size` pixels plus the overlap fit. Never scaled up."""
    s = min(rgb.shape[:2])
    y, x = ((v - s) // 2 for v in rgb.shape[:2])
    n = min(size, s * OVERLAP // (OVERLAP + 1) // 32 * 32)
    if n < 128:
        stop(f"the sample is only {s} px wide; 288 px or more are needed (512 is good)")
    m = n + n // OVERLAP
    a = [Image.fromarray(np.float32(rgb[y:y + s, x:x + s, i])).resize((m, m), Image.Resampling.BOX if s >= 2 * m else Image.Resampling.LANCZOS) for i in range(3)]
    return np.clip(np.stack([np.asarray(v) for v in a], -1), 0, 1), s / m


def seamless(G):
    """Crossfade the overlap in the Gaussian domain; cos and sin keep the variance."""
    for _ in range(2):
        n = len(G) * OVERLAP // (OVERLAP + 1)
        b = len(G) - n
        t = ((np.arange(b) + .5) / b * np.pi / 2)[:, None, None]
        out = G[:n].copy()
        out[:b] = G[:b] * np.sin(t) + G[n:] * np.cos(t)
        G = out.transpose(1, 0, 2)
    return G


def prepare(rgb):
    """Picture with overlap -> Gaussian tile (n, n, 3) and the table that leads back to colour."""
    X = linear(np.float64(rgb))
    mean = X.reshape(-1, 3).mean(0)
    _, V = np.linalg.eigh(np.cov((X.reshape(-1, 3) - mean).T))
    V = V[:, ::-1] * np.sign(V[:, ::-1].sum(0) + 1e-9)
    C = (X - mean) @ V
    G = seamless(np.stack([gauss(C[..., i]) for i in range(3)], -1))
    q = np.interp(np.linspace(-REACH, REACH, KNOTS), _g, _p)
    lut = np.stack([np.quantile(C[..., i], q) for i in range(3)])
    lut = np.maximum.accumulate(lut + np.arange(KNOTS) * 1e-6, 1)  # strictly rising, so that it can be read backwards
    return np.stack([gauss(G[..., i]) for i in range(3)], -1), dict(mean=mean, basis=V, lut=lut)


def colour(G, t):
    """Gaussian values -> sRGB."""
    k = np.linspace(-REACH, REACH, KNOTS)
    return encode(np.clip(np.stack([np.interp(G[..., i], k, t["lut"][i]) for i in range(3)], -1) @ np.transpose(t["basis"]) + t["mean"], 0, 1))


def read_back(rgb, t):
    """What endless.js does on loading: sRGB picture -> Gaussian values."""
    C, k = (linear(np.float64(rgb)) - t["mean"]) @ t["basis"], np.linspace(-REACH, REACH, KNOTS)
    return np.stack([np.interp(C[..., i], t["lut"][i], k) for i in range(3)], -1)


def hash2(i, j):
    """Two random numbers 0..1 per grid point; the same integers as in the shaders."""
    def one(seed):
        m = np.uint32
        with np.errstate(over="ignore"):
            q = np.int64(i).astype(m) * m(0x9e3779b1) + np.int64(j).astype(m) * m(0x85ebca77) + m(seed) * m(0x3c6ef372)
            q = (q ^ (q >> m(15))) * m(0x2c1b3c6d)
            q = (q ^ (q >> m(12))) * m(0x297a2d39)
        return ((q ^ (q >> m(15))) >> m(8)) / 16777216
    return one(1), one(2)


def pieces(x, y, t):
    """x, y in sample widths -> three lots of (weight, u, v). Mirrors endless_pieces() in the shaders."""
    H, a = t["hex"], np.radians(t["axis"])
    u, v = (x - y / np.sqrt(3)) / H, 2 * y / np.sqrt(3) / H
    iu, iv = np.floor(u), np.floor(v)
    fu, fv = u - iu, v - iv
    up = fu + fv < 1
    W = [np.where(up, 1 - fu - fv, fu + fv - 1), np.where(up, fu, 1 - fu), np.where(up, fv, 1 - fv)]
    P = [(np.where(up, 0, 1),) * 2, (np.where(up, 1, 0), np.where(up, 0, 1)), (np.where(up, 0, 1), np.where(up, 1, 0))]
    W = [w ** t["sharp"] for w in W]
    n, out = np.sqrt(sum(w * w for w in W)), []
    for w, (du, dv) in zip(W, P):
        ci, cj = iu + du, iv + dv
        r, s = hash2(ci, cj)
        if t["shift"] == "along":
            out.append((w / n, x + r * np.cos(a), y + r * np.sin(a)))
        elif t["rotate"]:
            cx, cy, th = (ci + cj / 2) * H, cj * np.sqrt(3) / 2 * H, hash2(ci + 7919, cj)[0] * 2 * np.pi
            c, d = np.cos(th), np.sin(th)
            out.append((w / n, (x - cx) * c - (y - cy) * d + r, (x - cx) * d + (y - cy) * c + s))
        else:
            out.append((w / n, x + r, y + s))
    return out


def fetch(G, u, v):
    """Bilinear, wrapping, texel centres at (i + .5) / n like a graphics card."""
    n = len(G)
    x, y = u * n - .5, v * n - .5
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    f, g = (x - i)[..., None], (y - j)[..., None]
    at = lambda a, b: G[(j + b) % n, (i + a) % n]
    return (at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - g) + (at(0, 1) * (1 - f) + at(1, 1) * f) * g


def draw(G, t, n, m=None, at=(0, 0)):
    """n x m pixels at the scale of the sample -> sRGB"""
    y, x = (np.mgrid[0:m or n, 0:n] + .5) / len(G)
    return colour(sum(w[..., None] * fetch(G, u, v) for w, u, v in pieces(x + at[0], y + at[1], t)), t)


# ---------------------------------------------------------------- can it work?

def light(rgb):
    return lab(np.float32(rgb))[..., 0]


def repeat(L, beyond, grain=None):
    """Highest peak of the autocorrelation farther away than `beyond` pixels: 1 = an exact copy, 0 = nothing comes back. -> peak, (dx, dy)
    grain = angle of long lines; they are alike along themselves without repeating, so 15 degrees around it do not count."""
    d = L - blur(L, 24)
    h, w = d.shape
    f = np.fft.rfft2(d, (2 * h, 2 * w))
    c = np.fft.irfft2(abs(f) ** 2, (2 * h, 2 * w))[:h, :]
    c = np.roll(c, w // 2, 1)[:h * 5 // 8, :w]
    y, x = np.mgrid[0:c.shape[0], 0:w]
    x = x - w // 2
    c = c / ((h - y) * (w - abs(x))) / (d * d).mean()
    c[(np.hypot(x, y) < beyond) | (abs(x) > w * .45)] = 0
    if grain is not None:
        c[abs((np.degrees(np.arctan2(y, x)) - grain + 90) % 180 - 90) < 15] = 0
    k = np.unravel_index(c.argmax(), c.shape)
    return float(c.max()), (int(x[k]), int(y[k]))


def tensor(L, s):
    """Direction field smoothed over s pixels -> energy, double-angle vector (length = how clearly directed, 0..1)"""
    gy, gx = np.gradient(blur(L, 1))
    a, b, c = blur(gx * gx, s), blur(gy * gy, s), blur(gx * gy, s)
    e = a + b + 1e-6
    return e, (a - b) / e, 2 * c / e


def lines(L, n):
    """Walk along the lines of the pattern: how much of the starting brightness is still there after 0.15 to 0.25 sample widths?"""
    _, p, q = tensor(L, n / 110)
    d, h = blur(L, 1) - blur(L, n / 40), n / 224
    look = lambda A, x, y: A[np.clip(np.rint(y).astype(int), 0, L.shape[0] - 1), np.clip(np.rint(x).astype(int), 0, L.shape[1] - 1)]
    x0, y0 = np.random.default_rng(0).uniform(0, 1, (2, 12000)) * np.array(L.shape[::-1])[:, None]
    v0, top = look(d, x0, y0), np.zeros(3)
    for way in (1, -1):
        x, y, px, py = x0, y0, None, None
        for i in range(57):
            if i >= 34:
                ok = (x > 1) & (x < L.shape[1] - 2) & (y > 1) & (y < L.shape[0] - 2)
                v = look(d, x, y)[ok]
                top += (v0[ok] * v).sum(), (v0[ok] ** 2).sum(), (v * v).sum()
            t = np.arctan2(look(q, x, y), look(p, x, y)) / 2 + np.pi / 2
            dx, dy = np.cos(t), np.sin(t)
            f = way if px is None else np.where(dx * px + dy * py < 0, -1, 1)
            px, py = dx * f, dy * f
            x, y = x + px * h, y + py * h
    return float(top[0] / np.sqrt(top[1] * top[2]))


def facts(rgb):
    """What kind of pattern is it?"""
    L, n = light(rgb), min(rgb.shape[:2])
    e, p, q = tensor(L, n / 40)
    P, Q, k = (e * p).sum() / e.sum(), (e * q).sum() / e.sum(), np.hypot(p, q)
    turn = np.degrees(np.arctan2(q * P - p * Q, p * P + q * Q)) / 2
    d = blur(L, n / 56) - blur(L, n / 28)
    axis = float((np.degrees(np.arctan2(Q, P)) / 2 + 90) % 180)
    peak, step = repeat(L, .12 * n, axis if np.hypot(P, Q) > DIRECTED else None)
    y, x = np.unravel_index(abs(d).argmax(), d.shape)
    return dict(direction=float(np.hypot(P, Q)), axis=axis, bend=float(np.sqrt((e * k * turn ** 2).sum() / (e * k).sum())),
                lines=lines(L, n), regular=peak, step=step, mark=float((d ** 4).mean() / (d * d).mean() ** 2), mark_at=(round(float(x) / n, 2), round(float(y) / n, 2)))


# Limits, set by eye on 16 samples (peel, two leathers, skin, three crops of weathered pine, two of oak, plaster, drawn wood, brick, four sizes of
# cobbles). A small set: look at --preview before you trust a yes or a no.
REGULAR, DIRECTED, BENT, LONG, KEEP, MARK = .5, .4, 11, .15, .85, 5.5


def advise(f):
    """-> 'any' / 'along' / None, reason"""
    if f["regular"] > REGULAR:
        dx, dy = f["step"]
        return None, (f"this pattern is regular: it comes back after ({dx}, {dy}) px (likeness {f['regular']:.2f}). Shifted pieces would tear it. "
                      "Tile it plainly: crop whole periods and use the picture with RepeatWrapping")
    if f["direction"] > DIRECTED and f["bend"] > BENT:
        return None, (f"the grain is curved (it swings by {f['bend']:.0f} degrees, limit {BENT}); pieces would cut the curves into scales. "
                      "Crop a straighter part, use --plain, or keep one large picture of the whole board")
    if f["direction"] > DIRECTED and f["lines"] > LONG:
        return "along", "long straight grain: pieces move along it only"
    if f["lines"] > LONG:
        return None, (f"large motifs or long lines without one direction (likeness {f['lines']:.2f} after a fifth of the picture, limit {LONG}); every piece would cut them. "
                      "Take the sample from farther away so that the motifs are smaller, or use --plain")
    return "any", "small pattern without long lines"


def table(t, name, n):
    """The json for the decoders; about 2 KB."""
    r = lambda v, k: np.round(np.asarray(v, float), k).tolist()
    return dict(kind="endless", image=name, size=n, mm=t.get("mm"), hex=t["hex"], sharp=t["sharp"], shift=t["shift"], axis=round(t["axis"], 1), rotate=bool(t["rotate"]),
                mean=r(t["mean"], 5), basis=r(t["basis"], 5), reach=REACH, lut=r(t["lut"], 5))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("sample", help="photo or drawing of the material, seen straight on"), p.add_argument("--out", required=True, help="name without ending")
    p.add_argument("--crop", help="x,y,w,h in pixels"), p.add_argument("--size", type=int, default=448, help="largest side of the stored picture (default 448, at most 512)")
    p.add_argument("--mm-per-px", type=positive, help="real size of a pixel of the sample; stored as the width of the picture in mm")
    p.add_argument("--shift", choices=("auto", "any", "along"), default="auto", help="along = pieces move along the grain only")
    p.add_argument("--rotate", choices=("auto", "yes", "no"), default="auto", help="turn the pieces too; auto = only when the pattern has no direction at all")
    p.add_argument("--hex", type=positive, default=.4, help="size of a piece, share of the picture (default 0.4)"), p.add_argument("--sharp", type=positive, default=4, help="how narrow the seams are (default 4)")
    p.add_argument("--even", type=float, default=.09, help="take out light and blotches broader than this share of the picture (default 0.09, 0 = off)")
    p.add_argument("--keep", type=float, default=.9, help="band match the stored picture must reach (default 0.9)"), p.add_argument("--formats", default="webp", help="webp, avif or both (default webp)")
    p.add_argument("--preview", help="picture: plain tiling | endless, 3 x 3 samples each"), p.add_argument("--maps", action="store_true", help="also write the Gaussian picture as png for other engines (value = (v - 0.5) * 6.4 sigmas; the way back is lut in the json)")
    p.add_argument("--plain", action="store_true", help="only the seamless picture"), p.add_argument("--force", action="store_true", help="go on although the pattern is unsuitable")
    o = p.parse_args()
    if not 128 <= o.size <= 512:
        stop("--size must be between 128 and 512; a larger sample is no longer a small file")
    rgb, alpha = load(o.sample)
    if alpha.min() < 1:
        stop("the sample has transparent pixels; crop a filled part")
    if o.crop:
        x, y, w, h = map(int, o.crop.split(","))
        if min(x, y) < 0 or y + h > rgb.shape[0] or x + w > rgb.shape[1]:
            stop(f"--crop leaves the picture ({rgb.shape[1]} x {rgb.shape[0]})")
        rgb = rgb[y:y + h, x:x + w]
    q, scale = square(rgb, o.size // 32 * 32)
    f = facts(even(q, o.even))
    shift, why = advise(f)
    print(f"direction {f['direction']:.2f} at {f['axis']:.0f} deg, swing {f['bend']:.0f} deg, long lines {f['lines']:.2f}, regular {f['regular']:.2f} -> {why if shift else 'not suitable'}")
    if not shift and not (o.plain or o.force):
        stop(why + ". (--force draws it anyway)")
    if f["mark"] > MARK:
        print(f"note: one mark stands out near ({f['mark_at'][0]:.0%}, {f['mark_at'][1]:.0%}) of the crop. It will turn up again and again; crop without it if you can")
    G, t = prepare(even(q, o.even))
    n, auto = len(G), shift or "any"
    t.update(hex=o.hex, sharp=o.sharp, axis=f["axis"], shift=auto if o.shift == "auto" else o.shift, rotate=False)
    t["rotate"] = t["shift"] == "any" and (o.rotate == "yes" or o.rotate == "auto" and f["direction"] < .1)
    if o.mm_per_px:
        t["mm"] = round(n * scale * o.mm_per_px, 3)
    tile = colour(G, t)
    im = Image.fromarray(np.uint8(tile * 255 + .5))
    b = smallest(im, usable(o.formats.split(",")), (1,), o.keep)
    out = pathlib.Path(o.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    if b:
        data, name, how = b["data"], f"{out.name}.{b['kind']}", f"{b['kind']} {'exact' if b['quality'] > 100 else 'q' + str(b['quality'])}, band match {min([r['match'] for r in b['report']['bands'] if not r['unseen']], default=1):.2f} or better"
    else:
        s = io.BytesIO()
        im.save(s, "PNG", optimize=True)
        data, name, how = s.getvalue(), f"{out.name}.png", "png, nothing lossy kept the detail"
    out.with_name(name).write_bytes(data)
    print(f"wrote {out.with_name(name)}: {n} x {n} px, {len(data) / 1024:.1f} KB ({how})")
    P = np.tile(tile, (3, 3, 1))
    if o.plain:
        return
    text = json.dumps(table(t, name, n), separators=(",", ":"))
    out.with_name(out.name + ".json").write_text(text, encoding="utf-8", newline="\n")
    t.update({k: np.array(v) for k, v in json.loads(text).items() if k in ("mean", "basis", "lut")})
    G = read_back(np.asarray(Image.open(io.BytesIO(data)).convert("RGB")) / 255, t)  # from here on what the shader will see
    E = draw(G, t, 3 * n)
    a, c = (repeat(light(x), n * .5)[0] for x in (P, E))
    print(f"wrote {out}.json: {len(text) / 1024:.1f} KB, pieces move {'along ' + format(t['axis'], '.0f') + ' deg only' if t['shift'] == 'along' else 'anywhere'}{', turned' if t['rotate'] else ''}")
    print(f"repeat, 3 x 3 samples (1 = exact copy, 0 = nothing comes back): plain tiling {a:.2f}, endless {c:.2f}")
    if f["lines"] > LONG:
        k = lines(light(E[:2 * n, :2 * n]), n) / f["lines"]
        print(f"long lines kept: {k:.0%}" + ("" if k >= KEEP else "  <- the pieces cut the grain; look closely, or use --plain"))
    if t["shift"] == "along":
        print("note: across the grain the picture still comes back after every width; lay it as boards narrower than that, each with its own offset")
    if o.maps:
        Image.fromarray(np.uint8(np.clip(G / (2 * REACH) + .5, 0, 1) * 255 + .5)).save(out.with_name(out.name + "_gaussian.png"))
    if o.preview:
        Image.fromarray(np.uint8(np.hstack([P, np.ones((3 * n, 12, 3)), E]) * 255 + .5)).save(o.preview, quality=90)


if __name__ == "__main__":
    main()
