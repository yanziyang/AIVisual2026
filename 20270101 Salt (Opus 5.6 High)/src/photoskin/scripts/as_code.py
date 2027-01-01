#!/usr/bin/env python3
"""The whole surface as numbers: accepted photos -> one text file, no picture in it. decoder/surface.js draws it on the graphics card.

  python as_code.py shots --out code                               # one look; paint and scraping work, the coat goes first along the borders
  python as_code.py shots --out code --wear old --paint green      # names from generate.py --variant: age, dirt and the coat as they were photographed
  python as_code.py shots --out code --maps maps --wear maps_old   # folders from unwrap.py work as well as names

Writes code/surface.json. Every visible flat piece of the model gets a coarse grid of colours, and soft strokes over all of them (strokes.py) repaint what the
maps show: a stitch, a scratch, a growth ring. What is finer is not stored: the shader makes it, with a small generator for the kind of material (KINDS) and numbers measured on the close-up of
the material, or on the photos: how strong the detail is at 0.125 to 4 mm, which way it runs, its colour. The right character, not the same lines.
A material without a generator of its own gets even noise with the measured strength and direction; the script says so. --fine brass=metal decides by hand.
"""
import argparse, gzip, hashlib, inspect, json, os, pathlib, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from bands import blur, lab, load, stop
from endless import facts
from fit import grid_draw, grid_fit
from layers import encode, grime, linear, paint, picture
from shots import Shots
from unwrap import owner, texel
import strokes

HERE = pathlib.Path(__file__).resolve().parent
SIZES = (.125, .25, .5, 1, 2, 4)  # mm, the bands of the shader
# Which generator for which word in the material's name, and its shape. The shapes were set by eye beside close-ups of oak, walnut, leather, crust and crumb; strength, direction and tint are measured.
KINDS = dict(
    wood=("wood oak walnut pine beech ash birch cherry mahogany teak maple bamboo board plank timber veneer", dict(flow=1, stretch=3, size=1.8, share=.4, motif=20, noise=(.4, .4, .32, 1, .23, .16), seen=.5)),
    hide=("leather hide strap suede saddle", dict(size=.42, share=0, motif=3.8, noise=(.4, .4, .4, 1.2, 1.6, 1.7), relief=.7)),
    metal=("brass steel iron copper bronze tin zinc aluminium metal", dict(flow=1, stretch=40, size=3, share=.25, motif=9, noise=.8)),
    glaze=("glaze glazed ceramic porcelain enamel stoneware", dict(share=.35, motif=5, noise=.62, relief=.35)),
    crust=("crust", dict(size=1.4, share=0, motif=2.4, noise=.21, relief=.25)),
    crumb=("crumb cut", dict(size=1, share=.35, motif=2.6, stretch=2, noise=.4, relief=.4)),
    cloth=("cloth fabric linen cotton canvas burlap hessian tweed textile upholstery wool", dict(flow=1, noise=(.6, .6, .5, .3, .3, .3))),  # pitch and strength of the threads are measured: threads()
    general=("", dict(size=1, share=0, motif=0, noise=(.8, .8, .8, .6, .45, .35))))
# What one octave of noise with cells of SIZES[i] mm adds to the band SIZES[k]: even noise, and noise drawn out along a grain
EVEN = np.float32([[.137, .149, .1, .055, .029, .015], [.066, .138, .149, .1, .056, .029], [.021, .067, .14, .147, .095, .056], [.006, .021, .066, .136, .138, .095], [.002, .006, .024, .075, .152, .138], [.001, .002, .006, .024, .075, .152]])
DRAWN = np.float32([[.1, .13, .118, .092, .071, .05], [.044, .102, .132, .111, .086, .07], [.012, .041, .096, .13, .133, .09], [.004, .013, .044, .103, .144, .133], [.001, .003, .011, .037, .088, .14], [.0005, .001, .003, .011, .037, .088]])
band = lambda L, wide, px, m=None: blur(L, max(wide / px / 4, .3), m) - blur(L, wide / px / 2, m)
word = lambda name: next((k for k, (v, _) in KINDS.items() if any(w.strip("0123456789s") in v.split() or w in v.split() for w in name.lower().replace("_", " ").split())), None)
LOUD = dict(wood=.94, hide=1.45, metal=.9, glaze=.5, crust=5.6, crumb=2.9)  # mean strength of the close-ups at which the motif was set
usual = lambda b, m, px: float(np.sqrt(max(np.median(blur(b * b, 6 / px, np.float32(m))[m]), 0)))  # strength of a band at an ordinary place; one row of stitches must not count for the whole hide
save = lambda f, v: pathlib.Path(f).write_text(json.dumps(v, separators=(",", ":")), encoding="utf-8", newline="\n")


