# Redwood forest down to the atom

One continuous zoom from a redwood forest 300 m wide to a single carbon atom in the wood, 0.6 nm wide. That is almost 12 powers of ten in about 95 seconds, with no cuts and no fades. A scale bar stays on screen the whole way.

## Run it

Open `redwood-to-atom.html` in Chrome or Edge. It works offline and starts by itself. It needs WebGL2.

For how it was made, open `implementation-details.html`. It also works offline.

| Control | What it does |
|---|---|
| Space, or the play button | Play or pause |
| R, or the reverse button | Zoom the other way |
| S, or the speed button | 1×, 2×, 4×, 0.5× |
| Drag the ruler | Go to any scale |
| Mouse wheel, pinch, arrow keys | Zoom in or out |
| Drag the picture | Look around a little |
| Home, End | Forest, atom |
| H | Hide everything except the scale bar |
| F, P | Full screen, frame rate |

Options in the address: `?paused`, `?L=-3` (start where the camera is 10⁻³ m from the target), `?scale=1` (fixed sharpness; without it the page adapts to the graphics chip), `?fps`.

## What you see

| Picture width | View |
|---|---|
| 300 m to 20 m | The grove, then the trail between the trunks |
| 20 m to 2 m | A fallen redwood, sawn through |
| 2 m to 7 cm | The sawn end, with one strip planed smooth |
| 7 cm to 2 mm | Growth rings |
| 2 mm to 70 µm | Wood cells (tracheids) |
| 70 µm to 13 µm | Walls between cells, with round pits |
| 13 µm to 450 nm | The layers of one double wall |
| 450 nm to 30 nm | Bundles of cellulose in the S2 layer |
| 30 nm to 5 nm | Microfibrils, 24 chains each |
| 5 nm to 1 nm | Cellulose chains, one shown brighter |
| Below 1 nm | One carbon atom and its neighbours |

## The scale bar

The bar is worked out for every frame from the camera that draws that frame. There is no separate timeline for it.

It is exact at the distance of the target, the point the camera is heading for. As in any perspective picture, nearer things look larger. This matters most in the forest, where a near tree can look 1.65 times larger than the bar suggests. A ring marks the target there, and the text says "true at the ring mark".

## What is real

Sizes were checked against these sources. I read most of them as search results or page summaries, not as full papers.

