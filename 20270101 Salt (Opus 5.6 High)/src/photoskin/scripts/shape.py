#!/usr/bin/env python3
"""Is the model's shape right? Differences between the model and the photos in millimetres, view by view.

  python shape.py shots/ [--points points.json] [--sheet shape.jpg]
  python shape.py shots/ --zoom front:512,610        enlarge one spot of both pictures with a pixel ruler, to read coordinates

1. Outline: in which direction does the photo reach further out than the model?
2. Named points you read off by eye (there is no detector in here). points.json:
     {"nose tip":  {"model": {"front": [512, 610], "left": [430, 612]}, "photo": {"front": [512, 604], "left": [421, 607]}},
      "heel seam": {"uv": [0.41, 0.55], "photo": {"side": [220, 700]}}}
   A uv position is looked up in every view. Two or more views give one move in space, and show whether the views agree.
3. Clay: if a view has <view>_clay.png (the photo without colour, same light), shading that differs shows slopes that differ.
Views need yaw and pitch in shots.json for the move in space. Directions are those of the front view.
"""
import argparse, json
import numpy as np
from PIL import Image, ImageDraw
from bands import blur, lab, load, save, stop
from check import outline
from shots import Shots
from unwrap import basis, linear

SIDES = ["right", "upper right", "top", "upper left", "left", "lower left", "bottom", "lower right"]


def axes(view):
    """Right, up and towards-the-camera of a view, in the axes of the front view."""
    a, e = np.radians(view.get("yaw", 0)), np.radians(view.get("pitch", 0))
    return np.array([[np.cos(a), 0, -np.sin(a)], [-np.sin(a) * np.sin(e), np.cos(e), -np.cos(a) * np.sin(e)], [np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)]])


def outlines(s, names):
    print("\nOutline, largest difference per direction, mm (+ = the photo reaches further out, the model must grow there; - = shrink; . = no clear edge; ? = near the search limit, look at --sheet)")
    print(f"{'view':>12} " + " ".join(f"{q:>11}" for q in SIDES) + "   median  90%")
    out = {}
    for v in names:
        (img, on), m, mm = s.image(v, "target"), s.mask(v), s.mm(v)
        span = max(np.ptp(np.nonzero(m.any(0))[0]), np.ptp(np.nonzero(m.any(1))[0]))
        reach = max(8, .035 * span)
        pts, n, d = outline(m, lab(img), on, reach)
        side = np.round(np.degrees(np.arctan2(-n[:, 1], n[:, 0])) / 45).astype(int) % 8
        row = []
        for k in range(8):  # the largest stretch per direction, not single pixels
            p, e = pts[(side == k) & np.isfinite(d)], d[(side == k) & np.isfinite(d)]
            near = np.abs(p[:, None] - p[None]).max(-1) < max(5, span / 35) if len(p) else np.zeros((0, 0), bool)
            f = [np.median(e[q]) for q in near if q.sum() > max(6, span / 30) and np.mean(np.abs(e[q] - np.median(e[q])) < max(1, .3 * abs(np.median(e[q])))) > .75]
            f = np.array(f)  # a stretch counts when its points say the same
            row.append(f[np.abs(f).argmax()] * mm if len(f) else np.nan)
        a = np.abs(d[np.isfinite(d)]) * mm
        print(f"{v:>12} " + " ".join(f"{'.' if np.isnan(q) else format(q, '+.1f') + ('?' if abs(q) > .6 * reach * mm else ''):>11}" for q in row) + (f"   {np.median(a):>6.1f} {np.percentile(a, 90):>4.1f}" if len(a) else "   no edge"))
        out[v] = (pts, n, d)
    return out


def find(s, uvs, spot):
    """Pixel where a uv position shows, or None."""
    uv, m = uvs
    d = np.where(m, np.abs(uv - spot).max(-1), 9)
    j, i = np.unravel_index(d.argmin(), d.shape)
    near = np.abs(np.diff(uv[max(0, j - 1):j + 2, max(0, i - 1):i + 2], axis=0)).max()
    return [int(i), int(j)] if d[j, i] < max(2e-3, min(near, .01)) else None


