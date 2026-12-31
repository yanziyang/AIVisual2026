# One Cherry

A cherry falls from its twig. It lies under the snow, sprouts, and grows into a tree that lives through a storm, an autumn and a winter. Then it blossoms, and it is no longer alone. Two minutes in 20 shots, all computed. The request is in `Prompt.md`.

| File | What it is |
|---|---|
| `One Cherry.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live tree you can grow, turn and send through the seasons |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, ready-made 3D model or sound sample in it. All of it is computed by the code in this folder.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 8 GB free.

```
SAMPLES=24 node src/render.mjs film WORKDIR     # every frame, 24 pictures each (8 is faster and rougher)
python src/sound.py WORKDIR                     # sound.wav
node src/render.mjs final WORKDIR               # joins picture and sound
```

In PowerShell, write `$env:SAMPLES=24` on a line of its own first. The rendering took about 40 minutes on an Intel Iris Xe, the graphics built into a laptop processor. It saves its work every 24 frames and starts itself again if the graphics driver drops it.

Useful for changes:

- `node src/render.mjs sheet WORKDIR 2.5` draws the whole film as one contact sheet, a picture every 2.5 seconds.
- `node src/render.mjs shots WORKDIR a1:3,f3:4 16` draws single frames (shot : seconds, then pictures per frame).
- After a change, delete the matching `f-*.mkv` files in `WORKDIR/parts` (the number is the first frame) and run `film` again. Only the missing pieces are rendered.

| Look here | For |
|---|---|
| `src/08-film.js` | The whole film: every shot, camera, season, light and timing |
| `src/04-tree.js` | How the tree is built, and when each part of it is born |
| `src/glsl/bake_leaf.glsl` | The painted leaf: outline, veins, height |
| `src/glsl/leaf_vs.glsl`, `src/glsl/leaf_fs.glsl` | Leaves unfolding, turning, falling, flying, and the light through them |
| `src/glsl/sway.glsl` | Wind, and the bent neck of the seedling |
| `src/05-field.js` | Land, grass, daisies and the distant trees |
| `src/07-actors.js` | Cherries, dew, leaf hairs, the ladybird, soil and leaf cells |
| `src/06-render.js` | How one frame is averaged from many pictures |
| `src/sound.py` | Music and sound |

## Make the page again

```
node src/render.mjs figures WORKDIR
node src/page.mjs WORKDIR
```

It needs the finished MP4 and the sound. The text is in `src/page.html`.

## The film

| Time | Shot |
|---|---|
| 0:00 | Two cherries; one lets go |
| 0:07 | The fall, in slow motion, and the landing |
| 0:12 | A year on the ground: it withers, snow, thaw, a sprout |
| 0:20 | The seedling stands up |
| 0:25 | Years: four winters in twelve seconds |
| 0:37 | The grown tree, the title |
| 0:42 | From 17 metres to 3 centimetres in one move |
| 0:52 | Inside the leaf |
| 1:00 | The ladybird |
| 1:07 | Storm |
| 1:15 | Autumn, and the gust that takes all the leaves |
| 1:27 | Winter |
| 1:32 | A flower opens, then the whole crown |
| 1:47 | The valley |
| 1:55 | Two cherries again |

## Worth knowing

- The request pointed to a clip by tabaga_ on X, a flight from a whole tree to the veins of one leaf. The shot at 0:42 takes up that idea. Story, tree, code and music are new.
- There is flashing light: lightning at 1:08, 1:11 and 1:13, bright washes at 0:52 and 1:00, and fast seasons from 0:25 to 0:37. That matters for people who are sensitive to it.
- The film is not path traced. The page explains how the light works, and what is only estimated.
- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- `src/01-math.js`, `src/02-gl.js`, `src/render.mjs` and many instruments in `src/sound.py` come from the earlier films "Slipstream" and "Where the River Falls".
