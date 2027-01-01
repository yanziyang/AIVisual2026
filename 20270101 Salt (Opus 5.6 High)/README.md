# Salt

In 1852 a storm throws a sailor's chest overboard. It sinks, and lies on the seabed for 170 years. Then a diver finds it and opens the lid. 97.5 seconds in 15 shots, drawn by code. The requests are in `Prompt.md`.

| File | What it is |
|---|---|
| `Salt.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with the chest live. You can turn it, age it, wipe it and open it |
| `For OpenAI/` | The ten pictures made in ChatGPT, and what was sent to get them. Code cannot make these again |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The requests this came from |

The wood, iron and brass of the chest come from those ten pictures. [photoskin](https://github.com/EddizEge/photoskin) turned them into numbers (`src/surface/surface.json`), and the film uses only the numbers. Everything else is computed: sea, ship, fish, jellyfish, diver, music and sound.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 5 GB free.

```
node src/render.mjs film WORKDIR       # every frame
python src/sound.py WORKDIR            # sound.wav, about 3 minutes
node src/render.mjs final WORKDIR      # joins picture and sound into Salt.mp4
```

The frames took about half an hour on an Intel Iris Xe, the graphics built into a laptop processor. The work is saved every 20 frames, so the command can be stopped and run again.

Useful for changes:

- `node src/render.mjs sheet WORKDIR 2` draws the whole film as one contact sheet, a picture every 2 seconds.
- `node src/render.mjs shots WORKDIR a2:0.6,d2:5 12` draws single frames (shot : seconds, then pictures per frame).
- After a change, delete the matching `f-*.mkv` files in `WORKDIR/parts` (the number is the first frame) and run `film` again. Only the missing pieces are rendered.

| Look here | For |
|---|---|
| `src/film.js` | The whole film: every shot, camera, light and timing |
| `src/chest.js` | The model of the chest |
| `src/stage.js` | How a frame is averaged from several pictures; water, shafts of light, the lamp's beam, colour |
| `src/sea.js` | Waves, foam and sky |
| `src/ship.js` | The ship, large and in the bottle |
| `src/life.js` | Fish, jellyfish, weed, barnacles, bubbles, silt and rain |
| `src/people.js` | The glove, the diver and the bottle |
| `src/sound.py` | Music and sound |
| `src/surface.js`, `src/three-capture.js`, `src/photoskin/` | From photoskin (MIT licence) |
| `src/three/` | three.js r174 (MIT licence) |

## Make the page again

```
node src/render.mjs eval WORKDIR "await portrait('num-new',32,20,0); await portrait('num-old',32,20,1)"
node src/page.mjs WORKDIR
```

It needs the finished MP4 and the sound. The text is in `src/page.html`.

## Make the surface of the chest again

Only needed if the chest or its pictures change. It also needs Python with Pillow. Serve `src/` with any local web server and measure the chest:

```
node src/photoskin/helpers/shoot.mjs http://localhost:PORT/capture.html --out src/shots
```

- `python src/pictures.py ask …` writes a picture and a prompt for ChatGPT, and `take …` checks the answer and keeps it. Examples are at the top of that file.
- `src/photoskin/scripts/as_code.py` then turns the kept pictures into `surface.json`, in about 6 minutes.

## The film

| Time | Shot |
|---|---|
| 0:00 | On deck in the storm, the chest breaks loose |
| 0:06 | The ship among the waves; the chest goes overboard |
| 0:11 | Under water, through light, a shoal of fish and jellyfish |
| 0:33 | The seabed, the title |
| 0:40 | 1852 to 2022: rust, verdigris, weed, barnacles |
| 1:00 | A diver's lamp |
| 1:06 | A glove wipes the star on the lock clean |
| 1:13 | The lid opens |
| 1:20 | What the sailor left in it |
| 1:26 | The same ship on a golden sea |

## Worth knowing

- There is flashing light: lightning in the first 17 seconds, and fast light changes from 0:40 to 1:00. That matters for people who are sensitive to it.
- The light is not fully simulated. The page says what is only estimated.
- The film was checked as still frames and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- Many instruments in `src/sound.py` come from the earlier film "One Cherry".
