#!/usr/bin/env python3
"""Read a folder (or zip) of frames written by helpers/three-capture.js or by your own renderer, and check it.

  python shots.py shots/
What the frames are and how other renderers make them: references/passes.md
"""
import argparse, json, pathlib, struct, zipfile, zlib
import numpy as np
from bands import load, stop


def png16(path):
    """RGB(A) or grey PNG with its full depth -> floats 0..1, (h, w, channels). Pillow would cut 16 bit colour to 8."""
    raw = pathlib.Path(path).read_bytes()
    if raw[:8] != b"\x89PNG\r\n\x1a\n":
        stop(f"{path} is not a PNG")
    at, data = 8, b""
    while at < len(raw):
        n, kind = struct.unpack(">I4s", raw[at:at + 8])
        body = raw[at + 8:at + 8 + n]
        if kind == b"IHDR":
            w, h, bits, colour, _, _, laced = struct.unpack(">IIBBBBB", body)
        elif kind == b"IDAT":
            data += body
        at += n + 12
    chans = {0: 1, 2: 3, 4: 2, 6: 4}.get(colour)
    if bits not in (8, 16) or not chans or laced:
        stop(f"{path}: write a plain 16 bit RGB PNG, not interlaced and without a palette")
    step, line = chans * bits // 8, w * chans * bits // 8
    rows = np.frombuffer(zlib.decompress(data), np.uint8).reshape(h, line + 1)
    out, up = np.zeros((h, line), np.uint8), np.zeros(line, np.uint8)
    for y in range(h):
        f, r = rows[y, 0], rows[y, 1:]
        if f == 1:
            r = np.cumsum(r.reshape(-1, step), 0, np.uint8).ravel()
        elif f == 2:
            r = r + up
        elif f > 2:  # average and Paeth depend on the pixel before; no way around a loop
            q, u, o = r.tolist(), up.tolist(), [0] * line
            for i in range(line):
                a, b, c = (o[i - step], u[i], u[i - step]) if i >= step else (0, u[i], 0)
                if f == 3:
                    p = (a + b) >> 1
                else:
                    da, db, dc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                    p = a if da <= db and da <= dc else b if db <= dc else c
                o[i] = (q[i] + p) & 255
            r = np.array(o, np.uint8)
        out[y] = up = r
    v = out.reshape(h, w, chans, bits // 8)
    return (v[..., 0] * 256. + v[..., 1]) / 65535 if bits == 16 else v[..., 0] / 255., bits


def read_uv(folder, name):
    """-> u, v per pixel and a mask. One 16 bit PNG (u, v, 1), a .npy, or [u, v] as two PNGs with high byte in red, low byte in green."""
    if isinstance(name, list):
        parts = [np.round(png16(folder / n)[0] * 255) for n in name]
        uv = np.stack([(p[..., 0] * 256 + p[..., 1]) / 65535 for p in parts], -1)
        return uv, parts[0][..., 2] > 127 if parts[0].shape[2] > 2 else uv.sum(-1) > 0
    if name.endswith(".npy"):
        a = np.load(folder / name)
        return a[..., :2].astype(float), a[..., 2] > .5 if a.shape[2] > 2 else np.isfinite(a).all(-1) & (a[..., :2].sum(-1) > 0)
    a, bits = png16(folder / name)
    if bits < 16 or a.shape[2] < 3:
        stop(f"{name}: uv needs 16 bits per channel and a third channel that is 1 on the object (8 bits give only 256 steps)")
    return a[..., :2], a[..., 2] > .5


class Shots:
    """shots.json plus its frames. View entries keep their file names; frames are read when asked for."""

    def __init__(self, path):
        path = pathlib.Path(path)
        if path.suffix == ".zip":
            box = path.with_suffix("")
            with zipfile.ZipFile(path) as z:
                if any(pathlib.PurePosixPath(n).name != n for n in z.namelist()):
                    stop("the zip holds folders; it should hold only the frames")
                z.extractall(box)
            path = box
        self.dir, self.file = path, path / "shots.json"
        if not self.file.is_file():
            stop(f"no shots.json in {path}; run the capture first (helpers/three-capture.js) or see references/passes.md")
        self.data = json.loads(self.file.read_text(encoding="utf-8"))
        self.views = {v["name"]: v for v in self.data["views"]}
        self.parts = {p["id"]: p for p in self.data.get("parts", [])}

    def save(self):
        self.file.write_text(json.dumps(self.data, indent=1), encoding="utf-8")

    def path(self, view, key):
        n = self.views[view].get(key)
        return self.dir / n if n and (self.dir / n).is_file() else None

    def image(self, view, key):
        p = self.path(view, key)
        return load(p) if p else (None, None)

    def uv(self, view):
        return read_uv(self.dir, self.views[view]["uv"])

    def mask(self, view):
        for key in ("mask", "part"):
            if self.path(view, key):
                return np.float32(self.image(view, key)[0][..., 0] > (.5 if key == "mask" else 0))
        return np.float32(self.uv(view)[1]) if "uv" in self.views[view] else None

    def focus(self, view):
        """Close views: the pixels of the small part itself."""
        a = self.image(view, "focus")[0]
        return None if a is None else np.float32(a[..., 0] > .5)

    def part(self, view):
        a, _ = self.image(view, "part")
        return np.round(a[..., 0] * 255).astype(int) if a is not None else self.mask(view).astype(int)

    def mm(self, view):
        v = self.views[view].get("mm_per_px") or self.data.get("mm_per_px")
        if not v:
            stop(f"shots.json has no mm_per_px for {view}")
        return float(v)

    def solid(self):
        """Ids of the parts that have a surface to measure (not glass, not polished metal)."""
        return [i for i, p in self.parts.items() if p.get("kind", "solid") == "solid"] or ([1] if not self.parts else [])


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("shots", help="folder or zip")
    s = Shots(p.parse_args().shots)
    for q in s.parts.values():
        print(f"part {q['id']}: {q['name']} ({q.get('kind', 'solid')})" + ("" if q.get("kind", "solid") == "solid" else "  <- no surface pattern to copy; set its thickness, refraction and roughness by eye"))
    for n in s.views:
        (uv, m), k = s.uv(n), s.mask(n)
        light = s.image(n, "light")[0]
        if light is None or s.path(n, "beauty") is None:
            stop(f"{n}: beauty or light is missing")
        if not m.any() or uv[m].min() < 0 or uv[m].max() > 1:
            stop(f"{n}: uv is empty or leaves 0..1")
        v = s.views[n]
        what = f" ({', '.join(v['shows'][:4])}; {len(v.get('twins', [])) + 1} of this kind)" if v.get("close") else ""
        print(f"{n}{what}: {m.shape[1]}x{m.shape[0]}, object fills {m.mean():.0%}, {s.mm(n):.3f} mm per px, "
              f"light {light[m].min():.2f}..{light[m].max():.2f}" + ("  <- light is clipped, lower the exposure" if (light[m] > .996).mean() > .02 else "")
              + ("" if k is None or abs(k.mean() - m.mean()) < .01 else "  <- mask and uv cover different areas"))


if __name__ == "__main__":
    main()
