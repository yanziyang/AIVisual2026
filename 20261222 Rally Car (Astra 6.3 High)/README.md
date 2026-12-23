# Col des Pins · SS 04

Double-click **Rally.html** in Chrome or Edge with hardware acceleration enabled. It is a self-contained, automatically driven Three.js scene. The full run takes about 34 seconds and repeats. You can move the HTML to another folder or use it offline.

Move the pointer to show the controls. The scene starts muted. For a close look at the visor, press **C**, seek to about 7 seconds, and press **T** for half speed. Watch the roadside tape, trees, road and wiper in the curved reflection as the driver looks into the bend.

[Onboard preview](checks/Onboard.jpg) · [Visor close-up](checks/Visor.jpg) · [Mesh comparison](checks/Mesh.jpg)

| Control | Action |
|---|---|
| Space or click the scene | Play or pause |
| S | Toggle the synthesized cockpit audio |
| C | Cycle through onboard, visor close-up and driver's eye views |
| W | Show or hide a draggable mesh comparison |
| R | Cycle through rain, heavy rain and rain off. The road stays wet. |
| T | Cycle through full, half and quarter speed |
| F | Toggle full screen |
| Left / right arrow | Step by 1/30 second when paused, or jump two seconds during playback |
| 0 | Return to the start |
| Timeline | Drag to any part of the stage |

## Feasibility

A real-time cockpit view is feasible on this laptop. The camera stays inside the car, so the rendering budget goes toward the visible cabin, scenery, rain and reflections. The road layout, helmet, controls, textures, character and sound are original. No reference footage or recorded audio is used in playback.

I used the [OpenAI Voyager animation write-up and mesh comparison](https://openai.com/index/voyager/#animation-and-game-development) and inspected the [20-second final render](https://cdn.openai.com/mdx-assets/9d62293a-2c41-4545-882c-e572feccec50/b272b37d-14b1-4f75-911e-8b82eb371392.c24ae2af.mp4) published there. The X player was inaccessible. The comparison informed the camera placement, the single sweeping blade and the changes in the driver's reflected surroundings.

| Feature | Real-time implementation |
|---|---|
| Visor | A [Three.js cube camera](https://threejs.org/docs/pages/CubeCamera.html) follows the helmet. A shader reflects the current scene from the moving visor surface, masks the window openings and includes the wiper. The roof and floor block the two vertical views. |
| Road | A second camera mirrors the trees and sky in the local road plane. Wet patches, tyre tracks and asphalt roughness control the strength and distortion of the reflection. |
| Motion | A scripted route about 784 metres long drives the steering, gear changes and look-ahead. Four damped suspension corners are sampled at 240 Hz and cached for repeatable scrubbing. The reference describes a 480 Hz simulation. |
| Weather and audio | The shader computes how recently the blade passed each point on the windscreen. Web Audio synthesizes the engine, transmission, road, wind, rain and blade sounds. Rain sound follows intensity, without tracking individual drops. |
| Forest | Layered, procedurally drawn vegetation stands on a 3D terrain mesh with road furniture. Mesh comparison hides foliage and sky to expose the road and cockpit geometry. |

This is a directed animation with three camera positions. There is no steerable driving model or exterior car body. Real-time lighting, planar reflections and textured vegetation can show simplifications at close range or on steep bends. Performance varies with other GPU workloads and power settings.

## Laptop test

Both headless browser tests played through the loop with sound synthesis active on the Core i5-1135G7 laptop with Intel Iris Xe graphics. External HTTP requests were blocked and the tests detected no attempts to make one.

| Browser | Window | Internal resolution | Run | Average |
|---|---|---|---|---|
| Chrome | 1920 × 1080 | 1654 × 930 | 36.5 seconds | 45.5 fps |
| Edge | 1366 × 768 | 1366 × 768 | 35.1 seconds | 54.5 fps |

The renderer caps its internal pixel count and reduces resolution further if frame rate remains below 29 fps. The window sizes differ, so the results measure two viewing configurations and do not rank the browsers.

The test covered pause, stepping, restart, timeline seeking, all three views, mesh comparison, weather, playback speed, full screen, audio output and muting. Recording the canvas while playing can substantially lower the frame rate.

## Editing

The editable source lives in `src/`. With Node.js already available, run `node build.cjs` from the project folder to regenerate the HTML using the bundled Three.js 0.160.1 source and MIT license. No server, package install or build step is needed for viewing.

- `core.js` defines the road, suspension, gear selection and camera transforms.
- `forest.js` builds the scenery and wet road. `trees.webp` caches its generated vegetation to reduce startup time.
- `cabin.js`, `driver.js` and `glass.js` build the interior, driver, reflection shader and windscreen.
- `film.js`, `sound.js`, `run.js` and `page.html` handle image finishing, synthesized sound, rendering and controls.
- `checks/` contains optional browser tests. With Playwright available and Chrome installed, `node checks/playback.cjs` exercises the offline file and `node checks/render.cjs 0.67 7.6-1` captures two example frames. Run `node checks/atlas.cjs` before rebuilding if you change the tree drawing code. Set `PLAYWRIGHT_DIR` for a different local Playwright location.
