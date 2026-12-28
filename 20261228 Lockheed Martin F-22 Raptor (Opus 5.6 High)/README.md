# Splash One

A 72-second dogfight: an F-22 Raptor is jumped above the clouds, turns the tables and shoots the enemy fighter down over the sea.

| File | What it is |
|---|---|
| `Splash One.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live F-22 model to try |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

**The film contains bright flashes.**

There is no footage, photo, stock 3D model or sound sample in it. The code in this folder computes all of it, except the six radio calls, which two Windows voices speak.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 3 GB free.

```
node src/render.mjs film WORKDIR 14     # every frame, 14 pictures averaged; run it again to resume
node src/render.mjs events WORKDIR      # what happens when, for the sound
python src/sound.py WORKDIR             # sound.wav
node src/render.mjs final WORKDIR 95    # joins picture and sound, about 95 MB
node src/page.mjs WORKDIR               # the page
```

The rendering took @MIN@ minutes on an Intel Iris Xe. It uses Vulkan in Chrome; if that is missing, set `ANGLE=d3d11` and expect a slower start.

Useful for changes:

- `node src/render.mjs shots WORKDIR c1:2.4,e2:1 8` draws single frames (shot : second).
- `node src/render.mjs clip WORKDIR c1:1:2.5` draws a piece of a shot.
- `S=.5` in the environment works at half size, which is much faster.
- To render one shot again, delete `WORKDIR/shot-ID.mkv` and run `film` again.

The aircraft are in `src/04-raptor.js` and `src/05-bandit.js`, the shots in `src/12-film.js`, the music and effects in `src/sound.py`. The text of the page is in `src/page.html`.

## The film

| Time | Shot |
|---|---|
| 0:00 | Dawn over the North Pacific; the Raptor rises out of the clouds |
| 0:05 | The pilot, then the head-up display: a bandit straight ahead |
| 0:12 | The two jets pass each other in slow motion |
| 0:14 | Nine-g turn; the bandit gets behind and fires; a missile, and flares |
| 0:25 | The Raptor stands on its tail and the bandit slides past underneath |
| 0:30 | Down to the sea, two low passes, through the speed of sound |
| 0:40 | Lock, weapon bay, missile, chase |
| 0:49 | Hush |
| 0:52 | The kill, and out through the fireball |
| 1:00 | The wreck hits the water |
| 1:03 | Up into the sun, and the title |

The cuts follow a grid of 144 beats a minute. The harmony is E minor for the fight and E major after it.

## Good to know

- The enemy fighter is invented and belongs to no country.
- The flight paths are drawn curves, not a flight simulation, and the fight is much closer than a real one would be.
- The F-22 matches published dimensions. Cockpit, weapon bay and panel lines are simplified.
- The sound was balanced by measurement. Nobody listened to it while making it.
- The renderer and the film joiner started from the code of `20261223 Eagle (Opus 5.6 High)` and `20261228 wingsuit run (Opus 5.6 High)`.
