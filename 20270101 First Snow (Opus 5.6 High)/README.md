# First Snow

A live 3D portrait of a young Japanese woman in a knitted cap, in falling snow. She is invented, an adult in her mid-twenties, and not based on any real person. She looks at you or your pointer, blinks, breathes and smiles. The requests are in `Prompt.md`.

| File | What it is |
|---|---|
| `First Snow.html` | The portrait. One small file, works offline |
| `How it was made.html` | How it works, with pictures. One file, works offline |
| `src/` | All source code |

Everything is computed by the code in this folder. There is no photo, scan, ready-made 3D model or library in it.

## Look at her

Open `First Snow.html` in a current Chrome, Edge or Firefox with hardware acceleration on. It was tested in Chrome on Windows with an Intel Iris Xe laptop chip, where it runs at about 30 pictures a second. The first start takes about 8 seconds.

- Drag, or use the arrow keys, to walk around her. Scroll, pinch, or press + and - to come closer.
- **Smile** and **Light** change her expression and move the window that lights her.
- **Hold still** averages 96 pictures into a finished still. **Save picture** saves what you see.

## Build it again

You need Node 22 or newer, and Chrome or Edge. The second page also needs ffmpeg. Run from this folder; `WORKDIR` is any folder for temporary files.

```
node src/build.mjs                # First Snow.html
node src/figures.mjs WORKDIR      # pictures for the second page, about half a minute
node src/how.mjs WORKDIR          # How it was made.html
```

To try a change quickly, render single views:

```
node src/shoot.mjs WORKDIR --clay clay "clay([[0,0,0,-2,20]],600,700)"
node src/shoot.mjs WORKDIR test "fig(900,1000,16,{yaw:.3,zoom:1.5})"
```

| Look here | For |
|---|---|
| `src/glsl/head.glsl` | The shape of her face |
| `src/glsl/move.glsl` | Blink, smile, brows, turn of the head |
| `src/glsl/skin.glsl`, `src/glsl/eye.glsl` | Skin, lips and eyes |
| `src/03-dress.js` | Hair, lashes, cap and roll-neck |
| `src/04-scene.js` | Camera, lights and the order of drawing |
| `src/05-main.js` | Where she looks, blinking, mouse and keyboard |

## Limits

She reads as a careful 3D portrait, not a photo. Her mouth does not open, and her ears are not modelled because the cap and hair cover them.
