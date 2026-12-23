# The World Through the Eyes of a Hummingbird

One July day in a Rocky Mountain meadow, seen from behind the bill of a female broad-tailed hummingbird (*Selasphorus platycercus*). She waits on her nest at dawn, drinks from scarlet gilia, finds the ultraviolet target in a yellow flower, is chased off by a rufous male, meets a rain shower forty times slower than life, sees a rainbow with one more band than ours, and goes home to feed two chicks.

**File:** `The World Through the Eyes of a Hummingbird.mp4`, 1920 × 1080, 60 fps, 1 min 32 s, H.264 + AAC stereo, 94.3 MB.
**How it works, with pictures:** open `How it was made.html` in a browser (one file, works offline).

Every picture, sound effect and note of music comes from the code in this folder. No photos, models, recordings or AI-generated footage are used.

## How it was made

- **Four kinds of light.** Every lamp, leaf, petal and patch of sky has four values: red, green, blue and ultraviolet. Only the last step turns four into the three that a screen can show.
- **Her eye.** The picture covers 150° from left to right in a stereographic projection, so near things at the edge stay round instead of stretching. It is sharpest around four directions, as in a bird with two sharp areas in each eye.
- **Each frame is an average.** The WebGL2 renderer draws 8 or more complete images per film frame, each at its own moment and with its own shadow sample. This gives motion blur, smooth edges and soft shadows.
- **The meadow is geometry.** Petals, stamens, grass, needles, feathers and the lichen on the nest are modelled in code. Raindrops are lenses that show the scene upside down.
- **Blinks are the only cuts.**
- **Sound.** Synthesised with numpy from data exported by the film: her wing hum follows her speed, and the rival is heard on the side where it flies. The score is original.

## Render it again

Needs Node.js 22 or later, Chrome or Edge, ffmpeg, and Python 3 with numpy. The film needs a real GPU. Use a work folder outside this repository; it grows to about 2 GB.

```powershell
node render.mjs film C:\Temp\hb 8
```
```powershell
node render.mjs events C:\Temp\hb
```
```powershell
python src\sound.py C:\Temp\hb
```
```powershell
node render.mjs final C:\Temp\hb 95
```

- The first command took 1 h 28 min on this laptop (Intel Iris Xe). It can be stopped and started again: finished scenes are skipped. Delete `shot-ID.mkv` in the work folder to redo one scene.
- `node render.mjs shots C:\Temp\hb 2:6.5,6:7 8` renders single test frames (scene 2 at 6.5 s, scene 6 at 7 s). `clip C:\Temp\hb 4:8.5:9.5` renders part of a scene.
- Set `BROWSER` or `FFMPEG` if they are not found.

| File | Contents |
|---|---|
| `render.mjs` | Starts the browser, receives frames, encodes |
| `src/01-math.js`, `02-gl.js` | Maths, WebGL2 layer, mesh builder |
| `src/03-shaders.js` | Eye projection, four-band light, sky, rainbow, drops, four-to-three colour step |
| `src/04-plants.js`, `05-creatures.js` | Four-band surface table and plants; bill, rival, bee, nest, chicks |
| `src/06-world.js`, `07-render.js` | Land, mountains and planting; the averaging renderer and captions |
| `src/08-film.js`, `09-main.js` | Light, flight paths and actors of the seven scenes; entry point and checks |
| `src/sound.py` | Effects, score and mix |

## How invisible colours became visible

People have three kinds of colour receptor. Hummingbirds have four, and the fourth reaches into the ultraviolet. A screen has no ultraviolet, so something has to stand in for it:

- **People's view** (start of scenes 1, 3 and 6): the ultraviolet value is thrown away.
- **Her view** (everything else): ultraviolet is added as violet-magenta light, more strongly where it outshines the other three. Visible blue moves a little towards cyan to make room. Things with little ultraviolet lose a little blue.
- Ultraviolet is scaled so that a neutral surface in daylight stays neutral.

This is a translation, like the colours of an infrared photo. It shows **where** ultraviolet is, and which things look alike to us but not to her. It does not show what she experiences; nobody knows that.

