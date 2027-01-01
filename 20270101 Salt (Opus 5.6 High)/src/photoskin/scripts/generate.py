#!/usr/bin/env python3
"""Ask an image generator for "the real photo of this render", view by view, and keep only pictures that fit the model.

  python generate.py shots/ --what "a round oak shield with an iron rim" --tool agy --count 2
  python generate.py shots/ --what "..." --cmd "mytool --prompt {prompt} --image {image} --out {out}"
  python generate.py shots/ --what "..." --manual      writes prompt and picture, you upload them and save the answer

agy is Google's Antigravity CLI. With it, the pictures of your model GO TO GOOGLE and YOUR OWN quota is used. The script says
how many pictures it wants and stops for a yes (--yes). After 6 pictures it stops again (--limit).
Another look of the same object (older, painted, wet), once the first one is done; same cameras, same uv:
  python generate.py shots/ --what "..." --variant old --change "after eighty years of daily use: ..." --tool agy
Views called close_1, close_2 ... (capture option "closeups") come last and are asked for as macro photographs.
At the end comes one flat close-up per material (--swatches, on by default, up to 4): the fine detail that a picture of the whole object is
too small to hold. See swatch.py. --swatches off leaves it out, --swatches only asks for nothing else.
From the second view on, the picture sent already carries what the earlier photos showed, so the views agree with each other.
"""
import argparse, json, os, pathlib, re, shlex, shutil, subprocess, sys, time
import numpy as np
from bands import save, stop
from check import fit_photo, verdict
from shots import Shots

ASK = """Attached is a plain computer drawing of {what}. Make the real studio photograph of exactly this object.

Treat the drawing as a fixed template. Keep the same camera, the same lens, the same outline, the same size and the same position in the frame, so that the photograph lies exactly on top of the drawing. Every edge, gap and part stays where it is. Do not add, remove, open, bend or move anything.
{known}
Change only the surfaces. Replace the flat colours with real material:
{parts}
Show the true small detail of these materials at this size: natural unevenness, fine wear where hands and feet touch, slightly worn edges. Keep it believable for a well kept object.

Light: the same very soft, even studio light as in the drawing. No hard shadow, no strong highlight, no reflection of a room. Everything in sharp focus from front to back, no blur, no vignette, no colour filter. Same plain backdrop, no floor, no shadow on the backdrop. No text, no logo, no brand, no people."""
CLOSE = """Attached is a close-up from a half finished computer picture of {what}. Make the real macro photograph of exactly this close-up. In the middle: {shows}.

Treat the attached picture as a fixed template. Keep the same camera, the same framing, the same outlines, the same sizes and positions, so that the photograph lies exactly on top of it. The shapes are complete as they are: do not add a tongue, a hole, a loop, a hinge or any other part that is not drawn, do not remove, thicken, round off, open or bend anything.

{flat} still have bare, flat colour. Give them real material:
{parts}
{rest}
Show the fine detail that is visible from this close: scratches, tarnish in the corners, rubbed bright edges, pores, fibres. Believable, not a ruin.

Light: the same very soft, even studio light as in the attached picture. No hard shadow, no strong highlight, no reflection of a room. Everything in sharp focus from front to back, no blur, no vignette, no colour filter. No text, no logo, no brand, no people."""
REST = "\nThe rest already shows the finished material, taken from photographs from farther away and therefore blurred. Keep its colour and its marks in their places, and only make it as sharp as a macro photograph.\n"
CHANGE = """This is an edit of the attached studio photograph of {what}. Show exactly the same object {change}

Keep the camera, the lens, the outline, the size, the position in the frame and the plain backdrop identical, so that the new photograph lies exactly on top of the old one. Every edge, gap and part stays where it is, and the pattern of the material stays in the same places. Do not add, remove, open, bend or move anything.
{known}
Light: the same very soft, even studio light. No hard shadow, no strong highlight, everything in sharp focus, no colour filter, no floor, no text, no logo, no people."""
KNOWN_CHANGE = """
The change is only half done in the attached picture. Some areas already show it, taken from photographs of the same object from other sides: keep those as they are. ALL OTHER AREAS STILL SHOW THE OLD LOOK: {where}. Change every one of them in the same way and to the same degree. It is one single object.
"""
SAME = "\n\nThe last try hardly changed anything. The change has to be plain to see at first glance."
KNOWN = """
The drawing is only half finished. Some areas already show the finished material, taken from photographs of the same object from other sides: keep those as they are. ALL OTHER AREAS ARE STILL BARE, FLAT COLOUR: {where}. Paint every one of them with the same material, with a clearly visible pattern, colour and wear that match the finished areas, so that nothing flat is left. It is one single object.
"""
LEFT = "\n\nThe last try returned large areas as bare, flat colour, exactly as in the drawing. That is wrong. Every visible surface must show the real material with its full natural detail, also: {where}."
HARDER = ["", "\n\nThe last try moved or reshaped the object. Trace the outline of the drawing exactly. Position, size and proportions must not change by a single pixel; only the surface may change.",
          "\n\nIMPORTANT: this is an edit of the attached picture, not a new picture. Repaint the surfaces inside the existing outline and leave everything else, including the backdrop, untouched."]


