# B-2 Spirit, from the wheels up

A B-2 bomber puts itself together on a desert runway, part by part, then takes off at sunset. It is drawn live in the browser with three.js, so you can pause, scrub and look around at any moment.

Double-click **[b2-spirit.html](b2-spirit.html)** and open it in Chrome or Edge. It works offline and takes a few seconds to load.

Made with Claude Opus 5.6 on 22 December 2026, after [a video posted by @Walrus_systems](https://x.com/Walrus_systems/status/2135308455892156584). The order of the film follows that video. The model, scene, text and code here are original, with no image, model or sound files.

## Controls

| Input | Action |
|---|---|
| Drag, scroll | Look around, zoom. Shift-drag or right-drag moves sideways |
| Film camera, or C | Return to the film's own camera |
| Space, ← →, timeline | Pause, jump 2 seconds, go to any moment |
| Inspect, or I | Stop the film: pull the layers apart, build by hand, hide the skin, switch to sunset |
| M, F, P | Sound, full screen, frame rate |

## What is accurate and what is not

Wingspan (172 ft), length (69 ft) and height (17 ft) follow the public U.S. Air Force figures, and so does the general arrangement: two crew, two bays, four buried engines, ten wheels. The structure and interior are simplified and invented for illustration. The bays are shown empty.

## How it works

- **Shape.** The outer surface is a pair of formulas giving the height of the upper and lower skin at any point ([`02-shape.js`](src/02-shape.js)). Ribs, spars, fuel cells and skin panels are all cut from these, so they fit.
- **Parts.** 5,805 separate pieces, counted from the model itself. A table holds each one's landing time and starting offset, and the graphics chip moves them ([`11-materials.js`](src/11-materials.js)).
- **Paint.** Panel lines are drawn into a texture. The dark coat spreads aft from the nose over the primer.
- **Speed.** Depth is drawn first so hidden parts are not shaded, plates cast shadows from one face, and the interior is skipped once the skin is closed. The picture size drops automatically if the frame rate falls.

| File | Contents |
|---|---|
| `src/03-kit.js` | Mesh makers and the parts list |
| `src/04`–`10` | Landing gear, airframe, cockpit, bays, engines, fuel, skin |
| `src/12-world.js` | Skies, runway, sand, hills, shrubs, equipment |
| `src/13-post.js` | Contact shading, glow, colour |
| `src/14-film.js` | Timeline, camera, labels |
| `src/15-hud.js`, `16-sound.js`, `17-app.js` | On-screen text, sound, controls and frame loop |
| `src/vendor/` | three.js r169 (MIT) |

## Build and test

Only Node is needed; nothing to install.

    node build.mjs
    node tools/shot.mjs OUTDIR "?t=0" 1280x720 "engines=B2.at(26)" "layers=B2.at(46.5)"

`shot.mjs` opens the page from disk in the installed Chrome or Edge, prints console messages and saves screenshots. `B2.at(second)` jumps to a moment of the film. Add `?scale=1` to the address to keep full resolution.
