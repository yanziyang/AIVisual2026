# Where the River Falls

A scarlet macaw follows a forest stream to a forty metre waterfall, dives over the edge with the water, opens the pool with one wing, flies through the falls and comes out again with ten others. 62.5 seconds in ten shots, all computed. The request is in `Prompt.md`.

| File | What it is |
|---|---|
| `Where the River Falls.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works, including why it is not path traced: one file, works offline, with a live version of the film's forest |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, ready-made 3D model or sound sample in it. All of it is computed by the code in this folder.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 5 GB free.

```
node src/render.mjs film WORKDIR        # every frame, 16 pictures each (SAMPLES=8 is faster and rougher)
python src/sound.py WORKDIR             # sound.wav
node src/render.mjs final WORKDIR       # joins picture and sound
```

The rendering took about 40 minutes on an Intel Iris Xe, the graphics built into a laptop processor. It saves its work every 24 frames and starts itself again if the graphics driver drops it.

Useful for changes:

- `node src/render.mjs sheet WORKDIR 2.5` draws the whole film as one contact sheet, a picture every 2.5 seconds.
- `node src/render.mjs shots WORKDIR a3:2.7,b1:2.6 16` draws single frames (shot : seconds, then pictures per frame).
- After a change, delete the matching `f-*.mkv` files in `WORKDIR/parts` (the number is the first frame) and run `film` again. Only the missing pieces are rendered.

| Look here | For |
|---|---|
| `src/08-film.js` | The whole film: every shot, camera, flight path, light and timing |
| `src/glsl/gorge.glsl` | The shape of the cliff, the cave, the river bed and the pool |
| `src/glsl/falls.glsl` | The falling water |
| `src/glsl/water_fs.glsl` | Pool, stream and river |
| `src/03-leaves.js`, `src/04-plants.js`, `src/05-world.js` | Painted leaves, plants built from them, and where they grow |
| `src/06-bird.js` | The macaw and the butterflies |
| `src/07-render.js` | How one frame is averaged from many pictures |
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
| 0:00 | A drop gathers on a leaf |
| 0:05 | Up the stream; the macaw takes the lead |
| 0:12 | The falls |
| 0:20 | Beside the bird, in slow motion |
| 0:25 | Along the river, over the edge and down |
| 0:32 | One wing tip opens the water |
| 0:37 | Straight at the falls |
| 0:40 | Behind the falls, with butterflies |
| 0:47 | Eleven macaws burst out |
| 0:52 | Up and away, a rainbow, the title |

## Worth knowing

- The request pointed to a waterfall clip posted on X. That page could not be opened from here, so the film was made from the words "rainforest waterfall" alone.
- The film is not path traced. The page explains why, and what was done instead.
- The water is a moving density, not a fluid simulation.
- The picture brightens to near white for a moment at 0:40, when the camera passes through the falls, and sunlight sparkles quickly on the river from 0:25. That matters for people who are sensitive to flashing light.
- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- `src/01-math.js`, `src/02-gl.js` and `src/render.mjs` grew out of "Slipstream" (future world #2), and so did most instruments and the final mix in `src/sound.py`.
