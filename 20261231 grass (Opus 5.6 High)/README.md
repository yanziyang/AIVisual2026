# Downwind

A drop falls from a blade of grass, and a dandelion seed lets go. The film follows it over a meadow, past a lake, through a storm and into the night, until it lands and grows. Then the whole meadow lets go. Two minutes in 20 shots, all computed. The request is in `Prompt.md`.

| File | What it is |
|---|---|
| `Downwind.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live meadow you can look around in and blow on |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, ready-made 3D model or sound sample in it. All of it is computed by the code in this folder.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 3 GB free.

```
node src/render.mjs film WORKDIR      # every frame, about 20 pictures each
python src/sound.py WORKDIR           # sound.wav
node src/render.mjs final WORKDIR     # joins picture and sound
```

The rendering took about 56 minutes on an Intel Iris Xe, the graphics built into a laptop processor. It saves its work every 24 frames and starts itself again if the graphics driver drops it. For a faster, rougher film set `SAMPLES` to 6 first (in PowerShell: `$env:SAMPLES=6`).

Useful for changes:

- `node src/render.mjs sheet WORKDIR 2.5` draws the whole film as one contact sheet, a picture every 2.5 seconds.
- `node src/render.mjs shots WORKDIR a1:3,f1:6 16` draws single frames (shot : seconds, then pictures per frame).
- After a change, delete the matching `f-*.mkv` files in `WORKDIR/parts` (the number is the first frame) and run `film` again. Only the missing pieces are rendered.

| Look here | For |
|---|---|
| `src/08-film.js` | The whole film: every shot, camera, light and timing |
| `src/04-grass.js`, `src/glsl/grass_vs.glsl`, `src/glsl/grass_fs.glsl` | The grass: four rings of blades, how one bends, how light goes through it |
| `src/glsl/wind.glsl` | The wind that everything shares |
| `src/05-flora.js` | Flowers, tall grasses, cattails and conifers |
| `src/06-actors.js` | Dandelion seeds, butterflies, the stag |
| `src/03-land.js`, `src/glsl/sky.glsl`, `src/glsl/air_fs.glsl` | Land, mountains, sky and mist |
| `src/07-render.js` | How one frame is averaged from many pictures |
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
| 0:00 | A drop on a blade |
| 0:07 | Low through wet grass |
| 0:12 | The dandelion clock; the seeds let go |
| 0:22 | Up out of the grass: the valley, the title |
| 0:30 | The chase |
| 0:37 | Flowers through a long lens, poppies |
| 0:47 | One butterfly, then hundreds |
| 0:55 | Waves of wind from the air |
| 1:00 | The lake and the stag |
| 1:07 | Storm, and rain on the seed |
| 1:17 | Sun and a rainbow |
| 1:22 | Dusk, fireflies, the Milky Way |
| 1:35 | The landing |
| 1:40 | A year in ten seconds |
| 1:50 | The whole meadow lets go |

## Worth knowing

- The request pointed to a clip by Eri Dervishi (@eridots) on X: a meadow, a misty lake with cattails and forest light, made in the Godot engine. This film takes up the meadow and the lake. Story, plants, code and music are new.
- There is flashing light: lightning at 1:08 and 1:11, and quick days and nights from 1:40 to 1:49. That matters for people who are sensitive to it.
- The film is not path traced. The page explains how the light works, and what is only estimated.
- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- `src/01-math.js`, `src/02-gl.js`, `src/render.mjs` and the instruments in `src/sound.py` come from the earlier films in this repository, last used in "One Cherry".
