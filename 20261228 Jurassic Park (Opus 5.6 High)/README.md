# Cinderhorn

An 84-second dinosaur adventure. A volcano wakes, a ranger in a small gyrocopter refuses to leave, and a herd has to reach the coast with something behind it.

It is an original story in the spirit of *Jurassic Park*. The island, the animals, the music and every scene are its own; nothing is taken from the film.

| File | What it is |
|---|---|
| `Cinderhorn.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with live animals to turn around |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, ready-made 3D model or sound sample in it. All of it is computed by the code in this folder.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 3 GB free.

```
node src/sculpt.mjs WORKDIR             # animals, aircraft and rocks
COARSE=2.7 SUF=_lo node src/sculpt.mjs WORKDIR maw,horn,glide    # light copies for the distance
node src/world.mjs WORKDIR WORKDIR/map.ppm    # the island, and a map of it
node src/render.mjs events WORKDIR      # cuts and moments the sound needs
python src/sound.py WORKDIR             # sound.wav
node src/render.mjs film WORKDIR 20     # every frame, 20 pictures averaged; run it again to resume
node src/render.mjs final WORKDIR 95    # joins picture and sound, about 95 MB
```

The second line is written for a Unix-style shell. In PowerShell, set `$env:COARSE` and `$env:SUF` first and clear them afterwards.

The rendering took about 80 minutes on an Intel Iris Xe, the graphics built into a laptop processor. It uses Vulkan in Chrome; if that is missing, set `ANGLE=d3d11` and expect a longer start.

Useful for changes:

- `node src/render.mjs shots WORKDIR c4:3.1,d1:2 8` draws single frames (shot : second).
- `node src/render.mjs clip WORKDIR d2:1:2` draws a piece of a shot.
- After changing a shot, delete its `shot-ID.mkv` in `WORKDIR` and run `film` again.

The shots are in `src/09-film.js`, the animals in `src/sculpt.mjs`, their skeletons in `src/03-rig.js`, the way they move in `src/07-move.js`, the sky and eruption in `src/05-sky.js`.

## Make the page again

```
node src/render.mjs figures WORKDIR
node src/page.mjs WORKDIR
```

It needs the finished MP4 and the sound. The text is in `src/page.html`.

## The film

| Time | Shot |
|---|---|
| 0:00 | Dawn patrol over the forest, the pilot, longnecks in the lake |
| 0:13 | The herd at peace |
| 0:17 | Silence, then the mountain opens |
| 0:23 | "Get out. Now." "Not without them." |
| 0:27 | The stampede, led by red smoke, under falling fire |
| 0:37 | The hunter steps out of the ash |
| 0:42 | The chase, four shots |
| 0:52 | The leap, at a quarter of real speed |
| 0:55 | The old bull turns round |
| 0:59 | Between fire and horn |
| 1:02 | The canyon, with the ash behind |
| 1:06 | Out into the light |
| 1:10 | Mother and calf, the island, the title |
| 1:21 | One more thing |

Every cut falls on a beat of 120 a minute, which is 12 frames.

## Good to know

- The animals are invented. They borrow from real groups, but none is a real species. Their voices, speeds and sizes are made up too.
- Movement is animation written as formulas, not a physics simulation. Only the rain that wore down the island is simulated.
- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- The maths helpers, the WebGL layer, the renderer and part of the sound code started from `20261228 Jurassic seas (Opus 5.6 High)`.
