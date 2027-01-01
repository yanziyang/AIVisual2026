#!/usr/bin/env python3
"""Make texture files as small as the measured detail allows, and not smaller.

  python shrink.py maps --out maps_small                       # color / rough / height from unwrap.py, or any folder or picture
  python shrink.py maps --out maps_small --match .9 --formats webp

For every picture it tries WebP and AVIF at full, half and quarter size, and keeps the smallest file whose detail still holds: in every band
(see bands.py) match >= 0.95 and strength 0.9 to 1.1, broad colour dE00 <= 1, colour per pixel dE00 <= 2 on average. A smaller picture is judged
stretched back to full size, the way a graphics card shows it. When nothing passes, or nothing is smaller, the original file is copied.
A band also passes when what changed in it is weaker than 0.2 L* (rounding to 8 bits twice already adds 0.16) and no more than one pixel
in a thousand is off by over 1 L*. Roughness and height count 0 to 100 like L*.

Download size is not memory on the card: the table shows both. Half size takes a quarter of the memory, so it is preferred even when its
file is up to 1.4 times larger (quarter size: 2 times).
"""
import argparse, io, json, os, pathlib, shutil
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, features
from bands import delta_e, lab, stop

SIGMAS, UNSEEN, BLOCK = (1, 2, 4, 8, 16), .2, 512
KINDS = {"webp": ("WEBP", dict(method=4)), "avif": ("AVIF", dict(speed=6))}


def usable(names):
    out = [n for n in names if n in KINDS and features.check(n)]
    if not out:
        stop(f"this Pillow can write none of {', '.join(names)}")
    return out


def encode(im, kind, q):
    im, b = im.copy(), io.BytesIO()  # Pillow keeps the settings of a save on the picture itself, so threads must not share one
    if q > 100:  # WebP can also store every value exactly
        im.save(b, "WEBP", lossless=True, method=4)
        return b.getvalue()
    im.save(b, KINDS[kind][0], quality=q, **KINDS[kind][1])
    return b.getvalue()


TO_LINEAR = np.where(np.arange(256) > .04045 * 255, ((np.arange(256) / 255 + .055) / 1.055) ** 2.4, np.arange(256) / 255 / 12.92).astype(np.float32)


class Judge:
    """Knows one picture; says how much of its detail a smaller file keeps. The bands are those of bands.py, summed in the frequency domain."""
    def __init__(self, im, match=.95, spread=.1):
        self.im, self.match, self.spread, (w, h) = im, match, spread, im.size
        r2 = np.fft.fftfreq(h)[:, None].astype(np.float32) ** 2 + np.fft.rfftfreq(w)[None].astype(np.float32) ** 2
        low = [np.ones_like(r2)] + [np.exp(-2 * np.pi ** 2 * s * s * r2) for s in SIGMAS if s < min(w, h) / 6]
        twice = np.full(r2.shape[1], 2, np.float32)  # the half that rfft2 leaves out
        twice[0], twice[-1] = 1, 2 if w % 2 else 1
        self.gain = [((p - q) ** 2 * twice).ravel() for p, q in zip(low, low[1:])]
        self.L, self.f, self.near, self.far = self.look(im)
        self.power = [float(np.dot(g, self.f.real ** 2 + self.f.imag ** 2)) for g in self.gain]

    def look(self, im):
        """-> L*, its spectrum, every 4th pixel in Lab, 32 px averages in Lab"""
        x = np.asarray(im)
        if im.mode == "L":
            L = x * np.float32(100 / 255)
            thin = lambda v: np.stack([v, 0 * v, 0 * v], -1)
            near, far = thin(L[::4, ::4]), thin(np.asarray(im.reduce(32), np.float32) * 100 / 255)
        else:
            Y = TO_LINEAR[x] @ np.float32([.2126729, .7151522, .0721750])
            L = np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * np.float32(24389 / 27))
            near, far = lab(np.float32(x[::4, ::4]) / 255), lab(np.asarray(im.reduce(32), np.float32) / 255)
        return L, np.fft.rfft2(L).astype(np.complex64).ravel() / L.size, near, far

    def __call__(self, data):
        im = data if isinstance(data, Image.Image) else Image.open(io.BytesIO(data)).convert(self.im.mode)
        if im.size != self.im.size:
            im = im.resize(self.im.size, Image.Resampling.BILINEAR)
        L, f, near, far = self.look(im)
        off = np.abs(L - self.L).ravel()
        off = float(np.partition(off, int(off.size * .999))[int(off.size * .999)])
        own, both, rows = f.real ** 2 + f.imag ** 2, f.real * self.f.real + f.imag * self.f.imag, []
        for g, pa in zip(self.gain, self.power):
            pb = float(np.dot(g, own))
            ab = float(np.dot(g, both))
            ratio, match, change = (pb / (pa + 1e-9)) ** .5, ab / ((pa * pb) ** .5 + 1e-9), max(pa + pb - 2 * ab, 0) ** .5
            rows.append(dict(strength=round(pa ** .5, 3), ratio=round(ratio, 3), match=round(match, 3), change=round(change, 3), unseen=change <= UNSEEN and off <= 1,
                             ok=bool(change <= UNSEEN and off <= 1 or match >= self.match and abs(ratio - 1) <= self.spread)))
        near, far = float(delta_e(self.near, near).mean()), float(delta_e(self.far, far).mean())
        ok = far <= 1 and near <= 2 and all(r["ok"] for r in rows)
        return dict(ok=bool(ok), bands=rows, colour=round(far, 2), pixel=round(near, 2), worst=round(off, 2))