def plain_places(s, view, known):
    """In words: where in the picture is the surface still plain?"""
    m = s.mask(view)
    free, (y, x) = m * (1 - known), np.nonzero(m)
    (t, b), (l, r) = np.percentile(y, (1, 99)), np.percentile(x, (1, 99))
    Y, X = np.mgrid[0:m.shape[0], 0:m.shape[1]]
    zones = dict(left=X < l + .3 * (r - l), right=X > r - .3 * (r - l), upper=Y < t + .25 * (b - t), lower=Y > b - .25 * (b - t), middle=(np.abs(X - (l + r) / 2) < .2 * (r - l)) & (np.abs(Y - (t + b) / 2) < .25 * (b - t)))
    names = [n for n, z in zones.items() if (free * z).sum() > .4 * (m * z).sum()]
    return "all faces in the " + ", ".join(names) + " part of the picture" if names else "the small plain faces between the finished ones"


def prompt(s, what, places, known, moved, left, change=None, view=None):
    if change:
        return CHANGE.format(what=what, change=change.rstrip(". ") + ".", known=KNOWN_CHANGE.format(where=places) if known else "") + HARDER[min(moved, 2)] + (SAME if left else "")
    v = s.views.get(view) or {}
    inside = set(np.unique(s.part(view)[s.focus(view) > 0])) if v.get("close") and known else s.parts
    lines = [f"- {p['name']} ({', '.join(p.get('meshes', [])[:8]) or 'whole part'}): {p.get('material') or 'fitting real material'}, colour close to {p.get('color') or 'the drawing'}" for i, p in s.parts.items() if i in inside]
    if v.get("close"):
        return CLOSE.format(what=what, shows=", ".join(v["shows"]), flat="The parts in the middle" if known else "All surfaces", parts="\n".join(lines), rest=REST if known else "") + HARDER[min(moved, 2)]
    return ASK.format(what=what, parts="\n".join(lines) or "- the whole object", known=KNOWN.format(where=places) if known else "") + HARDER[min(moved, 2)] + (LEFT.format(where=places) if left else "")


