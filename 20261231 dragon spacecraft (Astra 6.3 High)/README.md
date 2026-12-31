# Soft Capture

Two original 3D animations of Crew Dragon docking with the International Space Station.

| File | Contents |
| --- | --- |
| [Soft Capture](Soft%20Capture.mp4) | A 48-second film in eight shots |
| [Short cut](Soft%20Capture%20-%2014s.mp4) | A five-shot, 14-second interpretation of the [reference](https://x.com/MCharles55230/status/2137801560973517030/video/1) |
| [Making of](Soft%20Capture%20-%20Making%20Of.html) | Offline players, shot index, interactive WebGL model, lighting and production notes |

Use Git LFS to check out the three deliverables. Open the HTML in a recent browser with WebGL 2 enabled. Both video masters are 1920 × 1080, 24 fps, H.264 with stereo AAC. The approach time and capture travel are artistic approximations.

## Rebuild

The original build used Windows, Python 3.14, the Windows Arial fonts, OpenGL 3.3, curl, FFmpeg and FFprobe. Run these commands from the project folder in PowerShell. Rebuilding replaces the output files.

```powershell
Set-Location studio
python -m pip install --target lib -r requirements.txt
python rebuild.py
```

The script downloads the station and Earth assets, checks their hashes, prepares the meshes, renders each shot, verifies the encodes, mixes the supplied WAVs and assembles the guide. Use `python rebuild.py --guide-only` with both finished MP4s already present to skip the film renders. After an interruption, `python jobs.py` resumes from verified shot files and `python build.py` assembles the page once all its assets are available. Remove cached shot files before rendering changed animation.

## Source notes

- `vehicle.py` and `paint.py` generate the spacecraft geometry and markings. `station.py` and `prep.py` decode and spatially group the station mesh.
- `shots.py` and `brief.py` define the two camera and timing sequences. `render.py` and the GLSL files implement lighting, shadows, atmosphere and lens effects.
- `mix.py` edits the original score and mechanical sounds generated with Sound. `master.py` packages and validates both cuts.
- `pack.py` quantizes the inspection model. `explorer.js` draws it in the offline page. `cover.py` renders the page artwork.

## Credits

The station uses the [NASA/JSC Integrated Graphics, Operations, and Analysis Laboratory model](https://science.nasa.gov/3d-resources/international-space-station-iss-d-igoal/). The camera placement and custom docking hardware are specific to this production. Earth colors, clouds and lighting adapt [Solar System Scope textures](https://www.solarsystemscope.com/textures/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [NASA Demo-2 approach](https://www.nasa.gov/image-article/spacex-crew-dragon-as-it-approached-space-station/) provides context for the scene. This is an independent visualization with no NASA or SpaceX endorsement.
