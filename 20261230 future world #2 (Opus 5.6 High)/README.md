# Slipstream

A small courier drone wakes up in a dark station, carries one glowing power cell through the gap between two trains, down to the water and up a tower, and gives the city a jump start. 56 seconds, one shot, no cuts. The idea follows a clip posted on X (the link is in `Prompt.md`). The drone, the city, the story, the camera and the sound are new.

| File | What it is |
|---|---|
| `Slipstream.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live version of the film's renderer |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, ready-made 3D model or sound sample in it. All of it is computed by the code in this folder.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 4 GB free.

```
node src/models.mjs WORKDIR             # the drone
node src/render.mjs film WORKDIR        # every frame; set SAMPLES=40 for the quality of the finished film
python src/sound.py WORKDIR             # sound.wav
node src/render.mjs final WORKDIR       # joins picture and sound
```

The rendering took about 50 minutes on an Intel Iris Xe, the graphics built into a laptop processor. It saves its work every 24 frames and starts itself again if the graphics driver drops it. Do not run two renders at once on such a chip.

Useful for changes:

- `node src/render.mjs draft WORKDIR` renders the whole film small in a little over a minute.
- `node src/render.mjs shots WORKDIR 13.7,24.6 32 1` draws single frames (seconds, then pictures per frame, then size).
- After a change, delete the matching `f-*.mkv` files in `WORKDIR/parts` (the number is the first frame) and run `film` again. Only the missing pieces are rendered.

| Look here | For |
|---|---|
| `src/04-film.js` | The whole film: flight path, camera, faces, trains, light, sparks, timing |
| `src/03-world.js` | Station, viaduct, city, tower, and the search tree for rays |
| `src/drone.mjs` | The formulas for the drone |
| `src/05-render.js` | How one frame is averaged from many pictures |
| `src/glsl/` | The programs for the graphics chip: rays, materials, haze, noise filter, film look |
| `src/sound.py` | Music and sound |

## Make the page again

```
node src/render.mjs figures WORKDIR
node src/page.mjs WORKDIR
```

It needs the finished MP4 and the sound. The text is in `src/page.html`.

## The film

| Time | Moment |
|---|---|
| 0:00 | A dark station |
| 0:02 | The drone wakes up; a train rushes past |
| 0:08 | Launch |
| 0:12 | Out into the low sun |
| 0:17 | Between two trains |
| 0:20 | A quarter roll, onto its edge |
| 0:22 | Slow motion |
| 0:28 | Out of the gap |
| 0:30 | The dive |
| 0:33 | Skimming the water |
| 0:37 | Up the tower |
| 0:44 | The drone plugs its cell in, and nothing happens |
| 0:46 | The city lights up |
| 0:50 | Title and fireworks |

## Worth knowing

- There are bright flashes at 0:22, 0:25 and 0:46, and fast tunnels of light in between. That matters for people who are sensitive to flashing light.
- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- `src/01-math.js`, `src/sdf.mjs` and `src/glsl/common.glsl` started as copies from "Above the Rain" (future world #1), and `src/render.mjs` and `src/sound.py` grew out of its versions.
