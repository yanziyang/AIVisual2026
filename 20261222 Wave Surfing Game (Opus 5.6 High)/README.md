# Ninth Swell

A big-wave surfing game that runs in the browser. Nine waves come in one set, each bigger than the last.
Raw WebGL 2 and JavaScript: no game engine, no libraries, no image, model or sound files.

Made with Claude Opus 5.6 on 22 December 2026, after watching
[a surfing-game demo by Leo (@Leo_Elory)](https://x.com/Leo_Elory/status/2135137966590984366).
Same genre and feel; the name, surfer, coast, rules, code and sound here are original.

## Play

Open `ninth-swell.html` in Chrome or Edge. It works offline. The first few seconds are spent painting the sky and building the models.

| Key | On the water | In the air |
|---|---|---|
| A D or ← → | Turn | Spin |
| W or ↑ | Pump for speed | Front flip |
| S or ↓ | Stall, so the curl catches up and covers you | Back flip |
| Space | Hold and release to jump | Grab |

P or Esc pauses, R restarts, H hides the display, M sound, N music, F full screen, Enter starts. A gamepad is also read (stick, A, triggers).

- Drop down the face, turn at the bottom, climb, and you fly off the lip. Climb at an angle to land back on the face; go straight up to fly over the back.
- Let go of the keys before landing: spins settle on the nearest half turn and flips on the nearest full one.
- Tricks on one wave build a multiplier. Points are banked when the wave ends. A fall halves what is not banked.
- Each wave closes out after about 30 seconds. Leave over the top, or the white water takes you.

## Build

    node build.mjs

Joins `src/` into `ninth-swell.html`. Needs only Node.

    node tools/simulate.mjs 90     # demo pilot, prints speeds, airs, tubes, falls
    node tools/fullset.mjs         # whole sets: pilot, random keys, no keys

## Source

| File | What is in it |
|---|---|
| `src/01-wave.js` | The wave, as one formula set used by both the graphics chip and the physics |
| `src/03-shaders.js` | Water, foam, sky, clouds, land, surfer, spray, lens and film look |
| `src/04-models.js` | Surfer, board, coast and lighthouse, modelled in code |
| `src/06-game.js` | Surfing physics, tricks, scoring, set of waves, demo pilot |
| `src/07-audio.js` | Synthesised sea, wind, splashes and music |
| `src/08-main.js` | Camera, spray, input, interface, main loop |

Add `?q=low` to the address for weaker computers. The picture resolution also adapts by itself to keep the frame rate.

## How it works

### The water engine

There is no third-party water or physics engine, and no fluid simulation. The sea is an **analytic wave model** written for this game: a set of formulas that gives the water surface for any place and time. That is what lets it run at 60 fps on integrated graphics, and it means the water does not react physically to the surfer. The wake is a separate foam effect, described below.

**One formula set, used twice.** `src/01-wave.js` holds the wave as plain scalar GLSL text. The graphics chip compiles it in the vertex shader. At start-up a few regular expressions translate the same text to JavaScript for the physics. Drawing and physics therefore share the same wave. Small visual extras, such as ragged lip edges and white-water lumps, exist only in the shader.

**Shape.** Waves are 100 m apart and travel at 13 m/s. Each is a cross-section swept along its crest, in five parts: back, lip top, lip underside, wall and flat. A *breaking phase* along the crest controls the shape:

| Phase | What the wave does |
|---|---|
| below 0 | Green shoulder, getting steeper |
| 0 | The lip starts to throw forward, on a parabola like a real falling jet |
| about 1 | The lip lands and closes the tube |
| above 2 | The tube collapses to white water |

One phase unit is 15 m of crest. The breaking point moves along the wave and adapts its speed to the rider, so the curl stays close. Because the cross-section is a curve and not a height map, the lip can truly overhang. A few summed sine waves add chop.

**Mesh.** The three nearest waves use about 113,500 triangles each, packed most densely near the camera. Eleven more use a light version of about 12,500 triangles, and a flat plane continues to the horizon.

**Shading**, in one fragment shader:

- *Ripples:* a tiling slope map made from 64 waves, sampled at three scales. It is anchored to the water, so the rising face stretches it into streaks.
- *Colour:* sunlight is absorbed by the thickness of water it crosses, red first. Thin crests glow turquoise and the base stays navy.
- *Reflection:* Fresnel reflection of the painted sky, plus sun glitter from a GGX highlight.
- *Shadow:* each vertex steps seven times toward the sun through its own wave.
- *Foam:* procedural lace, driven by breaking phase, height and slope.

**Wake.** Foam behind the board lives in a 512 x 512 texture covering 76 x 76 m that scrolls with the surfer. Every frame it fades, spreads slightly and receives the new board track. It is also anchored to the water, so an old trail is drawn up the face.

**Spray.** Up to 3,800 particles are simulated on the CPU with gravity, drag and wind, and drawn as soft puffs and small drops. They come from the board, landings, the crest and the spot where the lip lands.

### Surfing physics

- Runs at about 240 steps per second, separate from the picture rate.
- Solved as seen from the moving wave: gravity pulls the board down the face while water streams up it. The board slides easily forward and resists sideways motion, and trimming and carving come from that balance.
- A take-off happens when the rider moves away from the surface fast enough, usually at the lip.
- It is tuned for play, not realism: speed and jump height are limited, gravity is lower in the air, and landings on the face are assisted.

### Everything else

- **Sky:** clouds are ray-marched (up to 72 steps, with light samples toward the sun) once at start-up into a 2048 x 512 panorama. They do not move.
- **Surfer:** a body defined by blended rounded cones, turned into a mesh with surface nets, then posed with 13 body bones and two-bone inverse kinematics for arms and legs. Surfer and board have about 11,000 vertices.
- **Coast:** cliffs, headland and sea stacks from ridged noise.
- **Picture:** HDR rendering, bloom, sun rays, motion blur from the camera's movement, lens drops, film-style tone mapping and light edge smoothing.
- **Sound:** Web Audio. Filtered noise for sea, wind and spray; oscillators for the music.
- **Adaptive resolution:** graphics time is measured where the browser allows it, and the render size moves between 50% and 100%.

### Measured speed

Intel Iris Xe, Core i5-1135G7, Chrome 159, full screen at 1920 x 1080 with full render size: 60 fps (the screen's limit), 99% of frames within 16.9 ms, about 8 to 12 ms of graphics time and 2 to 3 ms of script time per frame. Other browsers and graphics chips were not tested.
