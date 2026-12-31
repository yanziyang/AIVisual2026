# A Letter for the Whale

Mio delivers post on a bicycle with fold-out wings. Today's letter is a child's crayon drawing, addressed to a whale that lives above the clouds. 117 seconds, 27 shots.

The request (see `Prompt.md`) pointed to a Ghibli-style clip on X. This film keeps to that style: big summer clouds, a town by the sea, a girl who flies. The story, the characters, the shots and the music are original.

| File | What it is |
|---|---|
| `A Letter for the Whale.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live 3D view you can steer |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

Everything comes from code. There is no footage, ready-made 3D model, painted picture or sound sample in it.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 4 GB free. Set `N=8` in the environment first, as for the film. It is the number of pictures averaged into one frame, and fast shots use more on their own.

```
node src/render.mjs film WORKDIR      # every frame
node src/render.mjs events WORKDIR    # when things happen, for the sound
python src/sound.py WORKDIR           # sound.wav
node src/render.mjs final WORKDIR     # joins picture and sound
```

The rendering took about 75 minutes on an Intel Iris Xe, the graphics built into a laptop processor. It saves its work every 24 frames, so you can stop it and run the same command again. Do not run two renders at once on such a chip.

Useful for changes:

- `node src/render.mjs shots WORKDIR c3:3.2,n4:6 8` draws single frames (shot : second, then pictures per frame). Set `S=.5` in the environment for half size.
- `node src/render.mjs sheet WORKDIR 1.7 "" 2` draws the whole film as small pictures, one every 1.7 seconds. With `S=.3334` it takes under a minute.
- After changing a shot, delete its `ID-*.mkv` files in `WORKDIR/parts` and run `film` again. Only the missing pieces are rendered.

| Look here | For |
|---|---|
| `src/11-film.js` | Every shot: paths, cameras, faces, light, effects, timing |
| `src/10-render.js` | How one frame is averaged from many pictures, and the painter filter |
| `src/04-shade.js` | Materials: painted light in three tones, grass, leaves, sea, people |
| `src/05-sky.js` | Clouds, sky and the four moods: day, late, gold, night |
| `src/06-land.js`, `src/07-props.js` | Landscape, trees, meadow; cottage, windmill, town, viaduct, train, lanterns |
| `src/08-hero.js`, `src/09-whale.js` | Mio, Mochi, the bicycle and the child; the whale and its garden |
| `src/sound.py` | The waltz and all sounds |

## Make the page again

```
node src/render.mjs figures WORKDIR
node src/page.mjs WORKDIR
```

It needs the finished MP4, the sound and `WORKDIR/numbers.json`, a small file with the figures for the table: `{"pictures": 25344, "mtri": 3.8, "minutes": 75, "lufs": -14.9}`. The text is in `src/page.html`.

## The film

| Time | Shots | What happens |
|---|---|---|
| 0:00 | a1 to a4 | Morning in the meadow: the letter, Mio, the way to the cliff |
| 0:16 | a5 to a7 | Faster, wings out, the leap |
| 0:27 | b1, b2 | The dive, and the title |
| 0:37 | b3 to b5 | Under the viaduct and over the roofs |
| 0:49 | b6, c1, c2 | Up the cloud tower, through it, and out into the evening |
| 1:01 | c3, c4 | The whale rises. Its eye |
| 1:10 | c5 to c8 | The garden on its back, the post box, and down again |
| 1:25 | n1 to n3 | Lantern night in the town. The child who sent the letter looks up |
| 1:37 | n4 to n6 | The whale comes to the festival |

The music is a waltz at 120 beats a minute. One bar is exactly 36 frames, and every cut falls on a bar line.

## Good to know

- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- Faces and hands are simple. Cloth and hair follow curves and are not simulated.
- The basic maths and the way the browser is driven started from `20261231 F-15 Eagle (Opus 5.6 High)`. The painted look, the world, the characters, the film and the score are new.
- Not made by or connected with Studio Ghibli.
