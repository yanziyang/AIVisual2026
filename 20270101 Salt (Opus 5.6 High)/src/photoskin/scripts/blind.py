#!/usr/bin/env python3
"""Blind test: can someone who knows nothing about the project tell your render from a photo?

  python blind.py make --real photo.png --made render.png --out test --count 12 --crop 256
  python blind.py score test.key.json answers.json

`make` writes test/img_01.jpg ... (same size, same compression, shuffled), test.prompt.txt for the viewer and
test.key.json for you. Give the viewer the folder and the prompt, never the key.
"""
import argparse, json, pathlib, random
import numpy as np
from PIL import Image
from bands import load, stop

PROMPT = """You are an image examiner. Judge only from what you see. Open only the {n} JPEG files in the folder
{folder}
Do not open or list anything else, do not run commands, do not read notes.

Some pictures are photographs, some are drawn by a computer program. The share is not given: it can be anything from
none to all. Judge every picture on its own. For each one give the probability in percent that it is computer drawn
(50 = you really cannot tell) and the visible evidence, with its place in the picture.

Reply with JSON only:
{{"knew_the_project": false, "images": {{"img_01": {{"drawn": 0, "why": "..."}}, ...}}}}
"""


def make(o):
    out = pathlib.Path(o.out)
    if out.exists() and any(out.iterdir()):
        stop(f"{out} is not empty; choose a new folder")
    r, shots = random.Random(o.seed), []
    for kind, files in (("real", o.real), ("made", o.made)):
        images = [load(f) for f in files]
        for k in range(o.count):
            f = k % len(files)
            a, m = images[f]
            h, w = m.shape
            if min(h, w) < o.crop:
                stop(f"{files[f]} is {w}x{h}, smaller than --crop {o.crop}")
            for _ in range(200):
                x, y = r.randint(0, w - o.crop), r.randint(0, h - o.crop)
                s = np.s_[y:y + o.crop, x:x + o.crop]
                if m[s].min() > .99:
                    break
            else:
                stop(f"no fully covered {o.crop} px crop found in {files[f]}")
            shots.append((kind, f, x, y, a[s]))
    r.shuffle(shots)
    out.mkdir(parents=True, exist_ok=True)
    key = {}
    for i, (kind, f, x, y, a) in enumerate(shots, 1):
        name = f"img_{i:02d}"
        im = Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + .5))
        im.resize((512, 512), Image.Resampling.BICUBIC).save(out / f"{name}.jpg", quality=92)
        key[name] = dict(kind=kind, file=f, x=x, y=y)
    pathlib.Path(f"{out}.key.json").write_text(json.dumps(key, indent=1))
    pathlib.Path(f"{out}.prompt.txt").write_text(PROMPT.format(n=len(key), folder=out.resolve()), encoding="utf-8")
    print(f"wrote {len(key)} pictures to {out}, the viewer's text to {out}.prompt.txt, the key to {out}.key.json")


def score(o):
    key, P = json.load(open(o.key)), {}
    for f in o.answers:
        try:
            s = open(f, encoding="utf-8").read()
            j = json.loads(s[s.index("{"):s.rindex("}") + 1])
        except ValueError as e:
            stop(f"{f} holds no JSON: {e}")
        if j.get("knew_the_project"):
            print(f"note: the viewer of {f} knew the project; that answer is not blind")
        for name, v in j.get("images", j).items():
            if name in key:
                P.setdefault(name, []).append(float(v["drawn"] if isinstance(v, dict) else v))
    if len(P) < len(key):
        stop(f"answers cover {len(P)} of {len(key)} pictures")
    mean = {n: np.mean(v) for n, v in P.items()}
    real, made = (np.array([mean[n] for n in key if key[n]["kind"] == k]) for k in ("real", "made"))
    d = made[:, None] - real[None]
    auc = lambda d: float(((d > 0) + .5 * (d == 0)).mean())
    both, r = np.r_[made, real], np.random.default_rng(0)
    luck = np.mean([auc(q[:len(made), None] - q[None, len(made):]) >= auc(d) for q in (r.permutation(both) for _ in range(4000))])
    print(f"called drawn: photos {real.mean():.0f}%, renders {made.mean():.0f}%")
    print(f"told apart: {auc(d):.2f} (0.50 = cannot tell, 1.00 = always); luck alone does this well {luck:.1%} of the time")
    if len(real) < 8 or len(made) < 8:
        print("note: fewer than 8 pictures of a kind; do not conclude anything from this")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = p.add_subparsers(dest="do", required=True)
    m = s.add_parser("make", help="write the shuffled pictures")
    m.add_argument("--real", nargs="+", required=True, help="photos"), m.add_argument("--made", nargs="+", required=True, help="renders")
    m.add_argument("--out", required=True, help="new folder")
    m.add_argument("--count", type=int, default=12, help="pictures of each kind (default 12)")
    m.add_argument("--crop", type=int, default=256, help="crop size in px (default 256)"), m.add_argument("--seed", type=int, default=1)
    c = s.add_parser("score", help="read the answers")
    c.add_argument("key"), c.add_argument("answers", nargs="+", help="one JSON file per viewer")
    o = p.parse_args()
    make(o) if o.do == "make" else score(o)


if __name__ == "__main__":
    main()