def busiest(im):
    """The four most detailed 512 px blocks: hard to compress, quick to try. The final file is judged whole."""
    w, h = im.size
    if w * h <= 4 * BLOCK * BLOCK or min(w, h) < 2 * BLOCK:
        return im
    L = np.asarray(im.convert("L"), np.float32)
    at = [(float(np.abs(np.diff(L[y:y + BLOCK, x:x + BLOCK])).mean()), x, y) for y in range(0, h - BLOCK + 1, BLOCK) for x in range(0, w - BLOCK + 1, BLOCK)]
    out = Image.new(im.mode, (2 * BLOCK,) * 2)
    for i, (_, x, y) in enumerate(sorted(at, reverse=True)[:4]):
        out.paste(im.crop((x, y, x + BLOCK, y + BLOCK)), (i % 2 * BLOCK, i // 2 * BLOCK))
    return out


def small(im, k):
    return im if k == 1 else im.resize([max(8, round(v / k)) for v in im.size], Image.Resampling.BOX)


def smallest(im, formats=("webp", "avif"), sizes=(1, 2, 4), match=.95):
    """-> dict(data, kind, quality, size, report) or None when nothing keeps the detail"""
    im = im if im.mode == "L" else im.convert("RGB")
    cost = lambda size, k: size * {1: 1, 2: .7}.get(k, .5)
    test = busiest(im)
    judge = Judge(test, match)
    whole = judge if test is im else Judge(im, match)

    def search(way):
        kind, k = way
        part, lo, hi = small(test, k), 20, 96
        if not judge(encode(part, kind, hi))["ok"]:
            return (kind, k, 101, len(encode(part, kind, 101))) if kind == "webp" else None
        while hi - lo > 2:
            q = (lo + hi) // 2
            lo, hi = (lo, q) if judge(encode(part, kind, q))["ok"] else (q, hi)
        return kind, k, hi, len(encode(part, kind, hi))
    sizes = [k for k in sizes if judge(small(test, k))["ok"]]  # a size that fails without compression needs no search
    with ThreadPoolExecutor(min(4, os.cpu_count() or 2)) as pool:
        found = sorted((f for f in pool.map(search, [(f, k) for k in sizes for f in formats]) if f), key=lambda f: cost(f[3], f[1]))
    best = None
    for kind, k, q, _ in found[:2]:  # the blocks rank them; the whole picture decides
        for q in [*range(q, 98, 3), *([101] if kind == "webp" else [])]:
            data = encode(small(im, k), kind, q)
            r = whole(data)
            if r["ok"]:
                if best is None or cost(len(data), k) < best["cost"]:
                    best = dict(cost=cost(len(data), k), data=data, kind=kind, quality=q, size=small(im, k).size, report=r)
                break
    return best


def grey(im):
    """Roughness and height come as grey RGB; one channel is enough and smaller."""
    if im.mode in ("L", "I;16", "I"):
        return im.convert("L")
    a = np.asarray(im.convert("RGB")).astype(int)
    return im.convert("L") if abs(a[..., 0] - a[..., 1]).max() <= 6 and abs(a[..., 1] - a[..., 2]).max() <= 6 else im


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("maps", help="folder with maps, or one picture"), p.add_argument("--out", required=True, help="folder for the smaller files")
    p.add_argument("--match", type=float, default=.95, help="lowest band match that still counts as the same detail (default 0.95)")
    p.add_argument("--formats", default="webp,avif"), p.add_argument("--sizes", default="1,2,4", help="divide the size by these (default 1,2,4)")
    o = p.parse_args()
    if not .5 <= o.match < 1:
        stop("--match must be between 0.5 and 1")
    src, out = pathlib.Path(o.maps), pathlib.Path(o.out)
    known = [f for n in ("color", "rough", "height", "ao") for f in [next((src / f"{n}{e}" for e in (".png", ".webp", ".avif", ".jpg") if (src / f"{n}{e}").exists()), None)] if f]
    files = [src] if src.is_file() else known or sorted(f for f in src.glob("*") if f.suffix.lower() in (".png", ".webp", ".avif", ".jpg", ".jpeg"))
    if not files:
        stop(f"no pictures in {src}")
    if out.resolve() == (src if src.is_dir() else src.parent).resolve():
        stop("--out must be another folder; the originals stay as they are")
    formats, sizes = usable(o.formats.split(",")), [int(v) for v in o.sizes.split(",")]
    out.mkdir(parents=True, exist_ok=True)
    log, mb = {}, lambda s: s[0] * s[1] * 4 * 4 / 3 / 2 ** 20
    print(f"{'file':<14}{'before':>10}{'after':>10}   {'as':<22}{'on the card':>16}   match (strength) per band, fine to broad; dE00 broad / per pixel")
    for f in files:
        im = Image.open(f)
        if im.mode in ("RGBA", "LA", "PA") and im.getchannel("A").getextrema()[0] < 255:
            stop(f"{f.name} has transparency, which these measures ignore; shrink it without the alpha channel")
        im, old = grey(im), f.stat().st_size
        b = smallest(im, formats, sizes, o.match)
        if not b or len(b["data"]) >= old:
            shutil.copyfile(f, out / f.name)
            log[f.name] = dict(before=old, after=old, kept=True)
            print(f"{f.name:<14}{old / 1024:>7.0f} KB{old / 1024:>7.0f} KB   original kept: {'nothing smaller keeps the detail' if not b else 'already small enough'}")
            continue
        r, name = b["report"], f"{f.stem}.{b['kind']}"
        (out / name).write_bytes(b["data"])
        log[name] = dict(source=f.name, before=old, after=len(b["data"]), quality=b["quality"], size=b["size"], **r)
        bands = "  ".join(f"{v['match']:.2f} ({v['ratio']:.2f})" if not v["unseen"] else f"{v['match']:.2f}*" for v in r["bands"])
        print(f"{f.name:<14}{old / 1024:>7.0f} KB{len(b['data']) / 1024:>7.0f} KB   {b['kind']} {'exact' if b['quality'] > 100 else 'q' + str(b['quality'])} {b['size'][0]}x{b['size'][1]:<8}{mb(im.size):>6.1f} ->{mb(b['size']):>5.1f} MB   {bands}; {r['colour']} / {r['pixel']}")
    print("  * what changed in this band is weaker than 0.2 L*, about the rounding of 8 bit pictures")
    a, b = (sum(v[k] for v in log.values()) for k in ("before", "after"))
    print(f"{'together':<14}{a / 1024:>7.0f} KB{b / 1024:>7.0f} KB   {a / b:.1f} times smaller to download than the files you had")
    json.dump(log, open(out / "shrink.json", "w"), indent=1)
    if known and (src / "maps.json").is_file():  # the close-ups' fine detail goes along as it is; it is small and the shader needs it exactly
        for f in [src / "maps.json", *src.glob("detail_*.webp")]:
            shutil.copyfile(f, out / f.name)


if __name__ == "__main__":
    main()
