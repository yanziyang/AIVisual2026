# Grain by Grain

A realistic macro film about one colony of black garden ants (*Lasius niger*) in a glass-fronted nest: a queen digs in alone, raises her first daughters, the nest grows through a summer, the ants find sugar, and the last shot pulls back to show the whole ant farm on a table.

**File:** `Grain by Grain.mp4`, 1920 × 1080, 24 fps, 2 min 51 s, H.264 + AAC stereo, 94 MB.
**How it works, with pictures:** open `How it was made.html` in a browser (one file, works offline).

Every picture, sound effect and note of music comes from the code in this folder. No images, models, sounds or AI-generated footage are used.

## How it was made

- **Picture.** A custom WebGL2 renderer draws each film frame as the average of 28 to 60 complete images. Each image has its own lens point, moment and light direction, which gives real depth of field, motion blur and soft shadows.
- **Soil.** The nest is a distance formula filled with separate grains: 15,000 to 48,000 in the close shots, about 300,000 in the whole nest. Light that bounces inside the tunnels is computed in advance for each shot.
- **Ants.** Rigid parts on joints with real hair geometry. Every foothold is a fixed point on a real grain, so standing feet cannot slide.
- **Sound.** Synthesised with numpy. A helper program lists when every foot touches the ground, and the effects follow that list. The score is original.

## Render it again

Needs Node.js 22 or later, Chrome or Edge, ffmpeg, and Python 3 with numpy. The film needs a real GPU. Use a work folder outside this repository; it grows to about 2 GB.

```powershell
node render.mjs film C:\Temp\af 54
```
```powershell
node src\events.mjs C:\Temp\af
```
```powershell
python src\sound.py C:\Temp\af
```
```powershell
python src\mix.py C:\Temp\af
```
```powershell
node render.mjs final C:\Temp\af 95
```

- The first command took 2 h 42 min on this laptop. It can be stopped and started again: finished shots are skipped. Delete `shot-ID.mkv` in the work folder to redo one shot.
- `node render.mjs shots C:\Temp\af 05:4,16:6 56` renders single test frames (shot 05 at 4 s, shot 16 at 6 s).
- Set `BROWSER` or `FFMPEG` if they are not found.

| File | Contents |
|---|---|
| `render.mjs` | Starts the browser, receives frames, encodes |
| `src/01-math.js`, `02-gl.js` | Maths, WebGL2 layer, meshing |
| `src/03-soil.js` | Nest map, distance function, grains |
| `src/04-ant.js`, `05-gait.js` | Ant models, walking |
| `src/06-shaders.js`, `07-render.js` | Materials, light, the averaging renderer |
| `src/08-props.js`, `09-film.js`, `10-main.js` | Brood, plants, box; the 17 shots; entry point and staging check |
| `src/events.mjs`, `sound.py`, `mix.py` | Footstep times, sound and score, balance |

## Biology

The species is real and the main events are accurate:

- A mated queen sheds her wings, digs a small chamber, seals herself in and does not eat until her first workers are grown. She feeds the first brood from her own reserves.
- *Lasius* larvae spin cocoons. The dark spot at one end is waste left by the larva. Newly emerged workers are pale and darken within days.
- Workers carry soil out grain by grain in their jaws. Scouts lay a scent trail by touching the ground with the tip of the rear body.
- Food is shared mouth to mouth. The receiving ant drums with its antennae.
- The queen and well-fed workers have a swollen rear body with pale bands between the plates.
- Sizes: workers about 4 mm, queen about 9 mm.

Simplified or invented:

- The action is about four times slower than in life, except in the time-lapse.
- The days (9, 30, 47, 60, 200, 400) are plausible for a warm summer, not taken from one study. A nest this large after 200 days, with over a hundred workers visible, is fast for this species.
- Winter rest is left out.
- The queen digs her first shaft right against the glass, and both the nest and the light are arranged so that we can see in. Real colonies avoid light.
- Real trail marks cannot be seen. In the film they glint for a moment.
- The sounds are made up. Ant footsteps are far too quiet to hear.

## Checks

A program poses every staged ant every few frames and measures it against the soil (all shots except the time-lapse):

- **Standing feet that move:** none.
- **Legs that would have to stretch:** none.
- **Foot and grain:** standing feet are on or within 0.5 mm of the nearest grain surface; the worst is 0.7 mm, a background ant in shot 11.
- **Head and thorax in the ground:** at most 0.1 mm.
- **Rear body in the ground:** usually nothing. Up to 0.4 mm in shots 6 and 8 and 0.3 mm in shot 11, where the rear body sinks into gaps between grains.
- **Knees in the ground:** up to 0.3 mm, against tunnel walls in shots 3, 7 and 8.
- **Ants overlapping:** twice, both as a shot ends: slightly in shot 7 (0.1 mm), and two workers beside the queen in shot 16 (0.6 mm) during the fade-out. Not measured in shot 17, where ants are kept at least 2.6 mm apart when they are placed.

The finished MP4 was decoded from start to end: 4,116 frames, 171.5 s, no decoder errors, no sudden jumps, black only at the planned fades. Three frames of every shot were looked at. Sound: −17.9 LUFS, true peak −1.0 dB, no gaps.

## Where it falls short of a Hollywood film

- Macro studios would use path tracing with real light scattering inside shells, brood and grains. Here both the scattering and the bounced light are approximations.
- Soil is not simulated as a mass: feet do not push grains and tunnels do not crumble. Only chosen grains fall.
- Ants follow planned paths. Their behaviour is less nervous and less varied than in real footage, and mouthparts other than the jaws are not modelled.
- The drop keeps its outline when the ant drinks.
- Reflections of the window on the shells have slightly ragged edges in the closest shots.
- In the time-lapse a faint dark patch is visible behind the day counter.
- The soundtrack was balanced by measurement, **not by ear**, so please listen before you show it to others.

Not done or not tested: 4K, HDR, surround sound, subtitles as a separate track, and playback on devices other than this computer.
