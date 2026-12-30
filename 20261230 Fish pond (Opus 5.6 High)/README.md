# The Smallest Ocean

A mossy stone basin in a garden, sixty-five centimetres wide. A drop falls, five fish notice, they chase each other, and one of them leaps out of the water. Then evening comes. 72.5 seconds, 16 shots.

The basin, the bamboo spout, the pebbles and the falling drop follow a clip posted on X (the link is in `Prompt.md`). That clip has no fish in it: the fish, their story, the underwater views, the leap and the music are new.

| File | What it is |
|---|---|
| `The Smallest Ocean.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live pond you can click |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, ready-made 3D model or sound sample in it. All of it is computed by the code in this folder.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 4 GB free.

```
node src/sim/drop.mjs WORKDIR 48 .175 260     # the drop and its jet
node src/sim/splash.mjs WORKDIR out .3        # the fish leaves the water
node src/sim/splash.mjs WORKDIR in .3         # and lands
node src/render.mjs film WORKDIR              # every frame
python src/sound.py WORKDIR                   # sound.wav
node src/render.mjs final WORKDIR             # joins picture and sound
```

The rendering took about 71 minutes on an Intel Iris Xe, the graphics built into a laptop processor. It saves its work every 24 frames and starts itself again if the graphics driver drops it. Do not run two renders at once on such a chip.

Useful for changes:

- `node src/render.mjs shots WORKDIR leap:4.4,eye:1 24 .5` draws single frames (shot : second, then pictures per frame, then size).
- After changing a shot, delete its `ID-*.mkv` files in `WORKDIR/parts` and run `film` again. Only the missing pieces are rendered.

| Look here | For |
|---|---|
| `src/06-film.js` | Every shot: paths, cameras, light, timing |
| `src/05-render.js` | How one frame is averaged from 24 pictures |
| `src/04-fish.js` | The body, the swimming and the colours of the fish |
| `src/03-models.js` | Basin, moss, ferns, leaves, pebbles, bamboo |
| `src/sim/` | The two water simulations and the path of the leap |
| `src/glsl/` | The programs for the graphics chip: materials, light, water, waves, caustics |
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
| 0:00 | The basin |
| 0:05 | A drop on the lip of the bamboo |
| 0:08 | Falling, with the garden upside down inside it |
| 0:11 | Crater and jet, about 29 times slower than life |
| 0:16 | The same moment from below |
| 0:21 | Five fish from straight above |
| 0:26 | Beside the red and white one |
| 0:32 | Eye to eye |
| 0:35 | A leaf comes down |
| 0:40 | And is inspected |
| 0:43 | The chase, in three cuts |
| 0:51 | The leap |
| 0:58 | The landing |
| 1:02 | Evening, fireflies and the title |

Every cut falls on the beat of the music, which runs at 96 beats a minute.

## Good to know

- Light bounces once. The colour that spills from one surface to the next is an average for the whole garden.
- The fish follows a planned path. The water reacts to the fish, but does not push back on it.
- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- The render driver, the small maths library and some instruments in the sound code started from `20261230 future world #1 (Opus 5.6 High)`.