def agy(text, image, out, o):
    """One headless Antigravity turn; the picture is found through the path in the answer or in that conversation's own folder."""
    exe = shutil.which("agy")
    if not exe:
        stop("agy (Google's Antigravity CLI) is not on the PATH. Install it and sign in with your own Google account (a paid Google AI plan, Pro or Ultra, is recommended), or use --manual with your own pictures or --cmd with another generator")
    work = out.parent / "ask"
    work.mkdir(exist_ok=True)
    shutil.copy(image, work / "template.png")
    ask = ("Use your image generation tool exactly once. Do not run commands, do not write files, do not search the web. "
           f"Pass this file as the input image: {(work / 'template.png').resolve().as_posix()} . Aspect ratio 1:1, highest resolution available. "
           f"Use the text between the markers word for word as the image prompt.\n<<<\n{text}\n>>>\nWhen the image is ready, reply with only its absolute file path.")
    cmd = [exe, "-p", ask, "--output-format", "stream-json", "--print-timeout", f"{o.wait}s", "--sandbox"] + (["--model", o.model] if o.model else [])
    began = time.time()
    try:
        r = subprocess.run(cmd, cwd=work, stdin=subprocess.DEVNULL, capture_output=True, timeout=o.wait + 40, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except subprocess.TimeoutExpired:
        return "no answer in time"
    log = r.stdout.decode("utf-8", "replace") + r.stderr.decode("utf-8", "replace")
    found = [pathlib.Path(m.replace("\\\\", "/")) for m in re.findall(r"(?:[A-Za-z]:|/)[^\"'<>|\n*?]*?\.(?:png|jpe?g|webp)", log)]
    for c in set(re.findall(r'"conversation_id":\s*"([\w-]+)"', log)):
        found += (pathlib.Path.home() / ".gemini/antigravity-cli/brain" / c).rglob("*")
    found = [f for f in found if f.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp") and f.is_file() and f.stat().st_mtime > began - 2 and not f.name.startswith("template")]
    if not found:
        said = re.findall(r'"response":\s*"(.*?)(?<!\\)"', log)
        return (said[-1] if said else log[-300:].replace("\n", " ")) or "no picture"
    shutil.copy(max(found, key=lambda f: f.stat().st_mtime), out)
    return ""


def words(cmd):
    return shlex.split(cmd.replace("\\", "/") if os.name == "nt" else cmd)


def custom(text, image, out, o):
    if not all(k in o.cmd for k in ("{prompt}", "{image}", "{out}")):
        stop("--cmd needs {prompt}, {image} and {out}")
    cmd = [c.replace("{prompt}", text).replace("{image}", str(image)).replace("{out}", str(out)) for c in words(o.cmd)]
    cmd[0] = shutil.which(cmd[0]) or cmd[0]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=o.wait)
    except (OSError, subprocess.TimeoutExpired) as e:
        return str(e)[:300]
    return "" if out.is_file() else (r.stderr or r.stdout or "no picture")[-300:]


def manual(text, image, out, o):
    note = out.with_suffix(".txt")
    note.write_text(text, encoding="utf-8")
    print(f"1. upload {image}\n2. paste {note}\n3. save the answer as {out} (waiting up to {o.wait} s; you can also run this command again later)")
    end = time.time() + o.wait
    while not out.is_file() and time.time() < end:
        time.sleep(2)
    time.sleep(1)
    return "" if out.is_file() else "nothing was saved"


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("shots", help="folder or zip from the capture"), p.add_argument("--what", required=True, help="the object in a few words, with its materials")
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--tool", choices=["agy"]), g.add_argument("--cmd", help="any generator, with {prompt} {image} {out}"), g.add_argument("--manual", action="store_true")
    p.add_argument("--part", action="append", default=[], metavar="NAME=MATERIAL", help='e.g. --part "wood=oiled oak, straight grain"')
    p.add_argument("--views", help="only these, e.g. right,left"), p.add_argument("--count", type=int, default=6, help="how many views (default 6)")
    p.add_argument("--limit", type=int, default=6, help="stop after this many views, retries included (default 6); close-ups of materials come on top, one or two tries each")
    p.add_argument("--yes", action="store_true", help="the user has agreed to send the pictures"), p.add_argument("--again", action="store_true", help="ask again for views that already have a photo")
    p.add_argument("--variant", metavar="NAME", help="make another look of the same object, e.g. old"), p.add_argument("--change", help='with --variant: what is different, e.g. "after eighty years of daily use: varnish flaking off, ..."')
    p.add_argument("--swatches", choices=("on", "off", "only"), default="on", help="one flat close-up per material after the views (default on)")
    p.add_argument("--wait", type=int, default=480, help="seconds to wait for one picture (default 480; a busy Google needs them)"), p.add_argument("--model", help="agy model for the turn")
    o = p.parse_args()
    s = Shots(o.shots)
    if bool(o.variant) != bool(o.change) or o.variant and not re.fullmatch(r"[a-z0-9]+", o.variant):
        stop("--variant (small letters and digits) and --change belong together")
    tag, key = (f"_{o.variant}", f"target_{o.variant}") if o.variant else ("", "target")
    if o.variant and not any(s.path(v, "target") for v in s.views):
        stop("make the first look first (the same command without --variant)")
    for q in o.part:
        name, _, mat = q.partition("=")
        hit = [v for v in s.parts.values() if v["name"] == name]
        if not hit or not mat:
            stop(f"--part {q}: use NAME=MATERIAL with one of: {', '.join(v['name'] for v in s.parts.values())}")
        hit[0]["material"] = mat
    s.data["what"] = o.what
    if o.variant:
        s.data.setdefault("variants", {})[o.variant] = o.change
    s.save()
    for v in s.parts.values():
        if v.get("kind", "solid") != "solid":
            print(f"note: '{v['name']}' is {'see-through' if v['kind'] == 'clear' else 'polished metal'}; it has no surface pattern, its material stays as it is")
    if not s.solid():
        stop("nothing here has a surface pattern (all glass or polished metal). Tune thickness, refraction and roughness instead")
    if o.views:
        names = o.views.split(",")
    else:
        names = [v for v in s.views if not o.variant or s.path(v, "target")]
        names = [v for v in names if not s.views[v].get("close")][:o.count] + [v for v in names if s.views[v].get("close")]
    todo = [v for v in names if v in s.views and (o.again or not s.path(v, key)) and (not o.variant or s.path(v, "target"))]
    if o.swatches == "only":
        todo = []
    # a close-up shows the first look; a picture of the whole atlas is needed to lay it on
    flat = [] if o.swatches == "off" or o.variant or not s.data.get("atlas", {}).get("pos") else [i for i in s.solid() if o.again or str(i) not in s.data.get("swatches", {})][:4]
    if not todo and not flat:
        print("every view has a photo that fits; --again asks anew")
        return
    where = "Google, through agy, on your own quota" if o.tool else "your upload" if o.manual else f"the program {words(o.cmd)[0]}"
    wish = [f"{len(todo)} view(s) ({', '.join(todo)}), up to {o.limit} with retries"] * bool(todo) + [f"up to {len(flat)} flat close-up(s) of the materials ({', '.join(s.parts[i]['name'] for i in flat)}), {2 * len(flat)} with retries"] * bool(flat)
    print(f"Pictures wanted: {' and '.join(wish)}. Your model's pictures go to: {where}.")
    if not o.yes and not o.manual:
        if not sys.stdin.isatty():
            stop("ask the user first, then run again with --yes")
        try:
            yes = input("Go on? [y/N] ").strip().lower() in ("y", "yes")
        except EOFError:
            stop("ask the user first, then run again with --yes")
        if not yes:
            stop("not agreed")
    make, asked, log = agy if o.tool else manual if o.manual else custom, 0, s.data.setdefault("generated", [])

    def get(name, text, image, out):
        for pause in (0, 25, 50, 90) if o.tool else (0,):  # busy servers: wait and ask again; an unanswered turn gives no picture and is not counted
            time.sleep(pause)
            err = make(text, image, out, o)
            if not err or o.manual:
                break
            print(f"{name}: no picture ({err[-160:]})", flush=True)
        if err:
            stop(f"{name}: the generator gave nothing. Finished pictures are kept, run again later")
    for v in todo:
        import unwrap
        known = unwrap.preview(s, v, source=key)  # what the photos so far say about this side
        image, places, moved, left = s.path(v, "target" if o.variant else "beauty"), "the whole object", 0, 0
        if o.variant and known is None:  # without the alpha channel of the target
            image = s.dir / f"{v}{tag}_known.png"
            save(image, s.image(v, "target")[0])
        if known is not None:
            image, places = s.dir / f"{v}{tag}_known.png", plain_places(s, v, known[1])
            save(image, known[0])
            m = s.mask(v)
            if not o.again and not s.views[v].get("close") and (m * (1 - known[1])).sum() < .06 * m.sum():
                print(f"{v}: the photos so far already show {(m * known[1]).sum() / m.sum():.0%} of this side sharply, no picture needed (--again asks anyway)", flush=True)
                continue
        for tries in range(3):
            if asked >= o.limit:
                stop(f"{asked} pictures asked for; ask the user, then run again (finished views are kept)")
            out, t0 = s.dir / f"{v}{tag}_try{tries + 1}.png", time.time()
            out.unlink(missing_ok=True)
            get(v, prompt(s, o.what, places, known is not None, moved, left, o.change, v), image, out)
            asked += 1
            r = fit_photo(s, v, out, base="target" if o.variant else "beauty")
            print(f"{verdict(r)} [{time.time() - t0:.0f} s, picture {asked}]", flush=True)
            log.append(dict(view=v, tries=tries + 1, seconds=round(time.time() - t0), ok=r["ok"], outline=r.get("outline"), bare=r.get("bare"), known=known is not None) | (dict(variant=o.variant) if o.variant else {}))
            if r["ok"]:
                shutil.copy(out, s.dir / f"{v}{tag}_photo.png")
                save(s.dir / f"{v}{tag}_target.png", r["image"], r["mask"])
                s.views[v][key] = f"{v}{tag}_target.png"
            s.save()
            if r["ok"]:
                break
            left, moved = left + r.get("sits", False), moved + (not r.get("sits", False))
        else:
            print(f"{v}: three pictures did not fit; this side is left out and will be filled from the others")

    if not flat or not any(s.path(v, "target") for v in s.views):
        return
    import swatch
    cut = swatch.prepare(s, o.what)
    for i in flat:
        if str(i) not in cut:
            print(f"{s.parts[i]['name']}: too small, or nowhere seen flat enough for a close-up")
    for i, q in cut.items():
        name = s.parts[int(i)]["name"]
        if int(i) not in flat:
            continue
        for tries in range(2):
            out, t0 = s.dir / f"swatch_{i}_try{tries + 1}.png", time.time()
            out.unlink(missing_ok=True)
            get(name, swatch.ask(s, q, o.what, tries), s.dir / f"swatch_{i}_ask.png", out)
            r = swatch.fit(q, s.dir / f"swatch_{i}_ask.png", out)
            print(f"{swatch.verdict(name, q, r)} [{time.time() - t0:.0f} s]", flush=True)
            if r["ok"]:
                shutil.copy(out, s.dir / f"swatch_{i}_photo.png")
                swatch.keep(s, q, r, f"swatch_{i}_photo.png")
                break
        else:
            print(f"{name}: no close-up that fits; this material keeps the detail of the views")


if __name__ == "__main__":
    main()
