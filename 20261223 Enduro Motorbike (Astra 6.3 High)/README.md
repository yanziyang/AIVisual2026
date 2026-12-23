# RIFT 27  /  Enduro

**[Watch the film](Enduro.mp4)** · [Open the interactive scene](Enduro.html) · [Edit in Blender](model/Enduro.blend) · [Implementation guide](Implementation.html)

Twenty seconds on a wet forest stage. The MP4 is a 1920 × 1080 H.264 render at 30 fps with stereo sound. Open the HTML directly in Chrome or Edge for a continuous loop with camera, speed, weather and mesh controls. The HTML works offline and starts muted.

![The six shots](checks/Film.jpg)

| Time | Blender frame | View |
| --- | ---: | --- |
| 0–4.5 s | 1 | Tracking from the exhaust side toward the front |
| 4.5–8 s | 136 | Reflections in the curved amber goggles as the rider looks through the turn |
| 8–12 s | 241 | Onboard view over the gloves and crossbar |
| 12–14 s | 361 | Front axle, tread and suspension |
| 14–17.5 s | 421 | Chase camera following the spray |
| 17.5–20 s | 526 | Low pass on the chain side |

### Viewer controls

Move the pointer to show the controls. Space pauses playback. S toggles audio. C cycles through the film and five alternate cameras. T selects normal, half or quarter speed. W shows a draggable wireframe comparison. R changes rain intensity. F enters full screen. Press 0 to restart. Use the arrow keys to jump two seconds, or to step by one frame when paused.

### Editing

The Blender 4.5 LTS project opens at frame 105. Its collections separate the machine, rider, stage and camera. The movement is baked to keyed object transforms. Select **Head turn** to edit the helmet rotation. The rig has separate steering, wheel, fork, body and limb transforms. The rider's head, torso and upper arms are hidden for the onboard shot so the camera can see the controls. All decal textures, the tree atlas and the stereo sound are packed into the file. Use rendered view or F12 for reflections. Solid view shows mesh shapes and the rectangular foliage planes.

The film was rendered with the Three.js scene. The Blender version uses Cycles lighting, procedural materials, a mist compositor pass and shape keys for the spray. It shares the ride and camera cuts, with a slightly wider exterior framing. The two renders differ in lighting, motion blur, rain, particles and surface detail. The Blender file is set to render PNG frames in `model/renders/`.

The real-time version samples front and rear suspension at 480 Hz along a scripted route of about 390 m. A cube camera at the goggles captures the surroundings. The lens reflects that view using its surface normals and the rider's current head orientation. A second camera supplies the puddle reflections. Engine pitch, gear cuts, wind and tyre noise follow the animation. The ride follows a fixed line.

The scene adapts the forest, renderer utilities, controls and audio synthesis from the workspace's Col des Pins rally project. The new motorcycle, rider and shots were built for this scene. The creative reference was [OpenAI’s Voyager demonstration](https://openai.com/index/voyager/#animation-and-game-development). No footage or recorded sound from it is included.

### Rebuild from this folder

1. Run `node src/build.cjs` to bundle the source into the HTML. Three.js and its license are in `src`.
2. To regenerate the movie, run `node checks/make.cjs` and then `./checks/encode.ps1`. These use Playwright, Chrome and FFmpeg. Set `PLAYWRIGHT_DIR` to the Playwright package directory if the local runtime path differs. Intermediate JPEGs and PCM audio are written under `checks/work`.
3. To rebuild the Blender file after step 2, run `node checks/make.cjs scene`, then `blender -b --factory-startup --python src/blender.py`. This replaces the project file, so save edits under another name first.
4. The checks are `node checks/playback.cjs` for offline browser playback and `blender -b model/Enduro.blend --python checks/verify.py` for the packed assets, animation and two short Cycles test renders.


### Standalone implementation guide

Open **Implementation.html** directly in Chrome or Edge. The film preview, motion data, mesh comparison, goggle study, audio examples and source browser travel with the single file. No local server is needed.

Run `node checks/guide-assets.cjs` after rendering the film and the Blender checks, then `node src/guide.cjs` to bundle the page. The assets are generated under `checks/work/guide`. Run `node checks/guide-test.cjs` to check the result offline.