def points(s, names, path):
    try:
        P = json.load(open(path, encoding="utf-8"))
    except (OSError, ValueError) as e:
        stop(f"cannot read {path}: {e}")
    print("\nNamed points, move the model by (mm, axes of the front view):")
    uvs, blame, moves = {}, {}, {}
    for name, p in P.items():
        rows, see = [], []
        for v, (x, y) in p.get("photo", {}).items():
            if v not in names:
                continue
            at = p.get("model", {}).get(v)
            if at is None and "uv" in p:
                if v not in uvs:
                    uvs[v] = s.uv(v)
                at = find(s, uvs[v], np.array(p["uv"]))
            if at is None:
                continue
            A = axes(s.views[v])
            rows += [(A[0], (x - at[0]) * s.mm(v)), (A[1], (at[1] - y) * s.mm(v))]
            see.append(v)
        if not see:
            print(f"  {name}: not marked in both the model and a photo")
            continue
        X, Y = np.array([r[0] for r in rows]), np.array([r[1] for r in rows])
        solve = lambda k: np.linalg.solve(X[k].T @ X[k] + 1e-3 * np.eye(3), X[k].T @ Y[k])
        d = solve(np.arange(len(Y)))
        e = np.hypot(*(Y - X @ d).reshape(-1, 2).T)
        word = [f"{abs(q):.1f} {w[int(q < 0)]}" for q, w in zip(d, (("right", "left"), ("up", "down"), ("forward", "back"))) if abs(q) >= .15]
        line = f"  {name}: {np.linalg.norm(d):.1f} mm" + (" (" + ", ".join(word) + ")" if word else "")
        yaw = [s.views[v].get("yaw", 0) for v in see]
        if len(see) == 1:
            line += f"; seen from {see[0]} only, depth unknown"
        else:
            slack = max(1., 2.5 * s.mm(see[0]), .35 * np.linalg.norm(d))  # nobody reads a point better than a pixel or two
            if e.max() <= slack:
                line += f"; {len(see)} views agree within {e.max():.1f} mm"
            else:
                left = [np.hypot(*(Y - X @ solve(np.delete(np.arange(len(Y)), [2 * i, 2 * i + 1]))).reshape(-1, 2).T)[np.arange(len(see)) != i].max() if len(see) > 2 else 9 for i in range(len(see))]
                odd = see[int(np.argmin(left))] if len(see) > 2 else None
                line += f"; THE VIEWS CONTRADICT each other by {e.max():.1f} mm" + (f", {odd} is the odd one out" if odd else "")
                if odd:
                    blame[odd] = blame.get(odd, 0) + 1
            if np.ptp(yaw) < 20:
                line += "; the views are too alike to tell depth"
        print(line)
        moves[name] = [round(float(q), 2) for q in d]
        for v, (dx, dy) in zip(see, Y.reshape(-1, 2)):
            print(f"      {v}: {dx:+.1f} right, {dy:+.1f} up")
    for v, n in sorted(blame.items(), key=lambda q: -q[1]):
        if n > 1:
            print(f"  {v} is odd in {n} points: that picture shows another shape. Ask for it again or leave it out.")
    return moves


def clay(s, names):
    done = []
    for v in names:
        f = s.dir / (s.views[v].get("clay") or f"{v}_clay.png")
        if not f.is_file():
            continue
        c, on = load(f)
        light, m, mm = s.image(v, "light")[0], s.mask(v), s.mm(v)
        if c.shape != light.shape:
            stop(f"{f.name}: run check.py on the clay picture first; it must lie on the model's frame")
        a, b = (np.log(np.maximum(linear(z).mean(-1), .02)) for z in (c, light))
        span = max(np.ptp(np.nonzero(m.any(0))[0]), np.ptp(np.nonzero(m.any(1))[0]))
        w = np.float32((blur(m, span / 60) > .97) & (on > .9) & (b > np.log(.06)))
        d, normal = a - b, s.image(v, "normal")[0]
        X = np.dstack([basis(normal * 2 - 1, linear(light)), np.ones_like(d)])[w > 0] if normal is not None else np.ones((int(w.sum()), 1))
        k = np.linalg.solve(X.T @ X + 1e-2 * len(X) * np.eye(X.shape[1]) / 100, X.T @ d[w > 0])
        r = np.zeros_like(d)
        r[w > 0] = d[w > 0] - X @ k
        r = blur(np.float32(r), span / 70, w) * w
        print(f"\nClay, {v}: shading differs by {100 * np.sqrt((r * r * w).sum() / w.sum()):.0f}% on average; the largest places:")
        q, R = np.abs(r).copy(), int(span / 12)
        for _ in range(4):
            y, x = np.unravel_index(q.argmax(), q.shape)
            if q[y, x] < .06:
                break
            print(f"      at {x}, {y}: photo {100 * abs(np.expm1(r[y, x])):.0f}% {'brighter: the real surface turns more towards the light there' if r[y, x] > 0 else 'darker: the real surface turns away from the light there, or lies in a hollow'}")
            q[max(0, y - R):y + R, max(0, x - R):x + R] = 0
        done.append((v, r))
    return done


