# A Star Went Down

A star falls into a rift in the ground. Pip, a small moth, goes after it: past waterfalls, through a garden of glowing fungi and a gorge full of crystals, down to a dark lake where something very large is asleep. 142 seconds, 28 shots.

The request (see `Prompt.md`) named the anime Made in Abyss as an example. This film does not copy it. It keeps one broad idea, a journey down into a deep and beautiful hole. The story, the world, the characters, the shots and the music are original.

| File | What it is |
|---|---|
| `A Star Went Down.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live 3D view you can steer |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

Everything comes from code. There is no footage, ready-made 3D model, painted picture or sound sample in it.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 4 GB free.

```
node src/render.mjs film WORKDIR      # every frame
node src/render.mjs events WORKDIR    # when things happen, for the sound
python src/sound.py WORKDIR           # sound.wav
node src/render.mjs final WORKDIR     # joins picture and sound
```

The rendering took about 55 minutes on an Intel Iris Xe, the graphics built into a laptop processor. It saves its work every 24 frames, so you can stop it and run the same command again. Do not run two renders at once on such a chip.

Useful for changes:

- `node src/render.mjs shots WORKDIR c3:3.6,e4:3.4 8` draws single frames (shot : second, then pictures per frame). Set `S=.5` in the environment for half size.
- `node src/render.mjs sheet WORKDIR .8 "" 4` draws the whole film as small pictures, one every 0.8 seconds. With `S=.25` it takes about a minute.
- After changing a shot, delete its `ID-*.mkv` files in `WORKDIR/parts` and run `film` again. Only the missing pieces are rendered.

| Look here | For |
|---|---|
| `src/09-film.js` | Every shot: paths, cameras, faces, light, effects, timing |
| `src/08-render.js` | How one frame is averaged from many pictures, and the look of each place |
| `src/04-shade.js` | Materials: rock, moss, fur, wings, eyes, wet skin, the star |
| `src/05-air.js` | Sky, fog, waterfalls, lake, drifting lights, glow, final colours |
| `src/06-world.js` | The four places: falls, garden, gorge, lake cave |
| `src/07-cast.js` | Pip, the star and the big one |
| `src/sound.py` | The score and all sounds |

## Make the page again

```
node src/render.mjs figures WORKDIR
node src/page.mjs WORKDIR
```

It needs the finished MP4, the sound and `WORKDIR/numbers.json`, a small file with the figures for the table: `{"pictures": 34200, "mtri": 65, "minutes": 55, "lufs": -13.7}`. The text is in `src/page.html`.

## The film

| Time | Shots | What happens |
|---|---|---|
| 0:00 | a1 to a5 | Night at the rim. A star falls in; Pip wakes, looks down and leaps |
| 0:20 | b1 to b4 | Down beside the waterfalls, and the title |
| 0:40 | c1 to c4 | The lantern garden lights up as Pip passes |
| 1:00 | d1 to d3 | The crystal gorge, until the lights go out |
| 1:12 | e1 to e4 | Solid ground that turns out to be alive, and the chase |
| 1:32 | f1 to f4 | The dying star on its island; the big one comes back; the star lights |
| 1:47 | g1 to g5 | Up through every place again and into the sky |
| 2:12 | h1, h2 | Home |

The music runs at 96 beats a minute. One bar is exactly 60 frames, and every cut falls on a bar line.

## Good to know

- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- Pip's face is simple, and the water is a moving pattern, not a fluid simulation.
- The basic maths, the browser driver and the instruments of the orchestra started from `20261231 Ghibli-style (Opus 5.6 High)`. The look, the world, the characters, the film and the score are new.
- Not made by or connected with the makers of Made in Abyss.
