# Ice Cream

Sixteen seconds of chocolate sauce poured over vanilla ice cream in a steel pan. It rebuilds [this clip on X](https://x.com/DhruvvSaroha/status/2135275965295308849) shot for shot: the same handheld camera move, the same pan, the same order of pours.

| File | What it is |
|---|---|
| `Ice Cream.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live version of the scene to turn around |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, ready-made 3D model or sound sample in it. The original clip was only looked at, to read positions from its pictures.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 3 GB free.

```
python src/sound.py WORKDIR             # sound.wav
node src/render.mjs film WORKDIR 48     # every frame, 48 light paths per pixel
node src/render.mjs final WORKDIR       # joins picture and sound
```

The rendering took about 110 minutes on an Intel Iris Xe, the graphics built into a laptop processor. Afterwards the light program was rearranged so that the live scene also starts in ordinary browsers on Windows. Test frames came out the same, but expect a new render to take about a quarter longer. It saves its work every 16 frames and starts itself again if the graphics driver drops it. Do not run two renders at once on such a chip.

Useful for changes:

- `node src/render.mjs shots WORKDIR 4.4,12.5 24 0.5` draws single frames: seconds, paths per pixel, size.
- After a change, delete the `part-*.mkv` files in `WORKDIR` and run `film` again.

## Make the page again

```
node src/render.mjs figures WORKDIR
node src/page.mjs WORKDIR
```

It needs the finished MP4 and the sound. The text is in `src/page.html`.

## Where things are

| File in `src/` | What it does |
|---|---|
| `solve_camera.py`, `camera_path.py` | Work out the camera from positions read off the original. The result is `camera.json` |
| `04-mound.js` | Sculpts the ice cream: hill, rolls, folds |
| `05-chocolate.js` | Every line of sauce and the falling stream, with its timing |
| `06-render.js`, `glsl/` | The path tracer, noise filter, lens and film colours |
| `sound.py` | Pouring, kitchen and electric piano |

The camera is already solved. To solve it again:

```
python src/solve_camera.py cam.json
python src/camera_path.py cam.json src/camera.json
```

## Where it differs from the original

- The folds of the ice cream match in the large, not wrinkle for wrinkle.
- The sauce follows traced lines. It is not a fluid simulation.
- The film runs at 24 frames a second with film-like motion blur. The posted clip looks like 60.
- The sound is original. Nothing was taken from the post.
