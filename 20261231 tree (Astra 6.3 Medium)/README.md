# Sunvein

[Watch the Full HD film](Sunvein.mp4) · [Open the offline production guide](Inside%20Sunvein.html)

A single 60-second move approaches a tree, follows the veins of a leaf and pulls away as the crown lights up. The MP4 is 1920 × 1080 at 30 fps with stereo sound. Download the HTML and open it locally for an embedded 720p edition, a camera graph and a lighting comparison. The MP4 is tracked with Git LFS.

## Build on Windows

Use Node 22 or newer, FFmpeg with libx264, Chrome or Edge and a GPU supporting WebGL 2 and floating-point render targets. Run from this directory.

```powershell
node src/mix.mjs
node src/render.mjs film work
node src/render.mjs final work
node src/breakdown.mjs
node src/guide.mjs
```

The capture process launches a separate headless browser with a temporary local profile. It writes one-second segments under `work/parts` and skips completed segments when restarted. Use a fresh work directory if the shot changes. For a fast preview, run `node src/render.mjs shots work arc:7,arc:26,arc:50 8`. The master used 128 samples per frame. Once finished, the entire work directory is disposable.

## Source notes

- The repository’s [One Cherry](../20261231%20tree%20%28Opus%205.6%20High%29/README.md) provides the WebGL framework, procedural plant and terrain code, macro shading and capture pipeline. Its description of the linked X clip informed the tree-to-leaf idea. No frames from the earlier film are used.
- `src/04-tree.js` selects the seed and shapes the crown. `src/08-film.js` defines the continuous shot, focus, sky, wind and particle timing.
- `src/glsl/leaf_fs.glsl` animates the emission wave. The grass, sky and particle shaders handle the ground illumination, moon and rising sparks.
- `sound/` holds the two original Sound WAV files. The score and meadow recording are mixed by `src/mix.mjs`. Private continuation data is excluded from Git.
- `src/guide.mjs` reads the animation curves and packages the HTML, stills and playback copy. The base-light frame is a second render from `src/breakdown.mjs`.