## What is science

Links lead to the source of each point.

- **Colours we cannot see.** Wild broad-tailed hummingbirds in Colorado learned to tell apart lights that differ only in ultraviolet, such as green and ultraviolet-plus-green, which look identical to people ([University of Maryland on Stoddard et al. 2020, PNAS](https://cmns.umd.edu/news-events/news/hummingbirds-see-colors-humans-can-only-imagine)).
- **Scarlet gilia reflects no ultraviolet** ([review](https://pmc.ncbi.nlm.nih.gov/articles/PMC521733)). Red hummingbird flowers in general reflect less of it ([study](https://pmc.ncbi.nlm.nih.gov/articles/PMC7539362)). So the red flowers are deliberately not glowing violet.
- **Leaves are nearly black in ultraviolet**, but their waxy shine is not ([Tedore and Nilsson 2019](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6342963/)).
- **A very wide view.** Anna's and rufous hummingbirds see almost the whole sky at once, with a blind strip of about 23° behind the head, about 30° seen by both eyes, and their own bill tip in view ([Tyrrell et al. 2018](https://www.frontiersin.org/articles/10.3389/fnins.2018.00016/full)). That is why the rival arrives from the side and the bill is always there.
- **Not especially sharp or fast.** Measured sharpness is 5 to 6 cycles per degree, about a tenth of a person's, and flicker fuses at 70 to 80 Hz ([Goller et al.](https://journals.uchicago.edu/doi/abs/10.1086/705124)). The film's 60 frames a second and about 11 pixels per degree are near those limits. The common idea that hummingbirds see the world in slow motion is not supported by these numbers.
- **A steady gaze.** Hovering birds hold their place by keeping the background still in view ([Goller and Altshuler 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4280641)). In the film she drifts by about 2 mm while the direction of view hardly moves, and turns are quick with rests between.
- **Rain.** Hummingbirds keep hovering in heavy rain and shake themselves dry in flight ([rain](https://pmc.ncbi.nlm.nih.gov/articles/PMC3427583), [shaking](https://pmc.ncbi.nlm.nih.gov/articles/PMC3306655)).
- **The rainbow** uses the real angles at which water drops return each colour. Ultraviolet at 360 nm comes out near 40°, inside the violet edge near 41°, so her rainbow is wider than ours on the inside.

## What is artistic choice or assumption

- The look of ultraviolet as violet light, and the wave that sweeps the change across the picture.
- The screen shows 150° × 93°. Her real view goes almost all the way round.
- Ultraviolet values for larkspur, flax, daisies, lichen, plumage and most other surfaces are plausible guesses, not measurements. Ultraviolet targets are common in yellow sunflowers; this exact species was not checked.
- Scene 5 is slowed for the viewer. She does not see rain this way.
- Her wingbeat (50 per second) and the sounds of wings, calls and chicks are estimates, not recordings. Fourteen licks a second follows popular reports.
- Real blinks are not dark curtains with a soft edge. Here they replace cuts.
- One bird meeting a target flower, a rival, a shower, a double rainbow and her chicks in one day is a story, not a record. The plants are packed closer than in most meadows.

## Checks

- **File:** 1920 × 1080, 60 fps, 5,496 frames, 91.6 s, H.264 High and AAC stereo at 48 kHz, 94.3 MB (GitHub's limit is 100 MB).
- **Whole file:** decodes from start to end without errors. Nothing freezes outside the title and end cards. All sudden brightness changes are blinks: 14 in 92 seconds, never closer together than 1.5 seconds, apart from the opening and closing darkness.
- **Pictures:** looked at 36 frames of the finished video, taken from all seven scenes.
- **Sound level:** −15.9 LUFS, highest true peak −2.2 dB. The sound in the video matches the original mix.
- **Flight:** the camera never touches the ground or a tree trunk. The nearest trunk is 0.49 m away.
- **Not checked:** nobody has listened to the sound or watched the film in real time. The balance between music and effects was set by numbers alone. Playback was not tested on other devices, and no bird expert has looked at it.
