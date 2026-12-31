# Soft Capture

A Dragon capsule flies out of the night, through a sunrise, along the space station and into its port. 85 seconds, 13 shots.

The idea follows a clip posted on X (the link is in `Prompt.md`) that shows the same docking in Three.js and in Blender, side by side. This film keeps the approach, the open nose, the port, the contact and the pull-back, and adds the night, the sunrise, the flight along the truss, the ship's camera, the hooks and the music.

| File | What it is |
|---|---|
| `Soft Capture.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live 3D view you can steer |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, ready-made 3D model or sound sample in it. The one exception to "all from code" is the radio: the two voices that come with Windows speak the calls.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 4 GB free.

```
node src/render.mjs film WORKDIR      # every frame
python src/sound.py WORKDIR           # sound.wav, needs the shot list written by the line above
node src/render.mjs final WORKDIR     # joins picture and sound
```

The rendering took about 47 minutes on an Intel Iris Xe, the graphics built into a laptop processor. It saves its work every 24 frames, so you can stop it and run the same command again. Do not run two renders at once on such a chip.

Useful for changes:

- `node src/render.mjs shots WORKDIR side:3,contact:2.1 24` draws single frames (shot : second, then pictures per frame). Set `S=.5` in the environment for half size.
- After changing a shot, delete its `ID-*.mkv` files in `WORKDIR/parts` and run `film` again. Only the missing pieces are rendered.
- `MIX=1 python src/sound.py WORKDIR` only mixes again, from the parts saved by the last full run. It takes seconds instead of minutes.
- The radio calls need Windows. Elsewhere the film is made without them.

| Look here | For |
|---|---|
| `src/09-film.js` | Every shot: paths, cameras, light, timing |
| `src/08-render.js` | How one frame is averaged from up to 56 pictures, and the final look |
| `src/07-shade.js` | Materials, light, engine gas, ice, aurora |
| `src/06-earth.js` | Clouds, land, cities, air |
| `src/05-station.js`, `src/04-dragon.js` | The two models |
| `src/sound.py`, `src/voices.ps1` | Music, sounds and the radio calls |

## Make the page again

```
node src/render.mjs figures WORKDIR
node src/page.mjs WORKDIR
```

It needs the finished MP4 and the sound. The text is in `src/page.html`.

## The film

| Time | Shot |
|---|---|
| 0:00 | Night, with northern lights and cities |
| 0:08 | Sunrise |
| 0:16 | The nose cone opens |
| 0:24 | The station, from behind a wing |
| 0:32 | Along the truss, down to the port |
| 0:40 | What the ship's camera sees |
| 0:45 | Engines |
| 0:48 | The last metres |
| 0:53 | Petals |
| 0:59 | Contact, at 1:00.7 |
| 1:04 | Hooks |
| 1:09 | Docked |
| 1:12 | Pulling back, sunset and the title |

Every cut falls on the beat of the music, which runs at 90 beats a minute.

## Good to know

- The ships are built from general knowledge of how they look, not from plans. Small parts are simplified or invented, and so are the continents.
- Time is squeezed: a real approach takes hours.
- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- The render driver, the small maths library and some instruments in the sound code started from `20261230 Fish pond (Opus 5.6 High)` and `20261228 Lockheed Martin F-22 Raptor (Opus 5.6 High)`.
- Not made or endorsed by SpaceX or NASA.
