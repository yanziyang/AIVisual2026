# Room Service

A hotel by the sea has stood empty for sixty years. A drop of water rings the bell at the front desk, and in the flooded garage a rusty bellhop named Otto wakes up. He still has one suitcase to deliver, to room 512. 136 seconds, 31 shots.

The request (see `Prompt.md`) pointed to a clip on X that shows a walk through an abandoned building in a small browser game. This film takes over the idea of a derelict place with plants moving in. The hotel, the robot, the story, the shots and the music are original.

| File | What it is |
|---|---|
| `Room Service.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live 3D view and a lighting desk |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

Everything comes from code. There is no footage, ready-made 3D model, photo or sound sample in it.

**Flashing light:** sparks and flickering lamps at 0:51 to 0:55, and again at 2:01.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, Chrome or Edge, and the .NET 10 SDK. Run the commands from this folder in Bash. `WORKDIR` is any folder outside this project with about 4 GB free. Set `N=18` in the environment first, as for the film. It is the number of pictures averaged into one frame, and close-ups use more on their own.

```
node src/build.mjs WORKDIR                                   # the five sets
dotnet build src/bake -c Release -o WORKDIR/bake --artifacts-path WORKDIR/obj
for s in garage corridor room lobby; do dotnet WORKDIR/bake/bake.dll WORKDIR/sets/$s 256; done
dotnet WORKDIR/bake/bake.dll WORKDIR/sets/outside 121        # the light
node src/render.mjs film WORKDIR                             # every frame
node src/render.mjs events WORKDIR                           # when things happen, for the sound
python src/sound.py WORKDIR                                  # sound.wav
node src/render.mjs final WORKDIR                            # joins picture and sound
```

On a laptop with an Intel Iris Xe, the light took about 10 minutes and the rendering about 61 minutes. The renderer saves its work every 24 frames, so you can stop it and run the same command again. Do not run two renders at once on such a chip.

Useful for changes:

- `node src/render.mjs shots WORKDIR b2:4.4,c5:1.6 18` draws single frames (shot : second, then pictures per frame). Set `S=.5` in the environment for half size.
- `node src/render.mjs sheet WORKDIR 1.5 "" 2` draws the whole film as small pictures, one every 1.5 seconds. Use it with `S=.25`.
- After changing a shot, delete its `ID-*.mkv` files in `WORKDIR/parts` and run `film` again. Only the missing pieces are rendered.
- After changing a set, run `build.mjs` and the baker again for that set (`node src/build.mjs WORKDIR room`). Light and set must have the same points, and the renderer refuses them otherwise.

| Look here | For |
|---|---|
| `src/11-film.js` | Every shot: paths, cameras, light, effects, timing |
| `src/05-sets.js`, `src/04-props.js` | Garage, lobby, corridor, room 512 and the outside; furniture, plants, lamps, rubble |
| `src/09-otto.js` | Otto and how he moves; suitcase, birds, kite, lift, record player |
| `src/bake/Program.cs` | The light baker: rays, bounces, what is stored |
| `src/07-shade.js` | Materials, water, dusty air, sky and sea |
| `src/08-render.js` | How one frame is averaged from many pictures |
| `src/06-signs.js` | All lettering in the hotel |
| `src/sound.py` | "Last Dance" and all sounds |

## Make the page again

```
node src/render.mjs figures WORKDIR
node src/page.mjs WORKDIR
```

It needs the finished MP4, the sound and `WORKDIR/numbers.json`, a small file with the figures for the table: `{"pictures": 67056, "n": 18, "mtri": 2.2, "mvert": 4.3, "rays": 509, "bake": 10, "minutes": 61, "lufs": -15.6}`. The text is in `src/page.html`.

## The film

| Time | Shots | What happens |
|---|---|---|
| 0:00 | a1 to a3 | A drop, the bell, and a lamp in the garage: room 512 |
| 0:08 | a4 to a7 | Otto wakes up in the water. The title |
| 0:28 | b1 to b4 | Up the stairs, through the lobby. He starts a record |
| 0:47 | b5 to b8 | The lift is dead, so he plugs himself in. The lights come on |
| 1:03 | c1 to c3 | Fifth floor, and he is late |
| 1:14 | c4 to c7 | The floor gives way. He jumps, lands and knocks |
| 1:27 | d1 to d3 | Room 512. Nobody is there |
| 1:43 | d4 to d6 | The suitcase opens by itself |
| 1:55 | e1 | The whole hotel lights up as the sun goes down |
| 2:06 | f1, z1 | Somebody rings |

The music is a foxtrot at 120 beats a minute. A beat is exactly 12 frames.

## Good to know

- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- The light is computed before filming and belongs to the building. When the floor falls in, the walls around it keep the light they had before.
- Otto and the falling boards follow curves. There is no physics engine.
- The instruments, the basic maths and the way the browser is driven come from `20261231 Ghibli-style (Opus 5.6 High)`. The baker, the renderer, the sets, the characters, the film and the score are new.