| Part | In the model | Source |
|---|---|---|
| Tree height | 60 to 100 m | Wood Database, Wikipedia, US National Park Service |
| Fallen trunk | 2.9 m of wood plus bark about 17.5 cm thick | Same. Trunks are typically 1.8 to 3.7 m across. The bark is thinner than the 25 to 35 cm quoted for large trees |
| Growth rings | 1458 rings, 0.99 mm on average | About 1 mm in old trees: Save the Redwoods League symposium abstract |
| Tracheids | 54 µm in spring wood, 30 µm in summer wood | 50 to 65 µm on average, pits in 1 to 3 rows, thin rays, no resin canals: [Florida State University](https://micro.magnet.fsu.edu/trees/pages/redwood.html) |
| Wall layers | Middle lamella, S1, S2, S3 | [Planta 2006](https://research.fs.usda.gov/download/treesearch/25772.pdf) |
| Bundles (macrofibrils) | About 28 nm | [Lyczakowski 2019](https://doi.org/10.3389/fpls.2019.01398), [Nature Communications 2019](https://www.nature.com/articles/s41467-019-12979-9) |
| Microfibril | 24 chains, about 3 nm | [Fernandes 2011](https://pmc.ncbi.nlm.nih.gov/articles/PMC3223458/), [Nature Plants 2023](https://www.nature.com/articles/s41477-023-01430-z) |
| Cellulose crystal | Iβ, a 7.784, b 8.201, c 10.38 Å, γ 96.5° | Nishiyama 2002 |

## What is simplified

**Forest**
- Crown shape, branches, undergrowth and the width of the pale sapwood are my own design, not measured.
- The sun direction and the brightness shift slowly during the zoom, as an eye would adapt.

**Wood**
- Near the target the wood is as clean as a razor cut. A real saw tears the cells.
- Spring-wood wall thickness and pit size come partly from fossil wood of the same type and from other softwoods. I found no complete set for living redwood.

**Cellulose**
- The published atom positions were not available to me. I fitted the atoms to the published crystal cell, symmetry and normal bond lengths. The result has C–C bonds of 151 to 153 pm and C–O bonds of 140 to 144 pm.
- The shape of a 24-chain microfibril is still debated. This is one of the proposed kinds, with eight sheets of 2, 3, 4, 3, 4, 3, 3 and 2 chains.
- The filler between bundles uses real lignin and sugar units, but they are placed at random and not joined together.
- The trembling is slowed down and only suggests heat motion.

**Atoms and colour**
- Below about half a micrometre, things are smaller than a wave of visible light and have no colour. All colours there are invented: carbon grey, oxygen red, hydrogen white. The page says so on screen.
- Atoms are first drawn as solid balls at their van der Waals radius. In the last nanometre they turn into an approximate cloud of electron density. It is not a quantum chemistry calculation.
- The bright dots are the nuclei. They are drawn far too large. A real one would be about 100,000 times smaller than its atom.

## Tests

Tested in Chrome on Windows, on a laptop with Intel Iris Xe graphics.

| Test | Result |
|---|---|
| Full zoom, played once from start to end | Runs without a break, stops at the atom, then plays back out |
| 12 checks around the changes of drawing method, pixels compared | Average change 0.58 of 255 at worst, 0.33 or less elsewhere |
| Scale bar against objects of known size | Trunk 2.900 m (real 2.898 m), cell wall 3.024 µm (3.021 µm), carbon bond 138 pm (143 pm, one end lies 3% deeper) |
| Controls with real mouse and key input | Play, pause, reverse, speed, ruler, wheel, arrow, Home, End, H, P and drag all work |
| Narrow window, 390 × 780 | Everything fits |
| Console and network | No errors. Nothing is loaded except the page itself |

Average frames per second at 1920 × 1080, with the page choosing its own drawing resolution (it moved between 1536 × 864 and 960 × 540):

| Forest | Trail | Sawn face | Rings | Cells | Wall | Fibrils | Atoms | Cloud |
|---|---|---|---|---|---|---|---|---|
| 36 | 41 | 55 | 55 | 53 | 51 | 44 | 39 | 38 |

There were 19 single stalls longer than 70 ms in about 50 seconds. The longest was a third of a second, in the forest. Another browser was using about 11% of the graphics chip during this test.

Not tested: Edge, Firefox, Safari, phones, touch and pinch, full screen, and other graphics chips.

## Rebuild

Needs Node.js and nothing else. There are no packages to install.

```powershell
node build.mjs
```

This joins `src/*.js` and `src/page.html` into `redwood-to-atom.html`.

| Tool | Use |
|---|---|
| `tools/cellulose.mjs` | Fits the cellulose atoms and writes `src/02-cellulose.js` |
| `tools/check-atoms.mjs`, `tools/check-data.mjs` | Check bond lengths, chain packing, rings and cells. No graphics needed |
| `tools/shot.mjs` | Opens the page in Chrome or Edge, sends real input and saves pictures |
| `tools/seams.js` | Compares the picture on both sides of every handover |
| `tools/scale.js` | Compares the scale bar with objects of known size |
| `tools/details.mjs` | Builds `implementation-details.html` from `src/details.html` and a folder of stills |

Example, saving pictures to a folder outside the project:

```powershell
node tools/shot.mjs "$env:TEMP\zoom" "?paused" 1280x720 "rings=ZOOM.at(-2)" "_seams=@run tools/seams.js SEAMS()"
```
