# First Light, Last Light

A 39-second film made of three.js scenes, every frame path traced by [ThreeRT](https://github.com/meshy-dev/ThreeRT). It retells the walk of [ThreeRT's own demo clip](https://x.com/ThreeRT3D/status/2137837322817417228) as an edited piece: a wood at sunrise, a stream, a meadow with an elk, sunset, and a cabin under the northern lights.

| File | What it is |
| --- | --- |
| `First Light, Last Light.mp4` | The film: 1920 x 1080, 24 fps, H.264, stereo sound |
| `How it was made.html` | How it works, with pictures and comparisons. One file, no network needed |
| `src/` | Everything the film is made from |

## Making it again

Needed: Node 24, Python 3 with NumPy and Pillow, ffmpeg, Chrome with WebGPU, and Rust 1.100 with the `wasm32-unknown-unknown` target.

1. Prepare a working folder, here `work`, with `work/engine` in it:
   - `threert/`: ThreeRT at commit `51b5774`, with `src/engine/threert-film.patch` applied (`git apply`)
   - `node_modules/`: `npm install three@0.188 esbuild`
   - `assets/`: the folder `public/assets` of [DeerRT](https://github.com/threert/DeerRT)
   - `pkg/`: the engine for the browser, built in `threert/renderer/web` with `cargo build --release --locked --target wasm32-unknown-unknown`, then `wasm-bindgen --target web --no-typescript --out-dir work/engine/pkg <the .wasm file>` (version 0.2.130)
2. `node src/render.mjs still work probe 1` compiles the engine's shader. This took about ten minutes on the laptop the film was made on; the browser profile in `work` keeps the result.
3. `node src/render.mjs still work meadow 3,6` renders single pictures of a shot. The shots are `wood`, `stream`, `meadow`, `elk`, `dusk` and `night`.
4. `node src/render.mjs film work` renders all frames, in pieces of 24. Run it again to go on after a stop.
5. `python src/sound.py work`, then `python src/title.py work`, then `node src/render.mjs final work` make the sound and the title and write the MP4.

`W` and `H` set the size, `ENGINE` another engine folder, `BROWSER` another browser.

## Source

| Path | What it does |
| --- | --- |
| `src/film/cut.json` | Order and length of the shots, title, finish |
| `src/film/shots.js` | The shots: staging, light, camera |
| `src/film/world.js`, `plants.js`, `sky.js` | The valley, trees and grass, the sky |
| `src/film/elk.js`, `cabin.js`, `small.js` | The elk and its fur, the cabin, fireflies, seeds and dust |
| `src/film/host.js` | The page that runs ThreeRT frame by frame |
| `src/film/edges.js` | Smooths stepped outlines in the finished frame |
| `src/engine/threert-film.patch` | Changes to ThreeRT |
| `src/render.mjs`, `sound.py`, `title.py`, `page/` | Rendering, music and sound, title, the HTML page |

## Credits

- [ThreeRT](https://github.com/meshy-dev/ThreeRT) and [three.js](https://threejs.org), MIT. Idea and asset set from [DeerRT](https://github.com/threert/DeerRT), MIT.
- Models and textures from [Poly Haven](https://polyhaven.com), CC0.
- "[Realistic Animated Elk 3D Model](https://sketchfab.com/3d-models/realistic-animated-elk-3d-model-787834f9caa2474d9f1814b807c072d7)" by [WildMesh 3D](https://sketchfab.com/WildMesh_3D), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: mesh refined, fur added, tones altered.
- Aspen twigs and birch bark from [ez-tree](https://github.com/dgreenheck/ez-tree), MIT.
- Birds, wind, stream, elk and loon from the [Yellowstone sound library](https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm), National Park Service, public domain. Crickets by Wolfgang_ and Ted Kerr, [OpenGameArt](https://opengameart.org/content/crickets-ambient-noise-loopable), CC0.
