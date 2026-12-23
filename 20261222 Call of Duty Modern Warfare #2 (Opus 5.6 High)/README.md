# Dead Tonnage

An original military action short, rendered offline by a custom WebGL2 renderer. Every picture, sound effect and note of music comes from the code in this folder; the spoken lines use a free speech model.

**Film:** [`Dead Tonnage.mp4`](Dead%20Tonnage.mp4) · 2 min 58 s · 1920 × 1080 (2.39:1 picture with black bars) · 24 fps · H.264 + AAC stereo · 94 MB

> **Warning: flashing lights.** The gunfight and the lightning contain rapid full-screen flashes.

## The film

Eleven years ago the freighter *Orsola Bell* was lost with all hands. Tonight her radio called. A four-person team finds the ship on a shipbreaking beach, half cut up under floodlights, with someone still inside at the Morse key.

| Part | Shots | What happens |
| --- | --- | --- |
| 1. The yard | 01 to 06 | The signal, the wreck in the rain, the approach, a guard's torch |
| 2. Inside | 07 to 11 | The open hold, the passage, the radio room, Mr. Lind |
| 3. The way out | 12 to 23 | Alarm, gunfight, explosion, gunship, truck, and the bow brought down |
| 4. Dawn | 24 to 27 | The boat, and what he was sending |

The brief asked for the genre and pacing of modern military shooters. The story, characters, places, equipment, dialogue and music are invented. Nothing from any game is used or named in the film.

## Where it falls short of Hollywood quality

- **File size.** Fitting under 100 MB costs some fine detail and grain in rain and fog.
- **People.** They are modelled in code, with no motion capture, facial animation or simulated cloth. They are staged as silhouettes, at a distance or in backlight. In shots 05, 18 and 25 the simple shapes and stiff walk are visible.
- **Detail.** Steel, mud and rust use procedural textures. A studio would use scanned assets and far more geometry. The scrap lying around the yard is plainly simple.
- **Light.** Direct light, shadows, fog and one mirror plane for wet ground are computed. Light bouncing between surfaces is not, only a rough skylight.
- **Physics.** The falling bow, the chains, smoke and fire are animated by formula, not simulated. The bow does not bend or break up.
- **Voices.** Synthetic, with flat acting. Shouted lines are spoken lines made louder. Some words are hard to make out under the effects, so every line has a burned-in subtitle.
- **Sound.** Fully synthesised, and balanced by measurement only: nobody has listened to it. Please check the balance by ear.

## How it was made

- **Picture.** Each frame is the average of 24 complete renders (44 in the fast shots 14, 15 and 21). Every render has its own moment within the shutter time, lens position and skylight direction. The average gives real motion blur, depth of field and soft shading.
- **Light and air.** Up to six shadow-casting lamps per shot, light shafts through uneven fog, muzzle flashes and explosions that light the scene, rain lit by the lamps, bloom, lens streaks and film grain.
- **Models.** Ships, yard, vehicles, weapons and people are built in code at start-up. People are blended volumes turned into a mesh on a 16-bone skeleton.
- **Sound.** `sound.py` synthesises weather, weapons, metal, engines and score with numpy; `mix.py` balances them. Gunshots follow the same firing times as the picture. The driving bass rhythm in the score is the ship's name, ORSOLA, in Morse code.
- **Voices.** Generated with [Piper](https://github.com/rhasspy/piper) and the voice model `en_US-libritts_r-medium`, trained on [LibriTTS-R](http://www.openslr.org/141/), licence CC BY 4.0. The finished lines are in `src/voices/`.

## Render it again

You need Node.js 22 or later, Chrome or Edge, ffmpeg, and Python 3 with numpy. The titles use the Windows fonts Bahnschrift and Segoe UI. Use a work folder outside the repository; it needs about 2 GB.

```powershell
node render.mjs film C:\Temp\dt 44 14,15,21
```

```powershell
node render.mjs film C:\Temp\dt 24
```

```powershell
python src\sound.py C:\Temp\dt
```

```powershell
python src\mix.py C:\Temp\dt
```

```powershell
node render.mjs final C:\Temp\dt 95
```

- The picture takes about 50 minutes on the laptop below. Finished shots are kept, so running `film` again continues where it stopped. Delete `shot-ID.mkv` to redo one shot.
- The sound takes about 3 minutes.
- For test stills: `node render.mjs shots C:\Temp\dt 13:2.5,22:4.4 16` (shot : second, then samples).
- `final` takes the target size in megabytes. 95 keeps the file under GitHub's 100 MB limit; about 200 keeps more of the fine grain.
- To change a spoken line, edit `src/voices.py` and run it with Piper installed.

| File | Purpose |
| --- | --- |
| `render.mjs` | Runs Chrome, collects the frames, encodes with ffmpeg |
| `src/01` to `03` | Maths, WebGL layer, shaders |
| `src/04` to `08` | Textures, places, people, vehicles and weapons, effects |
| `src/09-render.js` | Draws one film frame |
| `src/10-film.js` | The 27 shots: action, cameras, light, subtitles |
| `src/sound.py`, `mix.py`, `voices.py` | Soundtrack |
| `Prompt.md` | The original request |

## Checks and choice of technique

### This machine (measured 2026-12-22)

| Item | Result |
| --- | --- |
| CPU | Intel Core i5-1135G7, 4 cores / 8 threads, 2.4 GHz |
| Graphics | Intel Iris Xe, integrated; no separate graphics card |
| Memory | 8 GB, shared with the graphics chip |
| System | Windows 11 Home |
| Already installed | Node.js 24.18, Python 3.14 (with numpy and Pillow), Chrome, Git, .NET |
| Not installed at the start | Blender, ffmpeg, a C++ compiler, CMake, Vulkan SDK (ffmpeg was added later for encoding) |
| GPU throughput | 2 million triangles in about 9.4 ms; a full 1080p pass with a 100-step loop per pixel in about 1.8 ms |

### Techniques compared

The Blender times are estimates for this hardware. Blender was not installed or timed.

| Technique | Picture quality | Speed on this machine | Verdict |
| --- | --- | --- | --- |
| Blender Cycles (path tracing) | Best | Estimated over a minute per frame, so a few dozen frames an hour | Too slow |
| Blender Eevee | Good | Estimated 5 to 15 s per frame, so a few hundred frames an hour | Too slow |
| three.js, rendered frame by frame | Medium | Fast | Its stock materials and lighting would need so much rewriting that it saves little |
| Custom C++ GPU renderer | Depends on the shaders | Same as the next row, because the graphics chip is the same | Needs several GB of build tools and would not look better |
| **Custom WebGL2 GPU renderer, frame by frame** | Depends on the shaders | Expected under 1 s per frame | **Chosen** |

### Why this one

The graphics chip is the bottleneck, not the programming language, so time not spent on a C++ toolchain goes into the picture. Offline rendering has no real-time deadline: each frame can take dozens of times longer than in version 1. That time is spent drawing the same frame many times and averaging the results, which gives true motion blur, depth of field, soft shadows, skylight occlusion and light shafts.

### Measured result

- **Speed:** 0.67 s on average, 0.2 to 1.6 s depending on the shot, per finished frame.
- **Noise:** the first version used a structured dither that showed as fine lines in bright fog. White noise that changes every frame replaced it, so what is left looks like film grain.
