# The World Through the Eyes of an Eagle

An 89-second film from a golden eagle's own point of view: it wakes, launches, circles, finds a marmot 620 m away, dives, misses, and flies home over the lake.

| File | What it is |
|---|---|
| `The World Through the Eyes of an Eagle.mp4` | The film: 1920×1080, 60 frames a second, stereo sound |
| `How it was made.html` | Details page: one file, works offline, with things to try |
| `world.mjs`, `render.mjs`, `src/` | Everything needed to make the film again |
| `page.mjs`, `src/page.html`, `src/land.py` | Everything needed to make the details page again |

There is no footage, no photo, no 3D model and no sound sample. All of it is computed by the code in this folder.

## Make the film again

You need Node 22 or newer, Python with numpy (and Pillow for the page), ffmpeg, and Chrome or Edge. `WORKDIR` is any folder outside this project with about 3 GB free.

```
node world.mjs WORKDIR              # grows the landscape, about a minute
node render.mjs film WORKDIR 12     # draws every frame; run it again to resume
node render.mjs events WORKDIR      # flight data for the sound
STEMS=1 python src/sound.py WORKDIR # sound.wav, and each layer for the page
node render.mjs final WORKDIR 95    # joins picture and sound, at most 95 MB
```

In PowerShell, write `$env:STEMS=1; python src/sound.py WORKDIR` instead. The rendering took {{TIME}} on an Intel Iris Xe.

Useful for changes: `node render.mjs shots WORKDIR 4:12,6:4.3 8` draws single frames (shot : second), and `node render.mjs clip WORKDIR 5:9:10` draws a piece of a shot. The shots are in `src/11-film.js`.

## Make the page again

```
node page.mjs WORKDIR
```

It needs the finished MP4 and the sound layers. The text is in `src/page.html`. Pictures are kept in `WORKDIR/page`; delete them to make them again.

## Science and artistic choice

**From measurements of golden eagles**

| Measured | In the picture |
|---|---|
| Field of view 232.6° with eyes forward, 31° of it seen by both eyes, 127° blind behind [1] | The view opens to exactly 232.6° at take-off. The rest is black |
| Large blind area above the head, under the brow [1] | A soft dark arch over the wide views |
| Four colour cones (about 414, 477, 496, 568 nm); the eye blocks most light below 383 nm [1] | Light is computed in four bands. Violet gets a visible tint. No ultraviolet |
| Two foveas in each eye, one looking sideways [1] | A round lens of sharpness, to the side of the flight line |
| Yellow-orange oil drops around the central fovea [1] | Slightly less blue haze inside the lens |
| About 20% of 115 attacks succeeded [6] | The marmot gets away |

**Borrowed from other birds**

| Measured | In the picture |
|---|---|
| Wedge-tailed eagle: 132 to 143 stripes per degree [3]. People: about 60 | The lens shows the marmot blurred to 60, then to 140 |
| Birds of prey: the deep fovea points about 45° sideways; falcons dive on a curve to use it [2] | The dive holds the prey 38° to 45° to the side for the first 10 seconds |
| Birds keep their heads level in flight | Wings bank, the horizon stays still |

**Artistic choice**

- How violet looks. A screen has three colours, so any answer is a translation.
- The lens. It enlarges up to 240 times, because no screen can give you sharper eyes. A real eagle sees no circle.
- The third eyelid as a film cut. The eyelid is real; its timing is not.
- The top dive speed, 245 km/h. Often repeated, but I found no careful measurement.
- The thermal: 76 m wide, climbing 2.6 m/s. Real ones measured 30 to 40 m wide [5] and 1.8 m/s on average [4].
- The slow motion, the valley, the marmots' behaviour, the music, and what any of it feels like.
- The eagle's own beak is not drawn.

Eagles may also see faster motion than people. That is measured in falcons and a hawk, not in eagles, so the film claims nothing about it.

## Checked, and not checked

{{CHECKED}}

## Sources

1. Fernández-Juricic and others, final report DE-EE0007882, Purdue University and US Department of Energy, 2020. [osti.gov/biblio/1671330](https://www.osti.gov/biblio/1671330). Full text read.
2. Tucker, "The deep fovea, sideways vision and spiral flight paths in raptors", *Journal of Experimental Biology* 203, 3745, 2000. Summary only.
3. Reymond, "Spatial visual acuity of the eagle *Aquila audax*", *Vision Research* 25, 1985. Summary only.
4. Lanzone and others, 2012. [PMC3440984](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3440984/).
5. Garstang and others, 2022, one bird. [PMC9179650](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9179650/).
6. Idaho hunting study, as quoted in later papers. The original was not read.
7. Lind and others, 2013 (ultraviolet matters little to birds of prey); Potier and others, 2018 and 2020 (blind areas, speed of vision). Summaries only.
