# Sanara

[Play the 1080p60 master](Sanara.mp4) or open the [standalone implementation guide](Inside%20Sanara.html) in a browser. The guide includes a 720p playback copy, a seekable camera-height plot, and matching passes from the set and final film.

The 24-second shot follows an original procedural rainforest gorge. Its camera descends through the river, passes a school of fish, looks up through the moving surface, and rises into the spray. The camera move was inspired by [the clip posted by @big_orion01](https://x.com/big_orion01/status/2138169716547932458).

## Build

Use Python 3.12 or newer, FFmpeg with libx264, and a desktop OpenGL 4.3 driver. Run from this directory.

```powershell
python -m pip install -r src/requirements.txt
python src/grove.py
python src/understory.py
python src/ledges.py
python src/atlas.py
python src/river.py bake
python src/film.py
python src/film.py --encode
python src/guide.py
```

The mesh scripts produce 11.4 million static triangles. The renderer builds a 7,168-pixel sun depth map and a grid of local lighting data. Animated free-fall sheets, droplet instances, pool optics, a school of fish, and a virtual dome port render in GLSL. The three WAVs in `sound/` are the original Sound-generated effects used by `mix.py`.

The film command resumes by skipping complete RGB frames. Reuse a frame cache only with the same sources and sample count. The default master at 16 samples per frame takes substantial time on integrated graphics. Allow about 10 GB of free space for the build. All intermediate geometry, textures, frames and guides live in `work/` and can be regenerated. To preview chosen times quickly after the bake, run `python src/river.py 0.3 5.5 7.9 16.9 -w 960`.

The master has 1,440 H.264 frames at 1920 × 1080 and 60 fps with Rec. 709 color and 48 kHz stereo AAC. The scene is an offline render and the water motion is analytically approximated.
