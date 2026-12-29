# Tsunami Wave Tank

An interactive 3D simulation of a tsunami in a glass laboratory tank with a model town at a scale of 1 : 50. The water, the loads on buildings and the motion of every loose object are computed while you watch.

- **`Tsunami Wave Tank.html`** is the simulation. Open it in a current desktop browser. It is one file and needs no network.
- **`Implementation.html`** explains the method, the tests against known solutions, the timings and the approximations.
- **`Prompt.md`** is the original brief.

## Using it

The water is still for five seconds, then the paddle moves.

| Control | Effect |
|---|---|
| Wave amplitude, water depth, seawall height, building resistance, solver grid | Refill the tank and start a new run |
| Simulation speed | Changes the playback only, not the result |
| Pause, Reset | Space, `R` |
| Water / Velocity | `V` switches to the flow speed in colour |
| Cross-section | `X` cuts the tank open and plots level, energy and velocity |
| Hide the controls | `H` |
| Camera | Drag to rotate, right-drag or Shift-drag to pan, wheel to zoom |

Settings can also be given in the address, for example `?amp=0.3&depth=0.7&wall=0.2&strength=2&grid=fine`.

The same settings give the same run, bit for bit, on the same graphics chip and driver. The Method window lists a code of the full state every two seconds for comparison.

If the picture is slow, choose the Light grid.

## Main approximations

- The water is one layer: depth-averaged equations with a dynamic pressure. Overturning crests and trapped air cannot form.
- Building capacities are plausible scaled values, not measurements. The number of failed houses changes with the grid.
- Objects collide as boxes.
- Foam, soil and spray are carried by the flow but do not act back on it. Thin jets are drawn as spray.

`Implementation.html` has the full list.

## Building and testing

Node 22 or later and Chrome or Edge are needed. There are no packages to install.

| Command | Purpose |
|---|---|
| `node src/build.mjs` | Joins the sources into `Tsunami Wave Tank.html` |
| `node src/build-docs.mjs` | Builds `Implementation.html` from `src/docs` |
| `node src/validate.mjs` | Compares the solver with known solutions |
| `node src/run-data.mjs out.json "grid=fine" 12` | Records a complete run |
| `node src/realtime.mjs 30` | Reports pictures per second |
| `node src/gpu.mjs`, `node src/profile.mjs` | Time spent on the graphics chip and the processor |
| `node src/shots.mjs folder "name:5.4:coast"` | Pictures at chosen times and views |

Run the browser tools one at a time. Two at once can exhaust the graphics chip.

The numbered files in `src` are joined in order: configuration, town, solver, bodies, coupling, materials, models, laboratory, water, camera effects, controls, main loop. `src/vendor` holds Three.js 0.180 (MIT licence).
