# Threading the Sky

A 49-second wingsuit film: off a summit, through a crack in a rock wall, between twin spires, into a cloud and out over a fjord.

| File | What it is |
|---|---|
| `Threading the Sky.mp4` | The film: 1920×1080, 60 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with things to try |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, 3D model or sound sample in it. All of it is computed by the code in this folder.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 3 GB free.

```
node src/world.mjs WORKDIR              # mountains and fjord, about a minute
node src/render.mjs film WORKDIR 10     # every frame, 10 pictures averaged; run it again to resume
node src/render.mjs events WORKDIR      # flight data for the sound
python src/sound.py WORKDIR             # sound.wav, under a minute
node src/render.mjs final WORKDIR 95    # joins picture and sound, about 95 MB
```

The rendering took 39 minutes on an Intel Iris Xe. It uses Vulkan in Chrome; if that is missing, set `ANGLE=d3d11` and expect several minutes before the first picture.

Useful for changes:

- `node src/render.mjs shots WORKDIR b1:0.9,e1:0.5 8` draws single frames (shot : second).
- `node src/render.mjs clip WORKDIR e1:0:1` draws a piece of a shot.
- With `CHECK=1`, `shots` also goes through every frame of the film and lists the closest distance to rock and the fastest camera turn for each shot.

The flight line is in `src/03-path.js`. The rock is cut around it, so moving the line moves the crack. The shots are in `src/11-film.js`.

## Make the page again

```
node src/page.mjs WORKDIR
```

It needs the finished MP4 and the sound. The text is in `src/page.html`. Pictures are kept in `WORKDIR`; delete `figures.json` there to draw them again.

## The film

| Time | Shot |
|---|---|
| 0:00 | The edge |
| 0:05 | The drop, seen from above |
| 0:08 | Past the camera, towards the wall |
| 0:12 | The visor |
| 0:13 | Into the crack; the walls close behind; on edge through the narrowest part |
| 0:25 | Shot out of the rock |
| 0:27 | Between the spires, with one full roll |
| 0:32 | Over the cloud tops |
| 0:35 | White. The music stops |
| 0:37 | Out of the clouds, then again from outside and slower |
| 0:42 | The whole fjord, and the title |

The cuts follow a grid of 144 beats a minute. The harmony is D minor until the clouds and D major after them.

## Good to know

- Speed and banking are believable, but this is a drawn flight line, not an aerodynamic simulation.
- The sound was balanced by measurement. Nobody listened to it while making it.
- The renderer, the erosion program and the film joiner started from the code of `20261223 Eagle (Opus 5.6 High)`.
