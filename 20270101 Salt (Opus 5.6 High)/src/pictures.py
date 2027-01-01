#!/usr/bin/env python3
"""Hand pictures to OpenAI and take them back, without an API key (photoskin's own --manual mode waits and deletes; this does not).

  python pictures.py ask 2 back_left            writes "For OpenAI/2 - upload this.png" and "2 - prompt.txt"
  python pictures.py ask 4 material:wood
  python pictures.py take back_left photo.png   measures the fit and keeps the picture when it fits
"""
import pathlib, shutil, sys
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
            shutil.copy(s.dir / f"swatch_{i}_ask.png", up)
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
            cut = s.data.get("swatch_cuts") or swatch.prepare(s, WHAT)
            q = cut.get(str(i), cut.get(i)); r = swatch.fit(q, s.dir / f"swatch_{i}_ask.png", photo)
            print(swatch.verdict(name[9:], q, r))
            if r["ok"]:
                shutil.copy(photo, s.dir / f"swatch_{i}_photo.png"); swatch.keep(s, q, r, f"swatch_{i}_photo.png"); s.save()
        else:
            r = fit_photo(s, name, photo)
            print(verdict(r))
            if r["ok"]:
                shutil.copy(photo, s.dir / f"{name}_photo.png"); save(s.dir / f"{name}_target.png", r["image"], r["mask"])
                s.views[name]["target"] = f"{name}_target.png"; s.save()


main()