def sheet(s, path, lines, clays):
    tiles = []
    for v, (pts, n, d) in lines.items():
        im = Image.fromarray(np.uint8(np.clip(s.image(v, "target")[0], 0, 1) * 255))
        g = ImageDraw.Draw(im)
        for (x, y), q, e in list(zip(pts, n, d))[::3]:
            if np.isfinite(e):
                far = abs(e) * s.mm(v)
                g.line([x, y, x + q[0] * e * 3, y + q[1] * e * 3], fill=(230, 60, 40) if e > 0 else (40, 110, 240), width=2 if far > 1 else 1)
            g.point([x, y], fill=(255, 255, 0))
        g.text((8, 8), f"{v}: yellow = model, red = photo reaches further out, blue = photo smaller (3x)", fill=(255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0))
        tiles.append(im)
    for v, r in clays:
        k = np.clip(r / .35, -1, 1)[..., None]
        base = s.image(v, "light")[0]
        tiles.append(Image.fromarray(np.uint8(255 * np.clip(base * (1 - np.abs(k)) + np.maximum(k, 0) * [.9, .25, .15] + np.maximum(-k, 0) * [.15, .4, .95], 0, 1))))
    w, h, cols = *tiles[0].size, min(3, len(tiles))
    big = Image.new("RGB", (cols * w, -(-len(tiles) // cols) * h))
    for i, t in enumerate(tiles):
        big.paste(t, (i % cols * w, i // cols * h))
    big.save(path, quality=90)
    print("\nwrote", path)


def zoom(s, spec, path):
    v, _, xy = spec.partition(":")
    if v not in s.views or not xy:
        stop(f"--zoom VIEW:x,y with one of {', '.join(s.views)}")
    x, y, *r = (int(float(q)) for q in xy.split(","))
    r, k = (r or [60])[0], 8
    big = Image.new("RGB", (4 * r * k + 40, 2 * r * k + 30), "white")
    for i, key in enumerate(("beauty", "target")):
        im = s.image(v, key)[0]
        if im is None:
            continue
        a = Image.fromarray(np.uint8(np.clip(im, 0, 1) * 255)).crop((x - r, y - r, x + r, y + r)).resize((2 * r * k, 2 * r * k), Image.Resampling.BICUBIC)
        ox = 20 + i * (2 * r * k + 20)
        big.paste(a, (ox, 25))
        g = ImageDraw.Draw(big)
        g.text((ox, 0), f"{'model' if key == 'beauty' else 'photo'}, {v}", fill="black")
        for q in range(-(-(x - r) // 10) * 10, x + r, 10):
            g.line([ox + (q - x + r) * k, 25, ox + (q - x + r) * k, 25 + (9 if q % 50 else 2 * r * k)], fill=(255, 255, 0))
            if q % 20 == 0:
                g.text((ox + (q - x + r) * k - 8, 12), str(q), fill="black")
        for q in range(-(-(y - r) // 10) * 10, y + r, 10):
            g.line([ox, 25 + (q - y + r) * k, ox + (9 if q % 50 else 2 * r * k), 25 + (q - y + r) * k], fill=(255, 255, 0))
            if q % 20 == 0:
                g.text((ox + 11, 19 + (q - y + r) * k), str(q), fill=(255, 255, 0), stroke_width=1, stroke_fill="black")
    big.save(path)
    print(f"wrote {path}: ruler in pixels of the frame, one tick is 10 px")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("shots"), p.add_argument("--points", help="JSON with named points")
    p.add_argument("--sheet", help="picture of all outlines and clay differences"), p.add_argument("--views", help="use only these")
    p.add_argument("--zoom", metavar="VIEW:X,Y[,R]", help="enlarge a spot of model and photo"), p.add_argument("--out", default="zoom.png", help="file for --zoom")
    p.add_argument("--json", help="write the moves of the named points")
    o = p.parse_args()
    s = Shots(o.shots)
    if o.zoom:
        return zoom(s, o.zoom, o.out)
    names = [v for v in (o.views.split(",") if o.views else s.views) if v in s.views and s.path(v, "target")]
    if not names:
        stop("no view has a target picture; run check.py first (--force keeps a photo whose shape differs a lot)")
    lines = outlines(s, names)
    if o.points:
        moves = points(s, names, o.points)
        if o.json:
            json.dump(moves, open(o.json, "w"), indent=1)
    else:
        print("\nNo named points given: the views could not be checked against each other.")
    c = clay(s, names)
    if o.sheet:
        sheet(s, o.sheet, lines, c)


if __name__ == "__main__":
    main()
