# The Last Snow

A 10-second film: the Forbidden City at the end of the Ming dynasty, in a snowstorm. The Chongzhen Emperor stands alone on the imperial way with his back to us. Only his robe moves.

**Watch: `The Last Snow.mp4`** (1920 × 1080, 16:9, 60 fps, 600 frames, wind and crows, no music)

## How it was made

**Open `How it was made.html`** for the full explanation. It is one file, works offline, and runs the film's own code live, so you can switch each layer on and off. This is the short version.

There is no 3D model and no video model. The film is a layered photograph:

1. **Still pictures.** An open image model, FLUX.2 [klein] 4B, turned a photograph of the real courtyard into an empty, snowbound one, and made the emperor as a separate picture on a white background. These are single still images; the model made no motion.
2. **Flat layers.** `prepare.mjs` cuts the stills into sky, buildings, the emperor's body and the windblown panel of his robe.
3. **Motion.** `src/` moves the layers with 2D code, one frame at a time: drifting cloud, black smoke behind the roofs, crows, the robe, blowing snow. One gust curve (`src/wind.mjs`) drives the robe, snow, crows and sound.
4. **Sound.** `src/sound.mjs` synthesises the wind, the hiss of snow and the distant crows. There are no recordings.

The camera never moves. Everything above the emperor's belt is drawn from grid points whose movement is exactly zero.

## Make it again

Needs Node.js, ffmpeg and Chrome or Edge. Nothing to install in this folder. `WORKDIR` is any temporary folder outside the repository.

```
node prepare.mjs
node render.mjs film WORKDIR
node render.mjs final WORKDIR
```

`node render.mjs stills WORKDIR 0,2.5,7` saves single frames as PNG. `film` can be stopped and run again; it continues where it left off. Placement of everything is in `src/scene.mjs`.

`node build-details.mjs` (after `prepare.mjs`) rebuilds `How it was made.html` from `src/details.html`.

To make new still pictures, see `images/how-the-stills-were-made.md`.

## Checked

| What | Result |
|---|---|
| File | H.264 High 4.2, 1920 × 1080, 60 fps, 600 frames, 10.000 s, AAC stereo 48 kHz, under GitHub's 100 MB limit |
| Decoding | whole file, no errors |
| Buildings and ground, drawn without snow and grain at 7 moments | no pixel changes at all |
| Emperor above the belt, same test | no pixel changes at all |
| Finished film, best-fitting shift between moments | hall under 0.01 px, emperor above the belt under 0.05 px |
| Sound | peak about -4 dB, crows 2 to 6 dB above the wind in their own range |

`check.mjs` repeats the stillness tests; the commands are at the top of the file.

**Not checked:** nobody has listened to the sound or watched the film in real time. Both were judged from measurements and single frames.

## What is real and what is imagined

- **Real:** the hall, terraces, stairs and side halls follow a photograph of the Hall of Supreme Harmony (CC0, see `images/how-the-stills-were-made.md`).
- **Not from 1644:** the photograph shows today's hall, rebuilt in 1695 under the Qing. The Ming hall on this spot, then called Huangji Dian, looked different.
- **Imagined:** the emperor is an invented figure, not a likeness. His robe and winged crown follow Ming court dress only loosely. The snowstorm, the smoke and the moment itself are staged.
- The imperial way is straighter and narrower than in the photograph, because the image model redrew it.
