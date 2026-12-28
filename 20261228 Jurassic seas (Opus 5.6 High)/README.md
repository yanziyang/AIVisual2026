# Jurassic Seas

An 83-second film about four animals of the Jurassic sea that once covered England: a hunt that starts in sunlight, goes down into a canyon and ends in the air.

| File | What it is |
|---|---|
| `Jurassic Seas.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live tank of the animals |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, 3D model or sound sample in it. All of it is computed by the code in this folder.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 3 GB free.

```
node src/sculpt.mjs WORKDIR             # animals, rocks and canyon, about a minute
node src/render.mjs film WORKDIR 32     # every frame, 32 pictures averaged; run it again to resume
node src/render.mjs events WORKDIR      # cuts and moments the sound needs
python src/sound.py WORKDIR             # sound.wav, about a minute
node src/render.mjs final WORKDIR 95    # joins picture and sound, about 95 MB
```

The rendering took 26 minutes on an Intel Iris Xe. It uses Vulkan in Chrome; if that is missing, set `ANGLE=d3d11` and expect a longer start.

Useful for changes:

- `node src/render.mjs shots WORKDIR b1:2.5,e2:3 8` draws single frames (shot : second).
- `node src/render.mjs clip WORKDIR e2:1:2` draws a piece of a shot.
- After changing a shot, delete its `shot-ID.mkv` in `WORKDIR` and run `film` again.

The shots are in `src/08-film.js`, the animals in `src/sculpt.mjs`, their skin in `src/06-shade.js`, the light in water in `src/04-water.js`.

## Make the page again

```
node src/page.mjs WORKDIR
```

It needs the finished MP4 and the sound. The text is in `src/page.html`. Pictures and light models are kept in `WORKDIR`; delete `pg-*.jpg` or `lite` there to make them again.

## The film

| Time | Shot |
|---|---|
| 0:00 | A pod of *Ophthalmosaurus* bursts past the camera |
| 0:05 | The one we follow |
| 0:09 | The bait ball, from outside and from inside |
| 0:15 | The reef, *Cryptoclidus* and its neck |
| 0:24 | *Leedsichthys* covers the sun, then swallows the camera |
| 0:34 | Down into the canyon |
| 0:39 | The eye, and what it sees |
| 0:43 | *Liopleurodon*. The picture opens to full height |
| 0:46 | The chase, six shots |
| 1:01 | The leap, at a third of real speed |
| 1:08 | Back under |
| 1:11 | Home, and the title |
| 1:19 | One more thing |

Every cut falls on a beat of 96 a minute, which is 15 frames.

## Good to know

- The request pointed to the Natural History Museum's article [Meet the monsters of the Jurassic seas](https://www.nhm.ac.uk/discover/meet-the-monsters-of-the-jurassic-seas.html). The site refused automated reading, so its text and pictures were not used. The facts come from other sources, linked in the page.
- Taken from science: the four animals and their time, the sizes of *Liopleurodon* and *Leedsichthys*, the big eyes, dark back and pale belly, and the four-flipper stroke.
- Made up: most colours, the reef and the canyon, the roars, the speed of the chase and the leap. Nobody knows whether *Liopleurodon* ever left the water.
- The *Ophthalmosaurus* in the film are 2.8 metres long, smaller than adults.
- Swimming is made of waves that run along the body. It is not a physics simulation.
- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- The maths helpers, the WebGL layer and the film joiner started from the code of `20261228 wingsuit run (Opus 5.6 High)`.
