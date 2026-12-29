# Honey Run

One bee, one day, 88 seconds. A honey bee wakes on a flower at dawn, races through the grass, dodges a trout, crosses a town at street level and comes home to a roof garden at sunset.

| File | What it is |
|---|---|
| `Honey Run.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live bee to turn around |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, ready-made 3D model or sound sample in it. All of it is computed by the code in this folder.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 3 GB free.

```
node src/render.mjs events WORKDIR      # cuts and moments the sound needs
python src/sound.py WORKDIR             # sound.wav
node src/render.mjs film WORKDIR 20     # every frame, 20 or more pictures averaged; run it again to resume
node src/render.mjs final WORKDIR 95    # joins picture and sound, about 95 MB
```

The rendering took about 56 minutes on an Intel Iris Xe, the graphics built into a laptop processor. Do not run two renders at once on such a chip: the graphics driver may give up and drop one of them.

Useful for changes:

- `node src/render.mjs shots WORKDIR a5:3.9,b7:1.5 8` draws single frames (shot : second).
- `node src/render.mjs clip WORKDIR b3:2:4` draws a piece of a shot.
- After changing a shot, delete its `shot-ID.mkv` in `WORKDIR` and run `film` again.

The shots and flight paths are in `src/11-film.js`, the bee in `src/04-bee.js`, flowers and grass in `src/07-plants.js`, the town in `src/08-world.js`, the splashes in `src/09-water.js`, and light, sky and water surface in `src/06-light.js`.

## Make the page again

```
node src/render.mjs figures WORKDIR
node src/page.mjs WORKDIR
```

It needs the finished MP4 and the sound. The text is in `src/page.html`.

## The film

| Time | Shot |
|---|---|
| 0:00 | Dew at dawn; the bee asleep on a flower |
| 0:06 | One eye open, the shake-off, take-off |
| 0:15 | Through the grass |
| 0:21 | The dandelion, in slow motion |
| 0:25 | Low over the pond |
| 0:28 | The trout, in slow motion |
| 0:32 | Up, and there is the town |
| 0:37 | The dive into the street, and under a moving car |
| 0:47 | The puddle, in slow motion |
| 0:50 | Between the café tables |
| 0:54 | Soap bubbles, then the fountain |
| 1:04 | Straight up the church tower |
| 1:07 | The roof garden at sunset, touchdown on a sunflower |
| 1:15 | Face to face |
| 1:19 | The swarm, the town, the title |

Every cut falls on a beat of 144 a minute, which is 10 frames.

## Good to know

- It is animation written as formulas, not a physics simulation. Water drops follow gravity but do not push each other.
- In normal-speed shots the wings are drawn slower than in life, because at the true 230 beats a second they would vanish into a blur.
- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- The maths helpers, the WebGL layer, the render driver and part of the sound code started from `20261228 Jurassic Park (Opus 5.6 High)`.
