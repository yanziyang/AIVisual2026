# Tailwind

A pelican, a red bicycle, a basket of fish and no brakes. 90 seconds. A pelican rides through a village by the sea, loses his brakes on the cliff road, runs out of pier, and remembers in mid-air that he has wings. Then he takes the fish home.

| File | What it is |
|---|---|
| `Tailwind.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live pelican to turn around |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, ready-made 3D model or sound sample in it. All of it is computed by the code in this folder.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 3 GB free.

```
node src/render.mjs events WORKDIR      # cuts and moments the sound needs
python src/sound.py WORKDIR             # sound.wav
node src/render.mjs film WORKDIR 24     # every frame, 24 pictures averaged into each
node src/render.mjs final WORKDIR 95    # joins picture and sound, at most about 95 MB
```

The rendering took about 49 minutes on an Intel Iris Xe, the graphics built into a laptop processor. It saves its work every 36 frames and picks up where it stopped. Do not run two renders at once on such a chip.

Useful for changes:

- `node src/render.mjs shots WORKDIR f1:1.5,g3:1.3 8` draws single frames (shot : second).
- `node src/render.mjs clip WORKDIR c6:0:2` draws a piece of a shot.
- After changing a shot, delete its `shot-ID.mkv` in `WORKDIR` and run `film` again.

The shots and cameras are in `src/11-film.js`, the pelican in `src/04-pelican.js`, the bicycle in `src/07-bike.js`, the coast in `src/08-world.js`, the materials and the sea in `src/05-shade.js`, and light, sky and haze in `src/06-light.js`.

## Make the page again

```
node src/render.mjs figures WORKDIR
node src/page.mjs WORKDIR
```

It needs the finished MP4 and the sound. The text is in `src/page.html`.

## The film

| Time | Shot |
|---|---|
| 0:00 | Morning on the coast |
| 0:05 | A foot finds the pedal, a look at breakfast, and off |
| 0:13 | Down the lane, under the washing, out of the village |
| 0:21 | Three gulls on a wall |
| 0:23 | The cliff road, with company |
| 0:29 | The brake cable, and no brakes |
| 0:35 | The pouch parachute |
| 0:38 | Onto the pier, at full speed |
| 0:45 | Over the edge, an idea, and the fall |
| 0:53 | Wings |
| 0:56 | Skimming the sea, on to the lighthouse, and the fish come back |
| 1:10 | Landing, supper, home |
| 1:23 | Into the sunset, and the title |

Every cut falls on a beat of 144 a minute, which is 10 frames.

## Good to know

- It is animation written as formulas, not a physics simulation.
- The pelican has larger eyes than a real one, and wing tips that work like hands, as in most animated films.
- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- The maths helpers, the WebGL layer, the render driver, much of the light code and the instruments in the sound code started from `20261229 Squirrel (Opus 5.6 High)`.
