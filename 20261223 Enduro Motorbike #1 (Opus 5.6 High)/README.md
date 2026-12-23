# Cinder Loop

An enduro ride in one HTML file, made with three.js. Evening after a storm on a black volcanic moor: the rider of an invented bike, the Ouzel 64, laps an 878 m loop of ruts, puddles, a pine grove with roots, a gorge of basalt columns, a stream, a cinder climb with a jump, and a ridge.

Open `cinder-loop.html` with a double-click. It needs no network and no other file.

`cinder-loop-details.html` explains how the scene is built, with pictures and recordings taken from it. It is also a single file and needs no network. It is written by hand, so `node build.mjs` does not change it.

## Controls

| Key | Action |
| --- | --- |
| 1, 2, 3 | Film, Ride, Inspect |
| Arrow keys or W A S D | Ride (takes over from the demo rider; with no left or right key the bike follows the trail by itself) |
| Drag (Ride) | Turn the rider's head |
| C | Change view: Chase, Goggles, Helmet |
| P / Backspace | Give the bars back to the demo rider / return to the trail |
| Drag, scroll, right-drag (Inspect) | Look around, zoom, move |
| Q, E / B / H (Inspect) | Turn the head / push the suspension / hide the rider |
| V | Show only the reflections |
| Space, M, F, I | Pause, sound (off until you turn it on), full screen, frame rate |

The film has ten shots and lasts 63 seconds, then repeats.

## How it works

- **Goggles.** The surroundings are drawn from the position of the lens into the six sides of a cube, one or two sides per frame. Each point of the curved lens then looks up the direction in which it really reflects. The cube stays fixed to the world, so turning only the head moves the picture across the lens. The peak and chin bar are worked out separately, because they turn with the head.
- **Water and mirror.** Puddles and the stream show a second, mirrored drawing of the scene at the true water level. The bar mirror has its own small one. Metal and paint use the same cube as the goggles, blurred by roughness.
- **Ride.** The movement is calculated 240 times a second, with two sprung wheels, pitch, lean and sliding. Wheels touch the same triangles, rocks and roots that you see. The fork and swingarm are then set so that the drawn wheels are exactly at the calculated heights.
- **Rider.** Arms and legs reach from a body that floats above the bike, so bumps are taken up by the knees and elbows. The head looks ahead through each bend.
- **Everything else** (shapes, surfaces, sky, spray and sound) is made in code when the page starts. There are no image, model or sound files.
- The picture size drops automatically, down to half in each direction, when a frame takes too long. Add `?scale=1` to the address to keep full size.

## Build

Needs Node.js only. This joins the files in `src` into `cinder-loop.html`:

```powershell
node build.mjs
```

## Tests

They open the page in Chrome or Edge without a window. `OUT` is any folder for screenshots.

```powershell
node tools/shot.mjs OUT "?scale=1" 1280x720 "_wheels=@run tools/wheels.js" "_mirror=@run tools/mirror-law.js" "_sound=@run tools/sound.js" "glass=CINDER.at(22)"
```

Results on 23 December 2026, Chrome, Windows 11, Intel Iris Xe:

| Check | Result |
| --- | --- |
| Tyre to ground, one lap, while in contact | 90% of samples between 14 mm pressed in and 3 mm above (tyre squash included). Worst: 43 mm pressed in, 23 mm above |
| Reflection in the goggles, head turned to four angles | A test ball appears within 1 pixel of the independently calculated place (1280 x 720, full size) |
| Sound, calculated without speakers | Engine note matches the revs within 0.3%, no clipping |
| Errors and network | None; the page requests only itself |
| Frame rate at 1920 x 1080 window, automatic size | 28 to 44 per second by film shot, at half size (960 x 540) |
| Frame rate at full size, `?scale=1` | 9 to 22 per second |

Both frame rates were measured while another program was using 85 to 90% of the graphics chip. The drawing itself takes about 21 to 25 ms per frame at full size, which suggests about 40 per second on a free chip. That is an estimate, not a measurement.

## Limits

- Tested only in Chrome without a window on one computer. Not tested in Firefox, Safari, on phones or on other graphics chips. There are no touch controls for riding.
- The sound was measured, but nobody has listened to it.
- The rider always stands and cannot fall. Tyres leave no lasting tracks. Spray does not change the ground. Off the trail the bike slows and is steered back.
- The goggles show surroundings that are a few frames old on the sides facing away from the lens.

## Credits

three.js r169, MIT licence (`src/vendor/three.LICENSE.txt`). The bike, rider, livery and place are invented. The general idea, reflections that shift as the driver turns the head, came from a rally car demo posted by OpenAI.