def behind():
    """Stay behind whatever else runs on this machine."""
    if os.name == "nt":
        import ctypes
        ctypes.windll.kernel32.SetPriorityClass(ctypes.c_void_p(-1), 0x40)
    else:
        os.nice(10)


def cut(s, own, N):
    """The flat pieces of the atlas: x, y, w, h, mask, part, scale. The hidden ones as well, they cost next to nothing and hold the dark of a gap."""
    out = []
    for r in s.data.get("atlas", {}).get("charts") or [dict(x=0, y=0, w=1, h=1)]:
        x, y = int(r["x"] * N), int(r["y"] * N)
        w, h = min(N - x, int(np.ceil(r["w"] * N)) + 1), min(N - y, int(np.ceil(r["h"] * N)) + 1)
        o = own[y:y + h, x:x + w]
        if min(w, h) > 1 and (o > 0).any():
            part = int(np.bincount(o[o > 0]).argmax())
            if part in s.solid():
                out.append((x, y, w, h, np.float32(o == part), part, r.get("scale", 1)))
    return out


def spread(z, m):
    """Continue a piece past its outline, so that a grid of colours does not swing where nothing is known (a rim is a thin ring in a large empty square)."""
    out, have = np.where(m > 0, z, z[m > 0].mean()).astype(np.float32), m > 0
    for s in (1.5, 4, 12, 36, 108) if min(z.shape) > 3 else ():
        if have.all():
            break
        w = blur(m, s)
        new = ~have & (w > .02)
        out[new], have = (blur(z * m, s) / np.maximum(w, 1e-6))[new], have | new
    return out


def threads(L, mine, mm):
    """How far apart are the threads of a cloth, along and across, in mm, and how strongly do they show (L*)? None when the photo shows no regular weave."""
    k = blur(np.float32(mine), 3) > .97
    if k.sum() < 4000:
        return None
    y, x = (int(np.clip(v, 96, len(L) - 96)) for v in np.unravel_index(np.argmax(blur(np.float32(k), 40)), k.shape))
    z = np.s_[y - 96:y + 96, x - 96:x + 96]
    m = np.float32(mine[z])
    e = (blur(L[z], .4, m) - blur(L[z], 6, m)) * m * np.outer(np.hanning(192), np.hanning(192))
    F, f = np.abs(np.fft.fft2(e)) ** 2, np.fft.fftfreq(192)
    F /= F.sum()
    out = []
    for G in (F, F.T):  # one direction after the other: a weave has a sharp peak on both axes, noise and wood do not
        row = np.where((f > .06) & (f < .45), G[np.abs(f) < .016].sum(0), 0)
        at = f[row.argmax()]
        peak = G[np.abs(f) < .035][:, np.abs(f - at) < .02]
        out.append((at, 2 * float(G[np.abs(f) < .035][:, np.abs(f - at) < .035].sum()), peak.mean() / G[np.abs(f) < .12][:, np.abs(f - at) < .09].mean()))
    (fx, px, sx), (fy, py, sy) = out
    if min(sx, sy) < 4 or not .4 < fx / fy < 2.5:
        return None
    return mm / fx, mm / fy, float(np.sqrt((px + py) * (e * e).sum() / (np.outer(np.hanning(192), np.hanning(192)) ** 2 * m).sum()))


