# Ant Farm

A living colony of black garden ants (*Lasius niger*) behind glass, drawn live in the browser with three.js. The ants dig a real nest bite by bite, carry the soil up to a mound, follow scent to food and care for their queen and brood.

Double-click **[ant-farm.html](ant-farm.html)** and open it in Chrome or Edge. It works offline and takes a few seconds to start.

**[implementation-details.html](implementation-details.html)** explains how it is built, with pictures and three small demos. It also works offline.

Made with Claude Opus 5.6 on 23 December 2026.

## Controls

| Input | Action |
|---|---|
| Drag, wheel | Move, zoom at the pointer |
| Right-drag or Shift-drag | Look from the side |
| Click an ant, or F / N | Follow it / follow another one |
| Q | Follow the queen |
| 1 / 2 / 3, then click | Drop honey / a fly / water |
| Space | Pause |
| , and . | Slower and faster: 1×, 5×, 15×, 30× |
| S | Show the scent trails |
| 0, Esc | Whole nest, stop following |
| H, P | Hide the panels, show the frame rate |

Tunnels grow slowly at 1×. At 15× or 30× you can watch the nest change within minutes.

## True to the real ant

- Sizes: workers 3 to 5 mm, one queen of 8 to 9 mm
- One waist scale, elbowed feelers, no sting, cocoons, pale young workers
- Young workers nurse and older ones forage
- Three legs stand while three swing, on floors, walls and ceilings
- Scent trails, food passed mouth to mouth, dead ants carried away
- Working where others worked lately. In real *Lasius niger*, scent on building material does this; here the idea is used for digging

## Simplified or invented

- Ants find their way with distance maps instead of memory, light and touch
- Egg to worker takes about 40 minutes instead of about two months
- Scent trails fade in about 4 minutes. A 1993 study estimated 47
- The colony stops at 240 workers. After that an old worker dies for each new one
- Loads of soil are about 1 to 2 mm³, larger than real pellets
- Tunnels stay close to the glass so that you can see them
- The rules for digging fronts, rooms and task choice are tuned by eye, not measured
- Honey and water are refilled automatically when they run out

The sources are listed in the details page. Only summaries of them were read, not the full papers.

## Tests

- **Behaviour:** three colonies ran for one simulated hour each without graphics, starting with 90, 160 and 239 workers. Their nests grew from about 9 cm² to between 18 and 20 cm². In 2.1 million once-a-second checks, ants were off the surface 34 times and inside soil 4 times. None got stuck. An earlier version ran for three hours with the same result and reached 34 cm² and 9 rooms.
- **Bodies:** in about 11,800 poses checked in the drawn farm, the thorax was never inside soil, the head 40 times and the hind body 6 times. In the nest, 7% of standing feet were more than 0.2 mm off the surface, at most 0.6 mm.
- **Page:** no errors in Chrome or Edge, and no network requests. Mouse and keyboard controls were tested with real input.
- **Speed:** in Chrome at 1920 × 1080 on a laptop with built-in Intel Iris Xe graphics and 240 workers. With the graphics chip nearly free, the version just before the final one ran at 56 to 59 frames per second in most views, but at 42 on the surface and 37 at 15× speed. The final version was only measured while a film render kept the chip 85 to 90% busy: 34 to 43. To stay smooth, the page draws fewer pixels, down to half the width and height. Press P in the farm to see the numbers on your computer.

**Not done or not tested:** phones and touch (there is no pinch zoom), Firefox, Safari, Macs, other graphics chips. There is no sound, and the nest is not saved when the page closes. In tight crowds, ants still overlap a little.

## Build

Needs [Node.js](https://nodejs.org) 22 or newer and nothing else. three.js r169 is included in [`src/vendor`](src/vendor).

```
node build.mjs                          joins src/ into ant-farm.html
node tools/soak.mjs 1 .05 41 90         1 hour without graphics: seed 41, 90 workers
node tools/shot.mjs OUT "?seed=2" 1600x900 "far=ANTS.look(0,-41,430)"
```

The last one opens the page in an installed Chrome or Edge and saves a screenshot in the folder `OUT`. Edit the details page directly; it has no build step.

Options in the address: `?seed=` for a repeatable colony, `?ants=` for the number of workers at the start, `?run=` for seconds to simulate before showing, `?speed=`, `?scale=` for a fixed resolution.
