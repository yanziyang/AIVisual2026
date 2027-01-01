#!/usr/bin/env python3
"""One flat close-up per material: the fine detail that a picture of the whole object is too small to hold.

  python generate.py shots/ --what "..." --tool agy      asks for them after the views (this file finds the patch and checks the answer)
  python swatch.py shots/ crop                           writes swatch_<part>_ask.png and .txt, to upload by hand
  python swatch.py shots/ check                          swatch_<part>_photo.* -> measured, kept or refused

The patch is cut out of the map that the accepted views give, where the material is seen most sharply. So it is flat, without light and
true to scale. The close-up has to show the same patch: its coarse marks are laid onto those of the map, and that gives its real scale.
"""
import argparse, json, pathlib
import numpy as np
from PIL import Image
from bands import FWHM, blur, lab, load, save, split, stop
from align import align, warp

ASK = """Attached is a flat, straight-on, evenly lit scan of a small patch of a material: {material}. It is cut out of a photograph of {what}. The patch is {mm:.0f} mm wide and {mm:.0f} mm high, and it is blurred, because the photograph was taken from far away.

Make the real macro photograph of exactly this patch, so sharp that the smallest structure of the material can be seen.
- Seen flat and exactly straight from the front. The material fills the whole picture up to all four edges. No object, no border, no backdrop, no perspective.
- Keep the scale: the picture is {mm:.0f} mm wide. A mark of 1 mm is {px:.0f} pixels wide in a picture of 1024 pixels. Do not enlarge the material and do not shrink it.
- Keep the layout: every light and dark place, every mark and line that you can make out in the attached patch stays where it is, with the same size, direction and colour. Only add what the blur has swallowed: {fine}
- The colours stay as they are.

Light: completely even and soft, no shadow from one side, no shine, no vignette, everything in sharp focus. No text, no logo, no people."""
FINE = "pores, fibres, cracks, grains, tiny blisters and scratches, whatever this material really has at this size, uneven and different everywhere, never a regular pattern."
AGAIN = "\n\nThe last try did not keep the layout or the scale. Treat the attached patch as a fixed template: this is an edit that sharpens it, not a new picture."
SIDE, LEAST = 1024, .35  # pixels of the close-up; how well its coarse marks have to agree with the map


