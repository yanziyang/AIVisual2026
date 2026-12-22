# Riptide

Double-click **[Riptide.html](Riptide.html)** and open it in Chrome or Edge. The HTML includes the game and all artwork. The source folder and Node.js are only needed for development.

Choose **Drop in** to ride, or **Watch ride** to follow an automatic surfer. In automatic mode, move the pointer to see the controls. Press Enter to start steering. Choose **Settings → Session → 90-second heat** from the main menu to play against the clock. Free surf is the default.

## Riding

Start by holding **A** to tuck under the curling wave on your left. Carve right with **D** to pick up speed on the descent. Reverse a hard turn to score a cutback. On an open section, ride up the lip or press Space for a 360. The board lands automatically. Chain moves within four seconds to earn up to a 5× multiplier.

| Keys | Action |
| --- | --- |
| A / D or ← / → | Carve left or right |
| W / ↑ | Tuck and accelerate |
| S / ↓ | Slow down |
| Space | Launch a 360 in open water |
| C | Cycle through chase, wide and close cameras |
| H | Hide or restore the controls and score |
| I | Toggle the render rate and internal resolution |
| F / M | Full screen / sound |
| Esc or P | Pause and review the ride |
| R | Start a new ride |

The local best scores for free surf and timed heats are separate. Browser storage restrictions may prevent scores from persisting. There are no accounts, downloads or online services during play.

## Feasibility on the tested laptop

