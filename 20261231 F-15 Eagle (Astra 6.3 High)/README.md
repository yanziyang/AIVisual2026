# Break North

A 96-second procedural 3D short featuring two McDonnell Douglas F-15 Eagles in a fictional pursuit through a snowbound fjord. The 29 shots follow the flight from rough water into cloud and back to the coast.

- **Break North - F-15 Eagle.mp4** is the master at 1920 × 1080, 24 fps, with stereo AAC sound.
- **Implementation.html** covers the production, with an embedded screening copy, chapter controls, shot list, and interactive 3D airframe. Open the file directly in a modern browser.
- **src/** holds the scene, renderer, score, effects, audio mix, and guide builder.

The short draws on the [film in the brief](https://x.com/wyaclever/status/2137664986071908825). The Eagle model, pilot rig, fictional rival, and parts of the renderer derive from the repository's [Angels Thirty](../20261231%20F-15%20Eagle%20%28Opus%205.6%20High%29/) project. Break North adds the fjord, new shot choreography, updated paint and pilot details, revised rendering and effects, and a score and effects reel generated with Sound.

## Rebuild

Use Node.js 22 or later, Chrome or Edge with WebGL 2, FFmpeg on PATH, and Python 3 with NumPy. With Git LFS installed, run `git lfs pull` to retrieve the published master and guide. From this folder:

```powershell
node src/render.mjs film work
python src/mix.py work
node src/render.mjs final work
python src/guide.py work
```

Rendering uses 40 to 72 samples per frame. On the production computer, each shot took several minutes to render. Completed segments are reused when the renderer restarts. For a preview, set the `S` environment variable to `0.5` and run `node src/render.mjs shots work/preview sunbreak:2.2,return:4 8`. Use a fresh work directory for different resolution or sampling settings. The ignored work directory holds regenerable render parts, browser state, caches, and review files.

The cockpit displays, flight dynamics, livery, and rival are fictionalized. The film is an independent 3D demonstration.

| Source | Purpose |
|---|---|
| `src/03-build.js`–`src/07-paint.js` | Geometry, rigging, and paint |
| `src/08-light.js`–`src/12-render.js` | Terrain, sea, atmosphere, lighting, and lens |
| `src/13-flight.js`, `src/13-north.js` | Flight, cameras, particles, and cut timing |
| `src/mix.py`, `src/music-*.wav` | Original Sound stems and stereo mix |
| `src/guide.in`, `src/studio.js`, `src/guide.py` | Offline guide and model viewer |
