# Rally Onboard

A wet forest rally stage seen from the roll cage, drawn live in the browser with three.js. The driver's visor mirrors the sky and trees outside, and the reflection changes as the helmet turns.

Double-click **[rally-onboard.html](rally-onboard.html)** and open it in Chrome or Edge. It works offline. Loading takes about five seconds while the trees and car are generated.

Made with Claude Opus 5.6 on 22 December 2026, after [OpenAI's Blender rally clip](https://x.com/OpenAI/status/2135014455620846027). The composition and the order of the film follow that clip. The car, livery, driver, stage and all code here are original. There are no real makers, teams or sponsors, and no image, model or sound files.

## Controls

| Input | Action |
|---|---|
| Drag, or ← → | Turn the driver's head. It returns to the road after a moment |
| 1 / 2 / 3 | Film (45 s, loops) / Drive (endless lap) / Chassis |
| R / V | Show only the rain on the glass / only the reflections |
| Space, M, F, I | Pause, sound, full screen, frame rate |

In Chassis, drag to look around and scroll to zoom.

## Implementation

Everything is generated in code when the page loads, then drawn live with WebGL 2. In a typical onboard frame the graphics chip draws about 440,000 triangles in about 155 draw calls.

### One frame

1. Work out the car, driver and camera pose for this moment ([`02-road.js`](src/02-road.js)).
2. Redraw one face of the surroundings cube map, used by the visor and cabin.
3. Draw the mirrored forest for the wet road, at half resolution.
4. Draw the outside world, limited to the part of the screen the windows can show.
5. Draw the cabin. The outside picture is added only where the windows leave a gap, with motion blur, and the rain goes on top.
6. Add lens glow, smooth the edges, apply colour, vignette and grain.

### Trees and plants

[`03-foliage.js`](src/03-foliage.js) models 16 plants from about 290,000 triangles in total:

| Plant | How it is built |
|---|---|
| Spruce | Rings of drooping branches up a trunk, each with side twigs and hanging needles |
| Plantation tree | Long bare trunk, bark strips and dead grey branches, with a canopy on the upper half |
| Broadleaf and shrubs | A cloud of leafy lobes around forking stems. Leaves are lighter on top of each lobe and darker underneath |
| Bracken and grass | Curved fronds and tapered blades with seed heads |

Each model is photographed once into a 4096 × 2048 atlas with a transparent background. Overcast light has no strong direction, so the shading can be stored in the picture.

[`05-world.js`](src/05-world.js) then plants 44,974 of them: 4,993 trees, 3,425 shrubs and bracken, and 36,556 grass tufts. Each is a single flat picture (two triangles) that turns to face the camera. They are grouped into 60 m sections of road so that sections out of view are skipped. Size, tint and mirroring vary per plant, trees deeper in the forest are darker, and plants up to 14 m tall sway in the wind.

The stage is divided into moor, spruce, birch and plantation zones. The zone also sets how open the sky is, which controls the fog and the light on the ground.

### Water and reflections on the road

- **Where the water is.** Noise textures and the two wheel tracks decide where puddles stand. The rest of the tarmac has a thinner film. Mud dragged onto the inside of tight bends dulls it.
- **What it reflects.** The forest and sky are drawn a second time, flipped about a plane fitted through the road 5 m and 34 m ahead. A road pixel finds its reflection at the same screen position in that picture.
- **Why it looks wet.** Ripples shift the lookup, and six samples are smeared vertically. This gives the long bright streaks seen on wet tarmac. Puddles are smoother, so they stay sharper.
- **How strong it is.** The Fresnel effect makes the road darker near the car and more mirror-like in the distance. The strength is raised a little beyond the physical value.

The mirror is one flat plane, so reflections are less accurate over crests. Grass and shrubs are left out of it.

### Visor and cabin reflections

1. A camera near the driver's head films the surroundings into a cube map of six 192-pixel faces, turned with the car. The forward face is redrawn every second frame, the others in turn.
2. For each visor pixel, the shader reflects the view ray off the curved visor and tests it against the outlines of the windscreen and side windows.
3. If the ray leaves through a window it picks up the filmed surroundings. Otherwise it sees dark cabin.

Turning the helmet changes every ray, so the bright patch slides, narrows and widens by itself. The helmet, dash, tubes and steering wheel use the same test, with softer window edges on rougher surfaces ([`07-materials.js`](src/07-materials.js)). The visor does not reflect the driver's hands or the steering wheel.

### Rain and wiper

There are no simulated particles. The glass is divided into four grids of different sizes, and each cell can hold one drop with its own size, landing time and lifetime.

The wiper follows a sine curve, so the shader can calculate when the blade last crossed any point. A drop is shown only if it landed after that. Drops outside the wiped area are stretched by the airflow. Each drop bends the picture behind it, showing the sky low down as a real drop does. The arcs behind the blade are noise stretched along its path, fading after each pass ([`10-cabin.js`](src/10-cabin.js)).

### Cabin light

Light enters through the windows only. For each vertex, the shader calculates how much of its view each window fills. The colour comes from the live cube map, so the cabin darkens in the forest and brightens on the moor. A 1024-pixel shadow map adds shadows from the windscreen side.

### Car and driver

- **Shapes.** The helmet, gloves, torso and seat are distance fields, simple solids blended smoothly and converted to meshes at startup. The dash, cage and fittings are swept, cut or turned shapes ([`06-shapes.js`](src/06-shapes.js)).
- **Arms.** The gloves are fixed to the wheel. Each elbow is solved from the shoulder and wrist every frame, and the sleeve is rebuilt around it.
- **Driving.** The full 2.7 km lap is solved once: cornering limits first, then braking and acceleration. It takes 99.6 seconds at 54 to 129 km/h. Steering, gears, body roll and shake follow from it.
- **Head.** The driver looks at the road ahead through each bend, so the head turns before the car does.

### Haze and motion blur

Fog thickens with distance and is darker inside the forest. Motion blur uses the depth of each pixel and the camera position 1/64 second earlier, so nearby trees streak while the far road stays sharp.

### Holding the frame rate

The page measures its own frame time. If it stays above about 20 ms, the internal resolution drops by 9%, down to 55% at the lowest. After 15 smooth seconds it tries a step back up.

## Source

| File | Contents |
|---|---|
| `src/02-road.js` | The 2.7 km stage and the solved lap. Car and driver motion are a pure function of time |
| `src/03-foliage.js` | Trees and plants modelled in code, then photographed into one atlas at startup |
| `src/05-world.js` | Ground, wet road, forest, sky |
| `src/06-shapes.js`, `08-car.js` | Modelling tools; car, cabin, driver, chassis |
| `src/07-materials.js` | Cabin lighting and the window test |
| `src/10-cabin.js` | Visor, raindrops and wiper, onboard picture |
| `src/09-main.js`, `11-studio.js`, `13-app.js` | Frame pipeline, breakdown camera, film timeline and controls |
| `src/12-audio.js` | Synthesised engine, rain and wiper |
| `src/vendor/` | three.js r169 (MIT) |

## Build and test

Only Node is needed; nothing to install.

    node build.mjs
    node tools/shot.mjs OUTDIR "" 1280x720 "corner=RALLY.at(17.5)" "left=RALLY.at(9,'drive',{head:.5})"

`shot.mjs` opens the page from disk in the installed Chrome or Edge, prints console messages and saves screenshots. `RALLY.at(second)` jumps to an exact moment of the film.

The picture size adjusts itself to hold about 60 fps. Add `?scale=1` to the address to keep full size.