def patches(s, source="target", N=2048, most=4):
    """For each material that covers enough of the object: the flat square where the photos show it best. -> {part: dict}"""
    import unwrap
    names = [v for v in s.views if s.path(v, source)]
    views = unwrap.collect(s, names, source, N, 2.5)
    c, w = unwrap.merge(views, N)
    own, mm, fine = unwrap.owner(s, N, w), unwrap.texel(s, views, N), unwrap.reach(s, views)
    all_, out = (own > 0).sum(), {}
    size = s.data.get("atlas", {}).get("box", [0, [.41 * mm * all_ ** .5] * 3])[1]
    wide = np.linalg.norm(size) / 6  # a sixth of the object: large enough to show the material's own unevenness
    for p in s.solid():
        mine = own == p
        if mine.sum() < .02 * all_:
            continue
        r = max(3, int(min(.012 * wide * 6 / mm, .12 * np.sqrt(mine.sum()))))  # not at the rim: the part next door often runs over it
        ok = mine & (w > .1) & (fine < 1e3) & ~unwrap.grow(~mine & (own > 0), r) & ~unwrap.grow(~mine, 3)
        L = lab(np.clip(unwrap.encode(unwrap.soft(c, max(1., .004 * wide * 6 / mm), np.float32(mine & (w > .1)))), 0, 1))
        d = np.sqrt(((L - np.median(L[ok], 0)) ** 2).sum(-1)) if ok.any() else L[..., 0]
        d = np.clip(d / (np.median(d[ok]) if ok.any() else 1) - 1.5, 0, 3)  # a stain, a shadow, a piece of the part next door
        best, one = None, unwrap.grid(s, N, mm)
        for step in np.unique(one[ok]):  # small parts have finer texels
            S, F, D = (np.pad(np.cumsum(np.cumsum(q * (one == step), 0, np.float64), 1), ((1, 0), (1, 0))) for q in (ok, np.where(ok, np.minimum(fine, 1e3), 0), d * ok))
            a = int(min(wide / step, N // 2))
            while a * step > wide / 6 and a >= 24:
                box = lambda I: I[a:, a:] - I[:-a, a:] - I[a:, :-a] + I[:-a, :-a]
                n = box(S)
                score = np.where(n > .999 * a * a, (a * step) ** 1.25 / np.maximum(box(F) / a ** 2, 1e-6) / (1 + 25 * box(D) / np.maximum(n, 1)), 0)
                y, x = np.unravel_index(score.argmax(), score.shape)  # wide, seen finely, without strangers
                if score[y, x] > (best[0] if best else 0):
                    best = score[y, x], int(x), int(y), a, float(step)
                a = int(a * .85)
        if best:
            _, x, y, a, step = best
            image = np.clip(unwrap.encode(c[y:y + a, x:x + a]), 0, 1)
            out[p] = dict(part=p, at=[x, y, a, N], mm=round(float(a * step), 2), finest=round(float(np.median(fine[y:y + a, x:x + a])), 3), image=image, share=float(mine.sum() / all_))
    return dict(sorted(out.items(), key=lambda q: -q[1]["share"])[:most])


def large(a, n=SIDE):
    return np.stack([np.asarray(Image.fromarray(np.float32(a[..., i])).resize((n, n), Image.Resampling.BICUBIC)) for i in range(a.shape[2])], -1).clip(0, 1)


def ask(s, q, what, tries=0):
    p = s.parts[q["part"]]
    return ASK.format(material=p.get("material") or f"{p['name']}, colour close to {p.get('color')}", what=what, mm=q["mm"], px=SIDE / q["mm"], fine=FINE) + (AGAIN if tries else "")


def fit(q, patch, photo):
    """Where does the close-up lie on the patch? -> dict with its true scale and how well the shared detail agrees"""
    n = 512
    f, guide = load(photo)[0], large(load(patch)[0], n)
    h, w = f.shape[:2]
    a = min(h, w)
    f = large(f[(h - a) // 2:(h - a) // 2 + a, (w - a) // 2:(w - a) // 2 + a], n)
    k = max(1., 1.6 * q["finest"] / q["mm"] * n / FWHM)  # both as blurred as the patch is
    A, B, m = blur(lab(guide)[..., 0], 1), blur(lab(f)[..., 0], k), np.ones((n, n), np.float32)
    flat = lambda z: z - blur(z, n / 10)
    A, B = flat(A), flat(B)
    corr = lambda a, b, m: float((a * b * m).sum() / np.sqrt((a * a * m).sum() * (b * b * m).sum() + 1e-9))
    best = 0, 1.
    for scale in (1, .8, 1.25, .64, 1.56):  # a generator that zooms does so by a lot
        c = (n - 1) / 2 * (1 - 1 / scale)
        T = np.array([[1 / scale, 0, c], [0, 1 / scale, c]])
        b, on = warp(B, T, (n, n)), np.float32(warp(m, T, (n, n)) > .5)
        X = align(A, b, m, on, False)[1]
        T = np.c_[T[:, :2] @ X[:, :2], T[:, :2] @ X[:, 2] + T[:, 2]]
        on = np.float32(warp(m, T, (n, n)) > .5)
        r = corr(A, warp(B, T, (n, n)), on) if on.mean() > .3 else 0
        if r > best[0] + .03:
            best = r, float(np.hypot(T[0, 0], T[1, 0]))
        if best[0] > .6:
            break
    r, scale = best  # close-up pixels per patch pixel
    return dict(match=round(r, 2), mm=round(q["mm"] / scale if r >= LEAST else q["mm"], 2), ok=r >= LEAST)


def prepare(s, what):
    """Cut the patches, write picture and text for each. -> {part: where}"""
    out = {}
    for i, q in patches(s).items():
        save(s.dir / f"swatch_{i}_ask.png", large(q.pop("image")))
        (s.dir / f"swatch_{i}_ask.txt").write_text(ask(s, q, what), encoding="utf-8")
        out[str(i)] = q
        print(f"{s.parts[i]['name']}: {q['mm']:.0f} x {q['mm']:.0f} mm, seen down to {q['finest']:.2f} mm -> swatch_{i}_ask.png", flush=True)
    s.data["patches"] = out
    s.save()
    return out


def verdict(name, q, r):
    return (f"swatch {name}: " + (f"fits, coarse marks agree {r['match']:.0%}; asked for {q['mm']:.0f} mm, it is {r['mm']:.1f} mm wide" if r["ok"]
            else f"does not fit: its coarse marks agree only {r['match']:.0%} with the patch, so its scale is not known"))


def keep(s, q, r, file):
    s.data.setdefault("swatches", {})[str(q["part"])] = dict(photo=file, at=q["at"], asked_mm=q["mm"], mm=r["mm"], match=r["match"])
    s.save()


def main():
    from shots import Shots
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("shots"), p.add_argument("do", choices=("crop", "check")), p.add_argument("--what", help="the object in a few words")
    p.add_argument("--force", action="store_true", help="keep a close-up that does not fit; its scale is then the one that was asked for")
    o = p.parse_args()
    s = Shots(o.shots)
    if o.do == "crop":
        prepare(s, o.what or s.data.get("what", "an object"))
    for i, q in s.data.get("patches", {}).items() if o.do == "check" else ():
        f = next(iter(s.dir.glob(f"swatch_{i}_photo.*")), None)
        if f:
            r = fit(q, s.dir / f"swatch_{i}_ask.png", f)
            print(verdict(s.parts[int(i)]["name"], q, r), flush=True)
            if r["ok"] or o.force:
                keep(s, q, r, f.name)


if __name__ == "__main__":
    main()
