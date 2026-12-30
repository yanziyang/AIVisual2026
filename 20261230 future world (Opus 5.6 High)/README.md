# Above the Rain

A flying car wakes up in a wet garage, dives into a crowded city, meets a giant cat made of light, climbs through a shaft of turning rings and comes out above the clouds. 76 seconds, 20 shots. The journey follows a clip posted on X (the link is in `Prompt.md`). The car, both cities, the cats and the music are new.

| File | What it is |
|---|---|
| `Above the Rain.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live scene you can look around in |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, ready-made 3D model or sound sample in it. All of it is computed by the code in this folder.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 4 GB free.

```
node src/models.mjs WORKDIR all         # the car and the cats
node src/render.mjs film WORKDIR        # every frame
python src/sound.py WORKDIR             # sound.wav
node src/render.mjs final WORKDIR       # joins picture and sound
```

The rendering took about 48 minutes on an Intel Iris Xe, the graphics built into a laptop processor. It saves its work every 24 frames and starts itself again if the graphics driver drops it. Do not run two renders at once on such a chip.

Useful for changes:

- `node src/render.mjs shots WORKDIR lift:2.5,cat:1 16 .5` draws single frames (shot : second, then pictures per frame, then size).
- After changing a shot, delete its `ID-*.mkv` files in `WORKDIR/parts` and run `film` again. Only the missing pieces are rendered.

| Look here | For |
|---|---|
| `src/11-film.js` | Every shot: paths, cameras, light, timing |
| `src/03-render.js` | How one frame is averaged from 16 to 36 pictures |
| `src/car.mjs`, `src/creatures.mjs` | The formulas for the car and the cats |
| `src/06-parts.js`, `src/07-city.js` | The lower city |
| `src/10-skycity.js` | The city above the clouds |
| `src/glsl/` | The programs for the graphics chip: materials, light, mist, clouds, fur, rain |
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
| 0:00 | Rain, a train, lightning |
| 0:05 | The tail light wakes up |
| 0:07 | A turbine wheel spins up |
| 0:09 | Lift-off, and out of the garage |
| 0:12 | Over the edge |
| 0:15 | Side by side |
| 0:18 | From the bonnet |
| 0:22 | A bowl of noodles |
| 0:25 | The big cat |
| 0:32 | Racing the train |
| 0:36 | Under the airship |
| 0:39 | Skimming the water |
| 0:42 | Up the shaft |
| 0:47 | Out of the clouds |
| 0:53 | Hanging gardens |
| 0:57 | Somebody watches |
| 1:00 | Eye to eye |
| 1:02 | The gate |
| 1:05 | Inside the rings |
| 1:07 | The world above, and the title |

Every cut falls on the half-second grid of the music, which is 120 beats a minute.

## Good to know

- The film has bright flashes at about 0:03, 0:46 and 1:07, and fast tunnels before the last two. That matters for people who are sensitive to flashing light.
- Light bounces only once in most places, and the spray is thrown particles, not a water simulation.
- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- The render driver and the instruments in the sound code started from `20261229 singularity (Opus 5.6 High)`, and the small maths library from `20261228 wingsuit run (Opus 5.6 High)`.
