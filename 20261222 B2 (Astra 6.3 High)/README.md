# B-2 Spirit · Airframe assembly

Double-click **B-2 Spirit.html** to watch the 45-second film in a WebGL-enabled browser. You can copy the HTML anywhere by itself. The Three.js runtime, model, procedural textures, animation, controls and original synthesized score are embedded. Playback starts muted. Press **M** for audio.

## Controls

| Action | Control |
| --- | --- |
| Play or pause | Click the picture or press Space |
| Inspect a detail | Drag to pause and orbit, then use the wheel to zoom |
| Leave inspection | Click Return to camera or press Escape. Play resumes the directed shot. |
| Seek | Drag the timeline or press Left or Right for one second. Hold Shift for five seconds. |
| Restart | R |
| Fullscreen | F |

## Sequence

The [Walrus reference](https://x.com/Walrus_systems/status/2135308455892156584) guided the duration, order of assembly and sunset finale. All aircraft geometry, scenery and sound for this edition are generated locally. The film contains no footage or audio from the post.

| Time | Shot |
| --- | --- |
| 0–4 s | Finished aircraft and dimensioned plan view |
| 4–10.5 s | Landing gear, wing structure, flight deck and avionics |
| 10.5–18.4 s | Twin bays and four engine installations |
| 18.4–28.7 s | Fuel tanks, lines, skin, cockpit glass and finish |
| 28.7–34.9 s | Five separated layers and reassembly |
| 34.9–45 s | Sunset runway roll, overhead pass and climb |

The counter tracks 6,575 modeled elements, including fasteners, panel segments, fittings and instrument details. The counts by stage differ from the reference. This is a visual interpretation with an approximate interior, simplified flight motion and compressed takeoff timing. The [U.S. Air Force B-2 fact sheet](https://www.af.mil/About-Us/Fact-Sheets/Display/Article/104482/b-2-spirit/) provides the exterior proportions, crew, engine count and first-flight date.

## Feasibility and testing

On the test laptop with a Core i5-1135G7, Intel Iris Xe graphics and 8 GB of RAM, Three.js was sufficient for a live, interactive animation. No software was installed. The renderer groups geometry by assembly stage, computes part movement on the GPU, caches stationary shadows and can reduce the internal resolution on slower devices.

A standalone copy ran from disk in headless Chrome with networking disabled, at 1280 × 720 with audio enabled. The full test recorded 2,687 animation frames in 45.009 seconds, about 59.7 fps. Two intervals near the start took about 117 ms each. There were no WebGL errors or external requests. Performance will vary with display resolution, browser and other laptop activity.

## Editing

The editable modules and the Three.js r160 MIT license are in `src`. Run `node build.mjs` from this directory after changing them to regenerate **B-2 Spirit.html**. No package installation is needed. Node is only used for rebuilding.
