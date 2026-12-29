# Acorn Fever

One squirrel, one very shiny acorn, 78 seconds. A red squirrel wakes in a hollow oak, spots an acorn on the far side of the forest and runs for it: down the trunk, through a hollow log, across a stream, along the branches and over the big gap. Then a hawk joins in.

| File | What it is |
|---|---|
| `Acorn Fever.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live squirrel to turn around |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, ready-made 3D model or sound sample in it. All of it is computed by the code in this folder.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 2 GB free.

```
node src/render.mjs events WORKDIR      # cuts and moments the sound needs
python src/sound.py WORKDIR             # sound.wav
node src/render.mjs film WORKDIR 20     # every frame, 20 or more pictures averaged
node src/render.mjs final WORKDIR 95    # joins picture and sound, at most about 95 MB
```

The rendering took about 73 minutes on an Intel Iris Xe, the graphics built into a laptop processor. It saves its work every 36 frames and starts itself again if the graphics driver drops it. Do not run two renders at once on such a chip.

Useful for changes:

- `node src/render.mjs shots WORKDIR c3:2.6,e4:2.4 8` draws single frames (shot : second).
- `node src/render.mjs clip WORKDIR b3:1:2` draws a piece of a shot.
- After changing a shot, delete its `shot-ID.mkv` in `WORKDIR` and run `film` again.

The shots and cameras are in `src/11-film.js`, the squirrel in `src/04-squirrel.js`, the forest in `src/07-forest.js`, the hawk in `src/08-hawk.js`, and light, sky and haze in `src/06-light.js`.

## Make the page again

```
node src/render.mjs figures WORKDIR
node src/page.mjs WORKDIR
```

It needs the finished MP4 and the sound. The text is in `src/page.html`.

## The film

| Time | Shot |
|---|---|
| 0:00 | Morning in the forest, around the old oak to the hollow |
| 0:06 | One eye open |
| 0:09 | Through the squirrel's eyes: something glints |
| 0:12 | The acorn, and the wanting |
| 0:16 | Straight down the trunk, through its eyes |
| 0:19 | Across the leaves and through the hollow log |
| 0:27 | Stepping stones, the last one in slow motion |
| 0:31 | Up the next tree and along the branch road |
| 0:36 | The leap, in slow motion |
| 0:40 | Touchdown |
| 0:43 | A shadow, and the hawk |
| 0:47 | The chase, first as the hawk sees it |
| 0:52 | The grab, in slow motion |
| 0:55 | The fall, and the leaf heap |
| 1:02 | Got it |
| 1:06 | Supper for three, at dusk |
| 1:10 | Fireflies and the title |

Every cut falls on a beat of 160 a minute, which is 9 frames.

## Good to know

- It is animation written as formulas, not a physics simulation. Leaves fall and flutter on their own but do not push each other.
- The squirrel has larger eyes and a bigger head than a real one, as in most animated films.
- A real squirrel sees fewer colours than we do. The shots through its eyes keep ours.
- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- The maths helpers, the WebGL layer, the render driver, much of the light code and the instruments in the sound code started from `20261228 Bee (Opus 5.6 High)`.
