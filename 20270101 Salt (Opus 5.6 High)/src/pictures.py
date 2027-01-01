#!/usr/bin/env python3
"""Hand pictures to OpenAI and take them back, without an API key (photoskin's own --manual mode waits and deletes; this does not).

  python pictures.py ask 2 back_left            writes "For OpenAI/2 - upload this.png" and "2 - prompt.txt"
  python pictures.py ask 4 material:wood
  python pictures.py ask 7 right@sea            another look of a side that already has its photo; the prompt is written by hand
  python pictures.py take back_left photo.png   measures the fit and keeps the picture when it fits
"""
import pathlib, shutil, sys
import numpy as np
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "photoskin" / "scripts"))
import swatch, unwrap
from bands import save
from check import fit_photo, verdict
from generate import plain_places, prompt
from shots import Shots

OUT = HERE.parent / "For OpenAI"
WHAT = "an old sailor's sea chest from about 1850, 1 metre wide: oak planks, hand-forged iron straps and corner brackets, a brass lock plate with an eight-pointed star, twisted rope handles"
PARTS = dict(
    wood="solid oak, oiled and darkened by years at sea, straight open grain running along every board, small knots, rubbed paler edges",
    iron="hand-forged black iron, faint hammer marks, edges rubbed to bare grey metal, a trace of brown in the corners",
    brass="aged brass, warm and dull, fine scratches around the keyhole, darker in the recesses",
    rope="three-strand hemp rope, dry, a few loose fibres, greyed where hands hold it")
END = "\n\nDo not crop, zoom, re-centre or straighten the picture.\n\nOutput: square image, 1:1, the same framing as the attached picture, highest quality."


def main():
    s = Shots(HERE / "shots")
    s.data["what"] = WHAT
    for p in s.parts.values():
        p["material"] = PARTS[p["name"]]
    s.save()
    do = sys.argv[1]
    if do == "ask":
        n, name = sys.argv[2:4]
        OUT.mkdir(exist_ok=True)
        up, note = OUT / f"{n} - upload this.png", OUT / f"{n} - prompt.txt"
        if name.startswith("material:"):
            i = next(k for k, p in s.parts.items() if p["name"] == name[9:])
            cut = swatch.prepare(s, WHAT)
            q = cut.get(str(i), cut.get(i))
            if q is None:
                sys.exit(f"{name}: nowhere seen flat enough")
            text = swatch.ask(s, q, WHAT, 0)
            shutil.copy(s.dir / f"swatch_{i}_ask.png", up); shutil.copy(up, s.dir / f"asked_{i}.png")
            s.data.setdefault("asked", {})[str(i)] = q; s.save()  # the patch the user was given; later photos would cut another one
        elif "@" in name:
            view, look = name.split("@")
            known = unwrap.preview(s, view, source=f"target_{look}")
            picture = (s.image(view, "target")[0] if known is None else known[0]).copy()
            back = s.mask(view) < .5  # moving the photo onto the model leaves black strips at the frame: give them the backdrop's grey
            gap = back & (picture.max(-1) < .6); ring = gap.copy()
            for _ in range(3): ring[1:] |= ring[:-1].copy(); ring[:-1] |= ring[1:].copy(); ring[:, 1:] |= ring[:, :-1].copy(); ring[:, :-1] |= ring[:, 1:].copy()
            edge = np.zeros_like(back); edge[:40] = edge[-40:] = True; edge[:, :40] = edge[:, -40:] = True
            picture[ring & back & edge] = np.median(picture[back & ~ring], 0)
            save(up, picture)
            if known is not None:
                m = s.mask(view); print(f"{name}: {(m * known[1]).sum() / m.sum():.0%} of this side is known already")
            print("wrote", up.name, "- write", note.name, "by hand"); return
        else:
            known = unwrap.preview(s, name)
            if known is None:
                shutil.copy(s.path(name, "beauty"), up); places = "the whole object"
            else:
                places = plain_places(s, name, known[1]); save(up, known[0])
                m = s.mask(name); print(f"{name}: {(m * known[1]).sum() / m.sum():.0%} of this side is known already")
            text = prompt(s, WHAT, places, known is not None, 0, 0, None, name)
        note.write_text("Edit the attached picture.\n\n" + text + END, encoding="utf-8")
        print("wrote", up.name, "and", note.name)
    elif do == "take":
        name, photo = sys.argv[2], pathlib.Path(sys.argv[3])
        if name.startswith("material:"):
            i = next(k for k, p in s.parts.items() if p["name"] == name[9:])
            q = s.data["asked"][str(i)]; r = swatch.fit(q, s.dir / f"asked_{i}.png", photo)
            print(swatch.verdict(name[9:], q, r))
            if r["ok"]:
                shutil.copy(photo, s.dir / f"swatch_{i}_photo.png"); swatch.keep(s, q, r, f"swatch_{i}_photo.png"); s.save()
        else:
            name, _, look = name.partition("@"); tag = look and f"_{look}"
            r = fit_photo(s, name, photo, base="target" if look else "beauty")
            print(verdict(r))
            if r["ok"]:
                shutil.copy(photo, s.dir / f"{name}{tag}_photo.png"); save(s.dir / f"{name}{tag}_target.png", r["image"], r["mask"])
                s.views[name][f"target{tag}"] = f"{name}{tag}_target.png"
                if look: s.data.setdefault("variants", {})[look] = "after 170 years on the seabed"
                s.save()


main()
