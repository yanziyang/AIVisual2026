# Bathyal

A survey craft threads a series of underwater gates and encounters a procession of luminous rays. The setting, vehicle, creatures and shot designs are original. The reference post was inaccessible, so this film uses the broad idea of exploring a deep, unfamiliar world.

- **Bathyal.mp4** is the 72-second master, 1920 × 1080 at 24 fps, H.264 with 48 kHz stereo AAC.
- **Inside Bathyal.html** runs offline. It includes a 720p viewing copy, a shot index, an interactive WebGL 2 model, a color transmission demo and production code.
- **src/** contains the geometry, animation, renderer, sound effects and guide builder. The offline render driver was adapted from the neighboring Opus production *A Star Went Down*.
- **music-72s-3510d974fa9d.wav** is the original OpenAI Sound cue used by the mixer. The continuation file stays local.

## Rebuild

Use Node 24, Chrome or Edge with WebGL 2 and floating-point render targets, and FFmpeg with libx264 on PATH. These commands run from the film directory on Windows. Use a fresh working directory for each change in scale, sampling or scene code.

```powershell
node src/render.mjs film master
node src/mix.mjs master
node src/render.mjs final master 93
node src/page.mjs master
node src/render.mjs check temp "Inside Bathyal.html"
```

The render driver opens a headless browser with a temporary profile. It defaults to ANGLE Vulkan on the Intel Iris Xe used here. Set ANGLE to d3d11 if needed. Set BROWSER to an alternative Chromium executable. Each second becomes a separate intermediate file. The film command skips completed segments on restart.

For a fast still or a geometric camera check, use the following commands.

```powershell
$env:S = "0.5"
node src/render.mjs shots temp 2:2,8:3,13:2 8
Remove-Item Env:S
node src/check.mjs
```

The check reports the nearest sampled stone vertex within three metres and distance to the closest jellyfish centre in bell radii. It does not test individual tentacles. For a complete rebuild, keep the source WAV and remove only the generated master and temp directories after verifying the outputs.

## Implementation

The animation is rasterized from parametric meshes in WebGL 2. Each output frame combines 96 time, aperture and pixel samples. Occlusion, attenuation, shafts, caustics, bubble motion and swimming are visual approximations. No still image, stock footage or third-party character model is used as a scene layer.
