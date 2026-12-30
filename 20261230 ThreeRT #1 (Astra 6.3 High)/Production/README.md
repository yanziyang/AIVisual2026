# Evenfall

The release files live one folder above this directory. Use the MP4 for full-resolution playback. The standalone HTML has a smaller viewing copy, a seekable shot list, two lighting comparisons and source listings. Neither file needs a server.

## Reproducing the film

Use PowerShell in this directory. The production render ran on Windows x64 with Node 24, Python 3.14, FFmpeg and a WebGPU adapter through Dawn’s D3D12 backend. The upstream ThreeRT repository is a build dependency. The artist-authored scene is in land.mjs, air.mjs, shade.mjs and film.mjs.

1. Run `npm ci --ignore-scripts` to restore the locked Node dependencies if missing. The prebuilt Windows binaries for Dawn and esbuild were present in the packages used for the render.
2. If the engine directory is absent, run `git clone --filter=blob:none --sparse https://github.com/meshy-dev/ThreeRT.git engine` then `git -C engine sparse-checkout set packages webgpu runtime renderer contracts presets gpu` and `git -C engine checkout 51b5774f6fdd13ba4e8dce3ad0242e70220b1e13`. This uses the ThreeRT TypeScript renderer and CPU visibility library. No native host compilation is required.
3. To regenerate binary assets, use `python -m pip install --target lib numpy==2.6.0 scipy==1.18.1 pillow==13.0.0 opencv-python-headless==5.1.0.95 scikit-image==0.26.0`. Set `$env:PYTHONPATH="lib"` and run `python assets.py` followed by `python stag.py`. The diffuse maps in maps/ are from Poly Haven, CC0. Their individual asset pages are linked in the HTML.
4. For a quick check use `$env:SAMPLES=1` followed by `./build.ps1 film 768 5 27 43` and `python view.py 768 5 27 43`. The review sheet appears in sheet.jpg.
5. Set `$env:SAMPLES=12` for the master. Running `./render.ps1` writes 60 fps segments to shots/ and replaces segments with the same start frame. To resume after a clean segment boundary, get the next index with `python finish.py --check` and use `./render.ps1 -Begin 420` with that index in place of 420. The end parameter is exclusive.
6. Use `./audio.ps1` for the 48 kHz stereo mix. The three original Sound files are named in the script. Run `./build.ps1 film 1920 33.2 33.2c 8.1 8.1c 26.9 43.4 54.7` to regenerate the illustrated plates, followed by `python plates.py`. A trailing c disables the direct shadow test and reflected-scene contribution.
7. With all segments, plates and mix in place, `python finish.py` assembles the master and offline page. Run `python audit.py` to decode and check the master, then `node verify.mjs` for a local Chrome smoke test. The verification script uses the standard Windows Chrome installation path.

The sun map, mirror pass, vegetation, camera moves and film grade are custom. The Iris Xe does not expose hardware ray queries, so the ThreeRT HybridRenderer uses WebGPU rasterization, with CPU rays for the ground shading. The reference video supplied the broad route and changing daylight. None of its footage or audio is used.