The [reference clip](https://x.com/Leo_Elory/status/2135137966590984366) shows big-wave riding from a trailing camera. The [creator’s technical reply](https://x.com/Leo_Elory/status/2135152231540257180), also preserved in [the discussion](https://www.reddit.com/r/accelerate/comments/1yqlevu/i_asked_opus_56_to_build_me_a_big_wave_surfing/), describes JavaScript and WebGL2. I used those technologies for an original implementation.

The test laptop has a four-core Core i5-1135G7, Intel Iris Xe integrated graphics, about 8 GB of RAM and a 1920 × 1080 display. Chrome 159 reported Direct3D 11 hardware acceleration through ANGLE. No additional software was installed.

- The live in-game meter showed about 32–35 frames per second at 1365 × 759 in the tested Chrome window with automatic graphics. This measures game drawing callbacks. The browser and display control presentation. Power settings, window size and other applications can change performance.
- Automatic mode starts near one megapixel and adjusts the internal resolution and mesh density. **Performance** reduces both. **High detail** permits up to 1920 × 1080 pixels on a 16:9 screen. Sustained 60 FPS at full HD has not been established.
- The delivered HTML ran over a local test server. Browser automation blocked direct file navigation. A separate package test verified the embedded image, script syntax, internal references and absence of network calls.

## Technical implementation

Riptide uses a **custom water engine written in JavaScript and WebGL2**. JavaScript calculates the shape of the breaking wave on the CPU. The GPU runs GLSL ES 3.00 shaders to draw the water, reflections and foam. The game uses the browser directly, with no third-party game engine or physics library.

### How the wave curls into a barrel

A height map assigns one water height to each horizontal position. Inside a barrel, a vertical line can hit the water under the board, the underside of the curling lip and the top of the wave. To represent all three, [`sea.js`](src/sea.js) describes a sheet of water that can fold back over itself.

The function `surface(q, s, t)` returns a 3D position in metres. The parameter `q` follows the cross section from the back of the wave, around the lip and down the face. The distance `s` runs along the break in the negative Z direction, and `t` is time in seconds.

1. **Shape the cross section.** `section(q)` uses cubic Hermite interpolation between 19 control points. The `profile` array describes the open swell and fully curled wave. The intermediate `pitching` contour lets the crest extend forward before the lip drops.
2. **Move the break.** `swell(s, t)` combines sine and cosine waves to vary the wave height, sideways position and degree of curl along the coast. This lets a hollow barrel open into a sloping face farther ahead.
3. **Build the surface.** The engine blends the contours and adds smaller swells and ripples. `seaMesh()` samples this surface on a grid, placing more triangles near the rider and lip. It computes surface normals from neighbouring vertices for smooth lighting.

For example, at `q = 0` the open crest sits at 100% of the local wave height. At full curl, that same point has moved 8.1 metres forward across the wave and dropped to 39.7% of the height, before the smaller ripples are added. This movement creates the overhang.

The model prescribes the shape of one evolving break. It does not solve fluid pressure or water flow throughout a volume. The board creates a visible wake but does not change the main wave.

### Water rendering and spray

[`materials.js`](src/materials.js) generates a seamless 512 × 512 texture at startup. Its red and green channels store surface slopes, blue stores noise for colour variation, and alpha stores bubble edges. The shaders reuse it at several scales and speeds.

| Effect | Implementation |
| --- | --- |
| Choppy lip | The vertex shader displaces the mesh slightly, with stronger movement near the breaking edge. These small offsets affect only the image. |
| Reflections and sunlight | The fragment shader perturbs the surface normal, samples the [coastal panorama](src/coast.png) in the reflected direction and strengthens reflections at grazing angles using a Fresnel approximation. Separate highlights create sun glitter. |
| Water colour | Wave height, curl, surface orientation and sunlight control the transition from deep blue to turquoise. Shading darkens the inside of the tube. |
| Foam and spray | The shader combines bubble edges and noise near the lip. [`spray.js`](src/spray.js) draws windblown mist and individual droplets as textured points. |
| Board wake | The game retains up to 54 recent board positions in wave coordinates. It resamples the water under those positions each frame so the widening foam trail follows the moving surface. |

The distant coast and sky come from a [generated panorama and its recorded prompt](src/coast-prompt.md). The water, board and surfer are rendered in real time.

### Board physics, rider and camera

- **Board motion.** [`main.js`](src/main.js) advances [`Ride.step()`](src/ride.js) in fixed 1/120-second steps. At 30 rendered frames per second, that normally gives four physics updates per frame. The board samples the same underlying surface as the mesh. Nearby samples give the slope and surface normal used to orient the board.
- **Aerials and scoring.** The board follows a ballistic arc with an arcade gravity of 13.8 m/s². The game samples eight locations ahead to guide landings away from a closing lip. Barrel scoring requires the board to be on the water with `curl > 0.69` and `6 < q < 10.05`. Forward travel and balance are assisted. There are no wipeouts or unrestricted open-ocean navigation.
- **Surfer animation.** [`rider.js`](src/rider.js) builds the board and articulated rider from rings and tapered shapes. The feet stay on the deck as steering, pumping, airtime and landing impact change the rider’s stance.
- **Camera clearance.** [`clearBoom()`](src/renderer.js) checks 12 positions between the rider and camera for the water below and the lip overhead. It adjusts the camera height or moves closer when the wave blocks the view.
- **Sound.** [`audio.js`](src/audio.js) uses Web Audio to filter stereo noise into surf, wind, board spray and the low rumble inside the barrel. Speed, lean and landing impact control the mix.

### Graphics quality and performance

[`renderer.js`](src/renderer.js) sets the ocean mesh density and a pixel budget for the drawing canvas. The counts below cover the ocean mesh alone. The actual resolution depends on the browser window and display scale.

| Preset | Water vertices | Water triangles | Target pixel budget |
| --- | ---: | ---: | ---: |
| Performance | 23,506 | 46,400 | 520,000 |
| Balanced | 48,279 | 95,680 | 1,036,800 |
| High detail | 77,938 | 154,760 | 2,073,600 |

Automatic mode starts at Balanced. During a ride, `adapt()` checks the average drawing rate about every 2.5 seconds. It drops one level below 27 FPS. After an eight-second cooldown, it can move from Performance to Balanced above 36 FPS or from Balanced to High detail above 54 FPS. The physics step stays the same at all three levels.

## Development

Run these commands in this folder with the installed Node.js runtime. No package installation is needed.

```text
node build.mjs
node tests/packaging.mjs
node tests/simulation.mjs
node tests/visibility.mjs
```

The visibility test samples the line of sight to the rider from three cameras at 20 Hz over five 90-second scenarios. The simulation test compares the mesh and physics surface, then exercises controls, spray, scoring and the automatic rider.

For a local development preview, run `node tests/view.mjs` and open `http://127.0.0.1:48176/`. The optional `/test?bench` page measures drawing throughput independently of display refresh. Stop the development server with Ctrl+C.
