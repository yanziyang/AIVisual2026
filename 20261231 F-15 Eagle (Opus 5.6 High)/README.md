# Angels Thirty

Two F-15 Eagles climb out of a storm, fight above the clouds and go home at sunset. 96 seconds, 25 shots.

The idea follows an animated F-15 film posted on X (the link is in `Prompt.md`). This film keeps its moods: the masked pilot with a gold visor, the storm sea, the climb into hard blue light, the fight, the dive back through the clouds and the splash. The shots, the paths, the radio calls, the markings, the enemy aircraft and the music are new.

| File | What it is |
|---|---|
| `Angels Thirty.mp4` | The film: 1920×1080, 24 frames a second, stereo sound |
| `How it was made.html` | How it works: one file, works offline, with a live 3D view you can steer |
| `src/` | All source code: everything needed to make the film and the page again |
| `Prompt.md` | The request this came from |

There is no footage, photo, ready-made 3D model or sound sample in it. The one exception to "all from code" is the radio: the two voices that come with Windows speak the calls.

## Make the film again

You need Node 22 or newer, Python with numpy, ffmpeg, and Chrome or Edge. Run the commands from this folder. `WORKDIR` is any folder outside this project with about 4 GB free. The render uses 14 pictures per frame unless you set `N`; the film was made with 20.

```
node src/render.mjs film WORKDIR      # every frame (set N=20 in the environment first)
node src/render.mjs events WORKDIR    # when things happen, for the sound
python src/sound.py WORKDIR           # sound.wav
node src/render.mjs final WORKDIR     # joins picture and sound
```

The rendering took about 50 minutes on an Intel Iris Xe, the graphics built into a laptop processor. It saves its work every 24 frames, so you can stop it and run the same command again. Do not run two renders at once on such a chip.

Useful for changes:

- `node src/render.mjs shots WORKDIR a5:1.8,b10:.9 16` draws single frames (shot : second, then pictures per frame). Set `S=.5` in the environment for half size.
- After changing a shot, delete its `ID-*.mkv` files in `WORKDIR/parts` and run `film` again. Only the missing pieces are rendered.
- The radio calls need Windows. Elsewhere the film is made without them.

| Look here | For |
|---|---|
| `src/13-film.js` | Every shot: paths, cameras, effects, timing, subtitles, head-up display |
| `src/12-render.js`, `src/11-lens.js` | How one frame is averaged from many pictures, and the final look |
| `src/10-shade.js` | Materials, sea, clouds, smoke, flame, vapour, fire |
| `src/04-eagle.js`, `src/05-pit.js`, `src/06-bandit.js` | The F-15, the cockpit with the pilot, the enemy and the missile |
| `src/07-paint.js` | Paint, panel lines, markings, instruments |
| `src/sound.py`, `src/voices.ps1` | Music, sounds and the radio calls |

## Make the page again

```
node src/render.mjs figures WORKDIR
node src/page.mjs WORKDIR
```

It needs the finished MP4, the sound and `WORKDIR/numbers.json`, a small file with the figures for the table, for example `{"eagle": 152240, "pit": 343164, "minutes": 50, "lufs": -15.4, "samples": 20}`. The text is in `src/page.html`.

## The film

| Time | Shots | What happens |
|---|---|---|
| 0:00 | a1 to a4 | Under the storm: the pilot, two ships over the sea, the view through the glass, a flyover |
| 0:13 | a5 to a7 | Burners, straight up, into the cloud |
| 0:20 | b1 | Out into the sun, and the title |
| 0:28 | b2, b3 | Two ships, then the warning |
| 0:36 | b4 to b6 | Flares, the chase through the clouds, the camera on the fin |
| 0:48 | b7 to b9 | Lock, launch, riding the missile |
| 0:58 | b10, b11 | The first kill, and through the fire |
| 1:06 | c1 to c3 | The dive, the pull-out over the water, the gun |
| 1:16 | c4, c5 | The splash, and through the water |
| 1:23 | d1, d2 | Home at sunset |

Every cut falls on the beat of the music, which runs at 120 beats a minute: one beat is 12 frames.

## Good to know

- The F-15 is built from general knowledge of how it looks, not from plans. Small parts are simplified or invented. So are the squadron marks, the names and the enemy aircraft.
- The film was checked as stills and contact sheets, and the sound by measurement. Nobody watched it in real time or listened to it while making it.
- The renderer, the clouds, the enemy aircraft and the instruments in the sound code started from `20261228 Lockheed Martin F-22 Raptor (Opus 5.6 High)`. The F-15, the cockpit, the pilot, the storm, the water, the film and the score are new.
- Not made or endorsed by Boeing, McDonnell Douglas or the US Air Force.
