# Singularity

One astronaut, one black hole, 137 seconds. A small ship flies too close, breaks up, and leaves its pilot falling alone. They cross the horizon, come apart into light and arrive at the point where every path ends. Then that point turns out to be a beginning.

| File | What it is |
|---|---|
| `Singularity.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live black hole you can fly around and fall into |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, ready-made 3D model or sound sample in it. All of it is computed by the code in this folder.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 4 GB free.

```
node src/render.mjs events WORKDIR      # cuts and moments the sound needs
python src/sound.py WORKDIR             # sound.wav
node src/render.mjs film WORKDIR 16     # every frame, 16 or more pictures averaged
node src/render.mjs final WORKDIR 95    # joins picture and sound, at most about 95 MB
```

The rendering took about 68 minutes on an Intel Iris Xe, the graphics built into a laptop processor. It saves its work every 48 frames and starts itself again if the graphics driver drops it. Do not run two renders at once on such a chip.

Useful for changes:

- `node src/render.mjs shots WORKDIR a3:3,c2:5 8` draws single frames (shot : second).
- `node src/render.mjs clip WORKDIR b2:1:2` draws a piece of a shot.
- `node src/check-shadow.mjs WORKDIR` measures the black disk in the picture and compares it with the size the theory gives.
- After changing a shot, delete its `shot-ID.mkv` in `WORKDIR` and run `film` again.

The shots and cameras are in `src/04-film.js`. Everything you see is in `src/glsl/`: the black hole in `hole.glsl`, the astronaut in `suit.glsl`, the ship in `ship.glsl`, the eye in `eye.glsl`, and one file for each place after the horizon.

## Make the page again

```
node src/render.mjs figures WORKDIR
node src/page.mjs WORKDIR
```

It needs the finished MP4 and the sound. The text is in `src/page.html`.

## The film

| Time | Shot |
|---|---|
| 0:00 | Darkness, and one line of text |
| 0:03 | An eye opens, with the black hole in it |
| 0:10 | The hole, and a very small ship |
| 0:19 | The pilot |
| 0:25 | Full burn |
| 0:30 | Low over the disk |
| 0:37 | Where light goes in circles |
| 0:41 | The ship is pulled apart |
| 0:46 | Alone |
| 0:53 | The horizon, crossed at 0:57. The black bars open here and stay open |
| 1:03 | All the light from outside, squeezed into a ring |
| 1:08 | The astronaut turns into light |
| 1:14 | Every life a thread |
| 1:21 | The cathedral |
| 1:28 | It has no size |
| 1:33 | The point |
| 1:39 | Nothing |
| 1:41 | Everything |
| 1:50 | Ten billion years |
| 1:57 | First light |
| 2:03 | The eye, again |
| 2:10 | The title |

Every cut falls on a beat of 120 a minute, which is 12 frames.

## Good to know

- The bending of light around the hole, and the view while falling through the horizon, follow Einstein's equations for a hole that does not spin. Everything from 1:08 on is imagination: nobody knows what happens at a singularity.
- The disk is less lopsided than the real thing would be. Its brighter side is toned down so that both sides can be seen.
- The size of the black disk was measured in the picture and matches the exact formula to within 0.03 degrees.
- The film has bright flashes at about 1:07, 1:21 and 1:41. That matters for people who are sensitive to flashing light.
- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- The render driver, the WebGL layer and the instruments in the sound code started from `20261229 Squirrel (Opus 5.6 High)`.
