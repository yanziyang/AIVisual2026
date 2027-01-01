#!/usr/bin/env python3
"""Turn whole looks (unwrap.py --variant) into thin layers over the first look, which can then be changed while the page runs.

  python layers.py maps --paint maps_green --wear maps_old --grime maps_old --out layers
  python shrink.py maps --out layers/base                      # the first look itself stays an ordinary set of maps

paint   one coat in one colour. Stored: where and in which order it comes off, and its light and dark. The colour is free afterwards.
wear    the same material, older. Stored: light and dark, the order of ageing, a coarse hue; the colours sit in a short table.
grime   dirt that only darkens. Stored: how much of it lies where. With the same folder as --wear the two are split.

Writes small grey pictures and layers.json, for decoder/layers.js (three.js) and decoder/layers.wgsl. Every layer is put back together and compared
with the look it came from: when the difference is large, the look holds something a layer cannot (another pattern, several colours, another
shape), and the script says so and returns 2: keep the full maps for that look. (--force writes it anyway)
"""
import argparse, io, json, pathlib
import numpy as np
from PIL import Image
from bands import blur, delta_e, lab, measure, save, stop
from shrink import encode as pack, smallest, usable

STEPS, NEVER, EDGE, DEPTH = 8, .8, .14, 2.5  # colours in the wear table; order values above NEVER are never painted; softness of a border; darkest grime = exp(-DEPTH)
THROUGH = DEPTH * np.float32([.92, 1, 1.14])  # dirt lets red through a little better than blue
LUM = np.float32([.2126729, .7151522, .0721750])
linear = lambda c: np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92).astype(np.float32)
encode = lambda c: np.where(c > .0031308, 1.055 * np.clip(c, .0031308, None) ** (1 / 2.4) - .055, c * 12.92).astype(np.float32)
smooth = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))
bright = lambda Y: np.where(Y > 216 / 24389, 116 * np.cbrt(np.maximum(Y, 1e-6)) - 16, Y * 24389 / 27).astype(np.float32) / 100  # Y -> L* / 100
unbright = lambda L: np.where(L > .08, ((np.maximum(L, 0) * 100 + 16) / 116) ** 3, L * 2700 / 24389).astype(np.float32)


def picture(folder, name, n, grey=False):
    f = next((pathlib.Path(folder) / f"{name}{e}" for e in (".png", ".webp", ".avif") if (pathlib.Path(folder) / f"{name}{e}").exists()), None)
    if not f:
        stop(f"{folder} has no {name} picture; it must come from unwrap.py" + (" --variant" if name == "order" else ""))
    im = Image.open(f).convert("L" if grey else "RGB")
    return np.asarray(im if im.width == n else im.resize((n, n), Image.Resampling.BOX if im.width > n else Image.Resampling.BILINEAR), np.float32) / 255