def tables(P, C, mm, kb, fine, step=1, hue=0, card=True):
    """A picture with three channels in the range of Lab -> grids and strokes as text, what they show (light and dark), how well it fits (one number).
    fine: texels between two knots of the grids for light and dark, and for the hue; step 2: strokes twice as large, for soft things; hue: this share of the strokes is for the colour alone"""
    n = len(C)
    ids = np.zeros((n, n), int)
    for i, (x, y, w, h, m, *_) in enumerate(P):
        ids[y:y + h, x:x + w][m > 0] = i + 1
    made = np.r_[0, [q[5] for q in P]][ids].ravel()  # the material of every texel
    knots = lambda size, step: int(np.clip(round(size / step), 1 if size < 6 else 2, 64))

    def grids(X, step):
        """One grid per piece -> tables, and the same drawn"""
        out, back = [], np.zeros((n, n), np.float32)
        for x, y, w, h, m, *_ in P:
            z = X[y:y + h, x:x + w]
            lo, hi = float(z[m > 0].min()), float(z[m > 0].max())
            if hi - lo < .5:
                g = [1, 1, round(float(z[m > 0].mean()), 1), 999, "A"]
            else:
                g = grid_fit(spread(z, m), knots(w, step), knots(h, step))
                g[2], g[3] = round(g[2], 1), round(g[3], 1)
            out.append(g)
            back[y:y + h, x:x + w] = np.where(m > 0, g[2] if g[3] == 999 else grid_draw(g, h, w), back[y:y + h, x:x + w])
        return out, back
    L, used = C[..., 0], ids > 0
    B = (L - grids(L, fine[0])[1]) * used

    def draw(B, kb, step):
        """Strokes for B within kb -> text, strength, what they show"""
        k = n // step
        count = int((kb * 1024 - 2 * (k // strokes.TILE) ** 2) // 4)
        if count < 200 or float(B[used].std()) < .3:
            return "", 0, np.zeros((n, n), np.float32)
        calm = np.sqrt(np.maximum(blur(B * B, 10, np.float32(used)), 0))  # a scratch on an even panel is seen sooner than one more line in a busy place
        loud = np.sqrt(1 + np.sqrt(np.bincount(made, (B * B).ravel()) / np.maximum(np.bincount(made), 1)))[made].reshape(n, n)  # and a coarse cloth must not take the strokes of the calm wood around it
        small = lambda v: v if step == 1 else v.reshape(k, step, k, step).mean((1, 3)).astype(np.float32)
        job = small(B), ids[step // 2::step, step // 2::step], count, small(1 / np.sqrt(1 + calm) / loud)
        q = strokes.card(*job) if card else None
        if q is None:
            behind()
            q = strokes.search(*job)
        text, top = strokes.pack(*q, k)
        return text, top, strokes.draw(*strokes.unpack(text, top, k), ids, step)
    text, top, D = draw(B, kb * (1 - hue), step)
    gL, back = grids(L - D, fine[0])
    link, E = [], np.zeros((n, n, 2), np.float32)
    for x, y, w, h, m, *_ in P:
        d, z = D[y:y + h, x:x + w][m > 0], C[y:y + h, x:x + w][m > 0]
        k = [round(float(np.clip(((z[:, c] - z[:, c].mean()) * (d - d.mean())).sum() / (((d - d.mean()) ** 2).sum() + 5), -1.5, 1.5)), 2) if top else 0 for c in (1, 2)]
        link.append(k)
        E[y:y + h, x:x + w] += np.where(m > 0, D[y:y + h, x:x + w], 0)[..., None] * np.float32(k)
    more = {}
    if hue:  # rust in a blue glaze: colour that does not follow light and dark, along the one direction that says most in each piece
        R, H, axis = C[..., 1:] - E - np.stack([grids(C[..., c] - E[..., c - 1], fine[1])[1] for c in (1, 2)], -1), np.zeros((n, n), np.float32), []
        for x, y, w, h, m, *_ in P:
            z = R[y:y + h, x:x + w]
            axis.append([round(float(v), 2) for v in np.linalg.eigh(np.cov(z[m > 0].T) if (m > 0).sum() > 8 else np.eye(2))[1][:, 1]])
            H[y:y + h, x:x + w] += np.where(m > 0, z @ np.float32(axis[-1]), 0)
        said, strong, K = draw(H, kb * hue, 2)
        if said:
            more = dict(hue=dict(axis=axis, amp=strong, strokes=said, step=2))
            for (x, y, w, h, m, *_), k in zip(P, axis):
                E[y:y + h, x:x + w] += np.where(m > 0, K[y:y + h, x:x + w], 0)[..., None] * np.float32(k)
    ga, gb = (grids(C[..., c] - E[..., c - 1], fine[1])[0] for c in (1, 2))
    head = [[*a[:4], *b[:4], *c[:4], *k] for a, b, c, k in zip(gL, ga, gb, link)]
    back += D
    f = lambda v: (v - blur(v, 12, np.float32(used)))[used]
    a, b = f(L), f(back)
    return dict(head=head, text="".join(a[4] + b[4] + c[4] for a, b, c in zip(gL, ga, gb)), amp=top, strokes=text, **(dict(step=step) if step > 1 else {}), **more), back, float((a * b).sum() / np.sqrt((a * a).sum() * (b * b).sum() + 1e-9))


def character(s, part, L, rgb, own, mm, kind, miss, weave=None):
    """The numbers for the generator of one material, and what to tell the user."""
    q, near, mine = s.parts.get(part, {}), s.data.get("swatches", {}).get(str(part)), own == part
    name = q.get("name", str(part))
    if near and (s.dir / near["photo"]).is_file():
        f, _ = load(s.dir / near["photo"])
        px, G, m, source = near["mm"] / f.shape[1], lab(f)[..., 0], None, "its close-up"
    else:  # the sharpest thing there is: the largest piece of this material in the maps
        k = blur(np.float32(mine), 3) > .97
        if k.sum() < 400:
            return dict(kind="general", bands=[0] * 6), f"{name}: too small to measure, nothing finer than its table"
        y, x = np.unravel_index(np.argmax(blur(np.float32(k), 40)), k.shape)
        y, x = (int(np.clip(v, 128, len(L) - 128)) for v in (y, x))
        z = np.s_[y - 128:y + 128, x - 128:x + 128]
        px, G, m, f, source = mm, L[z], np.float32(k[z]), rgb[z], "the photos"
    G = G if m is None else np.where(m > 0, G, (G * m).sum() / m.sum())
    use = np.ones(G.shape, bool) if m is None else m > 0
    S = [usual(band(G, v, px, m), use, px) if v > 1.8 * px else 0 for v in SIZES]
    if near:  # close-ups are drawn with more contrast than the photos of the object; a band so wide that even the photo of the whole object is sharp there sets it right
        v = max(8, 5 * mm)
        S = sharp = [q * float(np.clip(usual(band(L * mine, v, mm, np.float32(mine)), mine, mm) / max(usual(band(G, v, px, m), use, px), 1e-3), .35, 1.2)) for q in S]
    for k in range(4, -1, -1):  # no picture is sharp to its last pixel: below 6 pixels a band is at least three quarters of the next coarser one, half of it where no close-up vouches for that
        if SIZES[k] < 6 * px:
            S[k] = max(S[k] if SIZES[k] > 1.8 * px else 0, (.75 if near else .5) * S[k + 1])
    for k, v in enumerate(SIZES):  # what the map shows, the tables hold for the most part: only what they missed is added
        if v > 2.2 * mm:
            S[k] = min(S[k], usual(band(miss, v, mm, np.float32(mine)), mine, mm))
    way = facts(np.where(use[..., None], f, f[use].mean(0)).astype(np.float32))["direction"]
    if kind is None and way > .3:
        kind, extra = "general", dict(flow=1, stretch=8)
    else:
        extra = {}
    shape = KINDS[kind or "general"][1] | extra
    A = ((DRAWN if shape.get("stretch", 1) > 4 else EVEN) ** 2).T

    def octaves(S):  # which octaves of noise give these bands? From coarse to fine, and every band mostly from its own octave: the finer ones fade out from afar
        y, x = np.float32(S) ** 2, np.zeros(6)
        for k in range(5, -1, -1):
            x[k] = .6 * max(y[k] - A[k] @ x, 0) / A[k, k]
        for _ in range(3):
            x *= np.sqrt(y / np.maximum(A @ x, 1e-9))
        return np.sqrt(x)
    grain = octaves(S) * np.broadcast_to(shape["noise"], 6)  # leave room for the pebbles or pores, which add to the same bands
    if near and "seen" in shape:  # what the close-up really shows is given nearly in full
        grain = np.maximum(grain, octaves(sharp) * [shape["seen"] if 1.8 * px < v < 1 else 0 for v in SIZES])
    lin, W = np.log(np.maximum(linear(f), .004)), np.float32([.2126, .7152, .0722])
    wide = max(1., 5 * px)
    l = band(lin @ W, wide, px, m)[use]
    tint = [float(np.clip((band(lin[..., c], wide, px, m)[use] * l).sum() / max((l * l).sum(), 1e-9), .3, 2)) for c in range(3)]
    e = band(G, wide, px, m)[use]
    out = dict(kind=kind or "general", bands=[round(float(v), 2) for v in grain], tint=[round(v, 2) for v in tint], tone=round(float(np.clip(((e / max(e.std(), 1e-6)) ** 3).mean() / 2, -.6, .6) if kind else 0), 2),
               relief=round(q.get("relief", 1) * shape.get("relief", 1), 2)) | {k: v for k, v in shape.items() if k in ("flow", "stretch", "size", "share")}
    if weave:
        out |= dict(size=round(weave[0], 2), stretch=round(weave[1] / weave[0], 3), motif=round(weave[2] / .7, 1))
    elif shape["motif"]:
        out["motif"] = round(shape["motif"] * float(np.clip(np.mean(S[:4]) / LOUD[kind], .4, 1.6)), 1)
    if kind == "glaze":  # iron specks: how many small dark dots, and their colour
        C, dot = lab(f), G - blur(G, 3, m)
        low = np.min([np.roll(dot, (a, b), (0, 1)) for a in range(-2, 3) for b in range(-2, 3)], 0)
        hits = (dot == low) & (dot < -3.2 * dot[use].std()) & use
        out["share"] = round(float(np.clip(.4 * hits.sum() / max(use.sum() * px * px, 1) * 2.6 ** 2, .02, .25)), 3)
        if hits.sum() > 5:
            out["mark"] = [round(float(v), 3) for v in .6 * np.median(linear(f)[hits], 0)]
    told = f"generator '{kind}'" if kind and kind != "general" else "no generator of its own, so noise with the measured strength" + (" and direction" if extra else "")
    return out, f"{name}: {told}, measured on {source}" + ("" if near else f" (sharp to about {2.5 * px:.1f} mm; finer bands are carried on from there)")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("shots"), p.add_argument("--out", required=True, help="folder for surface.json; the maps it is made from go into out/work")
    p.add_argument("--maps", help="finished maps of the first look (otherwise unwrap.py runs first)")
    p.add_argument("--wear", metavar="LOOK", help="the older look: name of a --variant, or its folder of maps"), p.add_argument("--paint", metavar="LOOK", help="the painted look")
    p.add_argument("--kb", type=float, help="strokes of the first look, KB (default 400, about 100000 of them; 700 when a third of the surface is wood or crust, whose fine lines look waxy with fewer); the older look takes 1.14 times as much again, the coat 0.2")
    p.add_argument("--fine", action="append", default=[], metavar="MATERIAL=KIND", help=f"generator for one material, chosen by hand: {', '.join(KINDS)}"), p.add_argument("--size", type=int, default=2048, help="work at this size")
    p.add_argument("--cpu", action="store_true", help="search the strokes on the processor, minutes instead of seconds (happens by itself without Node and Chrome or Edge)")
    o = p.parse_args()
    s, N, out = Shots(o.shots), o.size, pathlib.Path(o.out)
    work, names = out / "work", {q.get("name", str(i)): i for i, q in s.parts.items()}
    want = dict(v.split("=", 1) if "=" in v else stop(f"--fine {v}: write MATERIAL=KIND") for v in o.fine)
    if set(want) - set(names) or set(want.values()) - set(KINDS):
        stop(f"--fine knows the materials {', '.join(names)} and the kinds {', '.join(KINDS)}")
    work.mkdir(parents=True, exist_ok=True)

    def maps(look, first=None):
        folder = pathlib.Path(look) if look and pathlib.Path(look).is_dir() else work / (look or "maps")
        if not folder.is_dir() or not (folder / "color.png").is_file():
            if look and look not in s.data.get("variants", {}):
                stop(f"{look} is neither a folder of maps nor a look of these shots ({', '.join(s.data.get('variants', {})) or 'there are none'})")
            r = subprocess.run([sys.executable, HERE / "unwrap.py", o.shots, "--out", folder, "--size", str(N)] + (["--variant", look, "--first", first] if look else []))
            if r.returncode:
                sys.exit(r.returncode)
        return folder
    base = maps(o.maps)
    old, coat = (maps(v, base) if v else None for v in (o.wear, o.paint))
    own = owner(s, N, None if s.data.get("atlas", {}).get("part") else picture(base, "seen", N, True))
    mm, B = texel(s, [], N) if s.data.get("atlas", {}).get("mm") else json.load(open(base / "maps.json"))["mm_per_texel"], picture(base, "color", N)
    P, C, used, notes = cut(s, own, N), lab(B), own > 0, []
    if not P:
        stop("no visible piece with a surface to measure")
    kinds, weaves = {}, {}
    for i in sorted({q[5] for q in P}):
        name = s.parts.get(i, {}).get("name", str(i))
        kinds[i] = want.get(name) or word(name)
        if kinds[i] == "cloth":
            weaves[i] = threads(C[..., 0], own == i, mm)
            if not weaves[i]:
                kinds[i] = "general"
                notes.append(f"{name}: no regular threads to measure, so it gets even noise like a material without a generator")

    if not o.kb:
        lined = np.isin(own, [i for i, k in kinds.items() if k in ("wood", "crust")])
        o.kb = 700. if lined.sum() > used.sum() / 3 else 400.

    def bare(C):
        """Without the threads of a cloth: the shader weaves them, the strokes only repaint folds and stains."""
        for i, v in weaves.items():
            if v:
                m = np.float32(own == i)
                for c in range(3):
                    C[..., c] = np.where(m > 0, blur(C[..., c], .45 * max(v[:2]) / mm, m), C[..., c])
        return C
    B, C, book = linear(B), bare(C), dict(paint=dict(color=[.156, .294, .381]))
    ao = picture(base, "ao", N, True) if (base / "ao.png").exists() else None
    mask, dirt = [np.full((N, N), .5, np.float32), np.zeros((N, N), np.float32), np.ones((N, N), np.float32) if ao is None else ao], None
    jobs = dict(base=(C, o.kb, (22, 16), 1, .15))
    if ao is None:
        notes.append("no ao.png among the maps (older capture): corners stay as bright as the rest")
    if old:
        V = linear(picture(old, "color", N))
        dirt = grime(V, B, used, mm)
        A = bare(lab(encode(np.clip(V, 0, 1))))  # with its dirt: strokes keep the soot around a knob sharp, the soft mask of the dirt layer turns it into a haze
        jobs["wear"], book["wear"] = (A, 8 / 7 * o.kb, (22, 8)), {}
        if dirt:
            mask[1], book["grime"] = dirt[0]["amount"], dirt[1]
    if coat:
        got = paint(linear(picture(coat, "color", N)), B, picture(coat, "order", N, True), used)
        if not got:
            stop(f"{coat} has no coat of one colour: almost nothing changed its hue")
        mask[0], book["paint"] = got[0]["order"], dict(color=got[1]["color"])
    else:  # the shader's rule for a coat without a photo, as a picture: it goes first along the borders of the pieces
        for x, y, w, h, *_, k in P:
            u, v = np.arange(w) + .5, (np.arange(h) + .5)[:, None]
            mask[0][y:y + h, x:x + w] = .45 + .5 * np.exp(-np.minimum(np.minimum(u, w - u), np.minimum(v, h - v)) * mm / k / 9)
    if coat or dirt or ao is not None:
        jobs["mask"] = (np.stack(mask, -1).astype(np.float32) * 100, .2 * o.kb if coat else .05 * o.kb, (18, 18), 2)  # the order of the coat needs strokes, dirt and shadows are soft
    for v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):  # the pieces already run side by side
        os.environ.setdefault(v, "2")
    print(f"repainting {len(P)} pieces with strokes, " + ("this takes some minutes" if o.cpu else "about a minute on the graphics card"), flush=True)
    made_by = "".join([inspect.getsource(tables), *(f.read_text(encoding="utf-8") for f in (HERE / "strokes.py", HERE.parent / "helpers/strokes.js"))])  # another version of the search starts afresh
    with ProcessPoolExecutor(2 if o.cpu else 1) as pool:
        keep = {k: work / f"{k}_{hashlib.sha1(j[0].tobytes() + repr((j[1:], mm, [q[:4] + q[5:] for q in P], made_by)).encode()).hexdigest()[:12]}" for k, j in jobs.items()}
        run = {k: pool.submit(tables, P, j[0], mm, *j[1:], card=not o.cpu) for k, j in jobs.items() if not keep[k].with_suffix(".json").exists()}
        for k, v in run.items():
            t, back, fits = v.result()
            np.save(keep[k].with_suffix(".npy"), np.float16(back)), save(keep[k].with_suffix(".json"), [t, fits])
        done = {k: json.loads(v.with_suffix(".json").read_text(encoding="utf-8")) for k, v in keep.items()}  # kept, so another --fine takes seconds
    L, parts = C[..., 0], {}
    miss = (L - np.float32(np.load(keep["base"].with_suffix(".npy")))) * used
    for i in sorted({q[5] for q in P}):
        fine, note = character(s, i, L, encode(B), own, mm, kinds[i], miss, weaves.get(i))
        parts[i] = dict(name=s.parts.get(i, {}).get("name", str(i)), rough=round(float(s.parts.get(i, {}).get("roughness", .8)), 3)) | fine
        notes.append(note)
    busy = []
    for x, y, w, h, m, part, k in P:  # how busy is each piece, and which way do its lines run?
        z = L[y:y + h, x:x + w]
        e = band(z, 5 * mm, mm, m) if min(w, h) > 8 else z * 0
        e = e * (blur(m, 1.5) > .95)
        gy, gx = np.gradient(blur(e, .7)) if min(w, h) > 8 else (np.ones(1), np.zeros(1))
        a, b, c = (gx * gx).sum(), (gy * gy).sum(), (gx * gy).sum()
        angle = (np.degrees(np.arctan2(2 * c, a - b)) / 2 + 90) % 180 if np.hypot(a - b, 2 * c) > .25 * (a + b) else 0
        busy.append((float(e.std()), 0 if min(angle, 180 - angle) < 6 else 90 if abs(angle - 90) < 6 else round(angle)))
    typical = {}
    for i in parts:  # by area, as the strengths above were measured; many small busy pieces must not quieten the large calm ones
        w = [(b, q[4].sum()) for (b, _), q in zip(busy, P) if q[5] == i and b > 0]
        typical[i] = sum(b * a for b, a in w) / sum(a for _, a in w) if w else 1
    more = {}  # a face seen at a slant has lost its fine grain: there the generator gives more; elsewhere a busy piece gets more than a calm one
    for k, (q, (b, _)) in enumerate(zip(P, busy)):
        r = b / max(typical[q[5]], 1e-3)
        more[k] = 1 if not b else float(np.clip((1 / r) ** .5, .8, 1.4) if parts[q[5]].get("flow") else np.clip(r, .6, 1.4))
    at = [[*q[:4], q[5], a, round(more[k], 2), round(q[6], 2)] for k, (q, (_, a)) in enumerate(zip(P, busy))]
    tidy = lambda v: {k: [round(float(q), 4) for q in w] if isinstance(w, list) else w for k, w in v.items()}
    main_part = max(parts, key=lambda i: (own == i).sum())
    save(out / "surface.json", dict(v=3, kind="surface", size=N, mm=round(float(mm * N), 2), plain=[round(float(v), 4) for v in np.median(B[own == main_part], 0)], tile=strokes.TILE, round=strokes.ROUND, long=strokes.LONG, parts=parts, layers={k: tidy(v) for k, v in book.items()}, at=at)
         | {k: v[0] for k, v in done.items()})
    raw = (out / "surface.json").read_bytes()
    print(f"wrote {out / 'surface.json'}: {len(raw) / 1024:.0f} KB, {len(gzip.compress(raw, 9)) / 1024:.0f} KB as gzip, no pictures; can be changed while it runs: {', '.join(book)}")
    print("the tables follow the maps by " + ", ".join(f"{v[1]:.2f} ({dict(base='first look', wear='older look', mask='order of the coat')[k]})" for k, v in done.items() if k != "mask" or coat) + "; 1 = the same light and dark in the same place")
    for v in notes:
        print("  " + v)


if __name__ == "__main__":
    main()