def spill(a, own):
    """Continue the values past the border of every part, so that smaller pictures and mipmaps do not pull in the empty space."""
    k = max(len(a) // 256, 1)
    part = lambda x: x.reshape(len(x) // k, k, len(x) // k, k).mean((1, 3))
    m, v = part(own.astype(np.float32)), part(np.where(own, a, 0).astype(np.float32))
    base, w0, out, have, s = v, m, v / np.maximum(m, 1e-4), m > .02, 1.
    while s < 20:
        w = blur(w0, s)
        new = ~have & (w > .02)
        out[new] = (blur(base, s) / np.maximum(w, 1e-4))[new]
        have |= new
        s *= 2
    out[~have] = float(a[own].mean())
    far = np.asarray(Image.fromarray(out).resize(a.shape[::-1], Image.Resampling.BILINEAR))
    return np.where(own, a, far)


def store(im, kind, formats):
    """Light and dark carry the fine detail and are kept by measure (shrink.py). The other pictures only steer; the comparison at the end judges them."""
    if kind == "shade":
        s = smallest(im, formats, (1, 2), .95)
        if s:
            return s["data"], s["kind"]
    k, q = {"shade": (1, 95), "order": (2, 78), "hue": (4, 70), "amount": (4, 80)}[kind]
    im = im.resize((im.width // k,) * 2, Image.Resampling.BOX)
    return min(((pack(im, f, q), f) for f in formats), key=lambda v: len(v[0]))


def ramp(L, table):
    """Colour for a brightness 0..1 out of STEPS colours, linear between them."""
    x = np.clip(L, 0, 1) * (STEPS - 1)
    i = np.minimum(x.astype(int), STEPS - 2)
    f = (x - i)[..., None]
    return table[i] * (1 - f) + table[i + 1] * f


def paint(V, B, order, own):
    """The coat's colour is the most common one far from the old material; a place counts as painted when its hue is nearer to that."""
    A, C = lab(encode(np.clip(V, 0, 1))), lab(encode(np.clip(B, 0, 1)))
    away = np.linalg.norm((A - C)[..., 1:], axis=-1)
    core = own & (away > np.quantile(away[own], .5))
    p = np.median(A[core][:, 1:], 0)
    d = p - C[..., 1:]
    t = ((A - C)[..., 1:] * d).sum(-1) / np.maximum((d * d).sum(-1), 9)
    cover = smooth((t - .4) / .35)
    Y = V @ LUM
    solid = own & (cover > .9)
    if solid.mean() < .05:
        return None
    y0 = float(np.median(Y[solid]))
    tint = np.median(V[solid], 0)
    tint = tint * y0 / float(tint @ LUM)
    return dict(order=np.clip(1 - cover * (1 - order * NEVER), 0, 1), shade=np.sqrt(np.clip(Y / y0 / 2, 0, 1))), dict(color=tint.tolist(), covers=round(float(cover[own].mean()), 3))


def grime(V, B, own, mm):
    """Broad darkening compared with the usual change of the look -> 0..1, the colour of the dirt, and what lies below it."""
    s = max(2.5 / mm, 2)
    q = np.log(np.maximum(blur(V @ LUM, s), 1e-4) / np.maximum(blur(B @ LUM, s), 1e-4))
    d = np.clip(-(q - np.median(q[own]) + .12) / DEPTH, 0, 1) * own
    dirty = own & (d > .1)
    if dirty.mean() < .002:
        return None
    thick = dirty & (d >= np.quantile(d[dirty], .9))
    dirt = np.median(V[thick], 0)
    dirt = dirt * min(1, .05 / max(float(dirt @ LUM), 1e-4))
    d = blur(d, s / 3)
    t = np.exp(-d[..., None] * THROUGH)
    usual = np.exp(np.median(np.log(np.maximum(V[own & (d < .05)], 1e-4) / np.maximum(B[own & (d < .05)], 1e-4)), 0))
    sure = smooth((t - .25) / .35)  # below thick dirt nothing can be seen; put the usual change of the look there
    below = np.maximum(V - dirt * (1 - t), 0) / t * sure + B * usual * (1 - sure)
    return dict(amount=d), dict(dirt=dirt.tolist(), through=THROUGH.astype(float).tolist()), below


def wear(V, order, own):
    """Colour as a function of brightness, plus one coarse number for the hue around it."""
    L = bright(V @ LUM)
    x = np.clip(L, 0, 1) * (STEPS - 1)
    i = np.minimum(x.astype(int), STEPS - 2)
    pick = np.flatnonzero(own.ravel())[::7]
    f, i, v = (x - i).ravel()[pick], i.ravel()[pick], V.reshape(-1, 3)[pick]
    M = np.zeros((len(pick), STEPS), np.float32)
    M[np.arange(len(pick)), i], M[np.arange(len(pick)), i + 1] = 1 - f, f
    grey = unbright(np.linspace(0, 1, STEPS))[:, None] * np.ones(3)
    solve = lambda M, y, k: np.linalg.solve(M.T @ M + k * np.eye(STEPS), M.T @ y)
    table = solve(M, v, 30.) + 30 * np.linalg.inv(M.T @ M + 30 * np.eye(STEPS)) @ grey
    left = V - ramp(L, table)
    rel = left / np.maximum(ramp(L, table) @ LUM, .02)[..., None]  # colour cast relative to brightness
    _, E = np.linalg.eigh(np.cov(rel.reshape(-1, 3)[pick].T))
    cast = blur((rel @ E[:, -1]).astype(np.float32), 1.5)
    k = max(float(np.quantile(abs(cast[own]), .995)), 1e-3)
    hue = np.clip(.5 + cast / k / 2, 0, 1)
    y = table @ LUM
    return dict(order=order, shade=L, hue=hue), dict(table=np.clip(table, 0, None).tolist(), cast=(np.maximum(y, .02)[:, None] * E[:, -1] * k).tolist())


# ---------------------------------------------------------------- the same mixing as in layers.js, at the full amount of a layer

def put(kind, C, m, p, amount=1.):
    """C: linear colour below -> with the layer on it. Relief and gloss are left to the shaders."""
    if kind == "paint":
        w = smooth((amount * (NEVER + EDGE) - m["order"]) / EDGE)[..., None]
        return C * (1 - w) + w * np.float32(p["color"]) * (2 * m["shade"] ** 2)[..., None]
    if kind == "wear":
        w = smooth((amount * (1 + EDGE) - m["order"]) / EDGE)[..., None]
        old = ramp(m["shade"], np.float32(p["table"])) + (m["hue"] * 2 - 1)[..., None] * ramp(m["shade"], np.float32(p["cast"]))
        return C * (1 - w) + w * np.maximum(old, 0)
    d = m["amount"]
    t = np.exp(-(d * smooth((amount * (1 + EDGE) - (1 - d)) / EDGE))[..., None] * np.float32(p["through"]))
    return C * t + np.float32(p["dirt"]) * (1 - t)


def compare(V, R, own, mm):
    A, B = (lab(encode(np.clip(x, 0, 1))) for x in (V, R))
    m = own.astype(np.float32)
    r = measure(A, B, m, mm)
    d = delta_e(A[::2, ::2][own[::2, ::2]], B[::2, ::2][own[::2, ::2]])
    return dict(match=[b["match"] for b in r["bands"]], strength=[b["ratio"] for b in r["bands"]], broad=r["colour_delta_e"], pixel=round(float(np.median(d)), 2), worst=round(float(np.quantile(d, .95)), 2))


def fits(r):
    """Limits set by eye on one object and on looks made to fail (tests/test_layers.py)."""
    if r["broad"] > 3 or r["pixel"] > 4 or r["worst"] > 14:
        return f"the colours differ too much (broad dE00 {r['broad']}, pixels {r['pixel']}, one in twenty over {r['worst']})"
    if min(r["match"][1:]) < .8 or min(r["strength"][1:]) < .75 or max(r["strength"][1:]) > 1.3:
        return f"the pattern is not the same (lowest match {min(r['match'][1:]):.2f})"
    return None


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("maps", help="folder with the first look"), p.add_argument("--out", required=True)
    for k in ("paint", "wear", "grime"):
        p.add_argument(f"--{k}", metavar="FOLDER", help=f"look to turn into {k}")
    p.add_argument("--size", type=int, default=2048, help="work at this size (default 2048)"), p.add_argument("--formats", default="webp,avif")
    p.add_argument("--sheet", help="picture: every look | the same from its layers"), p.add_argument("--force", action="store_true")
    o = p.parse_args()
    if not (o.paint or o.wear or o.grime):
        stop("name at least one look: --paint, --wear or --grime")
    n, out = o.size, pathlib.Path(o.out)
    info = pathlib.Path(o.maps) / "maps.json"
    mm = json.load(open(info))["mm_per_texel"] * (Image.open(next(pathlib.Path(o.maps).glob("color.*"))).width / n) if info.exists() else 1.
    B, H = linear(picture(o.maps, "color", n)), picture(o.maps, "height", n, True)
    own = blur((abs(H - .5) > .012).astype(np.float32), 3) > .2  # between the parts the maps are only smooth filling
    layers, checks, sheets, bad = {}, {}, [], []
    if o.grime:
        V = linear(picture(o.grime, "color", n))
        got = grime(V, B, own, mm)
        if got:
            layers["grime"], below = got[:2], got[2]
        elif o.grime != o.wear:
            stop(f"{o.grime} is nowhere darker than the first look; there is no grime in it")
        else:
            print("note: no broad dirt in this look; wear only")
    if o.wear:
        V, order = linear(picture(o.wear, "color", n)), picture(o.wear, "order", n, True)
        if o.grime == o.wear and "grime" in layers:
            V = below  # the wear without the dirt on it
        layers["wear"] = wear(np.clip(V, 0, 1), order, own)
    if o.paint:
        got = paint(linear(picture(o.paint, "color", n)), B, picture(o.paint, "order", n, True), own)
        if not got:
            stop(f"{o.paint} has no coat of one colour: almost nothing changed its hue")
        layers["paint"] = got
    out.mkdir(parents=True, exist_ok=True)
    formats, total, stored = usable(o.formats.split(",")), 0, {}
    book = dict(kind="layers", size=n, never=NEVER, edge=EDGE, layers={})
    for name, (maps, q) in layers.items():
        entry = {k: np.round(v, 5).tolist() if isinstance(v, list) else v for k, v in q.items()}
        entry["files"], back = {}, {}
        for k, a in maps.items():
            im = Image.fromarray(np.uint8(np.clip(spill(a, own), 0, 1) * 255 + .5))
            data, kind = store(im, k, formats)
            f = f"{name}_{k}.{kind}"
            (out / f).write_bytes(data)
            entry["files"][k] = f
            im2 = Image.open(io.BytesIO(data)).convert("L")
            print(f"  {f:<20}{im2.width:>5} px{len(data) / 1024:>7.0f} KB")
            total += len(data)
            back[k] = np.asarray(im2.resize((n, n), Image.Resampling.BILINEAR), np.float32) / 255
        book["layers"][name], stored[name] = entry, back
    (out / "layers.json").write_text(json.dumps(book, separators=(",", ":")), encoding="utf-8", newline="\n")
    looks = [(o.paint, ["paint"])] * bool(o.paint) + [(o.wear, ["wear"] + ["grime"] * (o.grime == o.wear and "grime" in layers))] * bool(o.wear) + [(o.grime, ["grime"])] * bool(o.grime and o.grime != o.wear)
    for folder, names in looks:
        V, R = linear(picture(folder, "color", n)), B
        for k in names:
            R = put(k, R, stored[k], book["layers"][k])
        r = checks["+".join(names)] = compare(V, R, own, mm)
        why = fits(r)
        print(f"{' + '.join(names):<14} against {pathlib.Path(folder).name}: match " + " ".join(f"{v:.2f}" for v in r["match"]) + "  strength " + " ".join(f"{v:.2f}" for v in r["strength"])
              + f"  dE00 broad {r['broad']}, pixel {r['pixel']}, one in twenty over {r['worst']}" + (f"  <- {why}" if why else ""))
        bad += [(folder, why)] * bool(why)
        if o.sheet:
            sheets.append(np.hstack([np.where(own[..., None], encode(np.clip(x, 0, 1)), .85)[::2, ::2] for x in (V, R)]))
    print(f"wrote {out}/layers.json, all layers together {(total + (out / 'layers.json').stat().st_size) / 1024:.0f} KB")
    book["check"] = checks
    (out / "layers.json").write_text(json.dumps(book, separators=(",", ":")), encoding="utf-8", newline="\n")
    if o.sheet:
        save(o.sheet, np.vstack(sheets))
    if bad and not o.force:
        for f in list(out.glob("*_*.webp")) + list(out.glob("*_*.avif")) + [out / "layers.json"]:
            f.unlink()
        stop("; ".join(f"{pathlib.Path(f).name} does not come down to layers: {w}. Keep its full maps and use apply(..., {{ looks }})" for f, w in bad))


if __name__ == "__main__":
    main()
