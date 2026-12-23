# How the still pictures were made

Everything ran on the laptop (Intel Iris Xe, 8 GB of memory), about two to three minutes per picture. Nothing was uploaded.

- Program: [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp), release `master-1288-addada6`, Vulkan build for Windows.
- Model: FLUX.2 [klein] 4B, Apache 2.0. Files: `flux-2-klein-4b-Q4_0.gguf` (leejet/FLUX.2-klein-4B-GGUF), `Qwen3-4B-Q4_0.gguf` (unsloth/Qwen3-4B-GGUF), `flux2-vae.safetensors` (Comfy-Org/flux2-klein-4B), all on Hugging Face.
- Guide photo for the palace: [20200110 Hall of Supreme Harmony courtyard-3](https://commons.wikimedia.org/wiki/File:20200110_Hall_of_Supreme_Harmony_courtyard-3.jpg), Wikimedia Commons, CC0. Cropped to 4960 × 2790 from (0, 900), then scaled to 768 × 432.

```
sd-cli --diffusion-model flux-2-klein-4b-Q4_0.gguf --llm Qwen3-4B-Q4_0.gguf --vae flux2-vae.safetensors
       --params-backend disk --attn-type auto,diffusion=flash --max-vram 3 --vae-tiling
       --cfg-scale 1 --steps 4 --sampling-method euler -W WIDTH -H HEIGHT --seed SEED -r GUIDE --prompt-file PROMPT -o OUT
```

Larger pictures need more memory than this laptop has. The palace was therefore made at 768 × 432, enlarged to 1920 × 1080, and sharpened in four overlapping 768 × 432 pieces (`palace-detail-1.png` to `-4.png`). The model relit those pieces as a plain white day, so `src/cut.mjs` takes only their fine detail and keeps the storm light of `palace.png`.

## `palace.png`, first step (768 × 432, seed 7, guide: the photo)

Remove all people, crowds, bags and the yellow sign, so the courtyard is completely empty. Change the season to deep winter after heavy snowfall, under a dark, heavy, ominous overcast sky of layered grey storm clouds. Thick undisturbed snow covers the pavement, the marble terraces and the yellow-tiled roofs, with dark red walls and columns still visible. Keep the architecture of the palace hall, the side pavilions, the camera position and the composition exactly the same. The central stone imperial way of large dark flagstones runs straight from the bottom centre foreground to the central stairs, partly dusted with wind-blown snow. The air is perfectly clear and still: no falling snow, no snowflakes in the air, no fog, no mist, no smoke. No footprints, no people, no modern objects. Photorealistic cinematic film still, crisp fine detail in the distance, cold blue-grey desaturated colours, bleak and desolate.

## `palace-detail-1` to `-3` (768 × 432 at x,y = 0,296 · 576,296 · 1152,296, seed 5, guide: the same piece of the enlarged still)

Sharpen this photograph to crisp, finely detailed high resolution. Keep every shape, edge, position, colour and brightness exactly the same. Chinese imperial palace courtyard after heavy snowfall, Forbidden City: snow-covered glazed tile roofs, dark red columns and walls, carved white marble balustrades, snow-dusted dark flagstones. Clear cold air, no falling snow, no people. Realistic photographic texture.

## `palace-detail-4` (768 × 432 at x,y = 576,648, seed 5, guide: the same piece of the enlarged still)

Sharpen this photograph to crisp, finely detailed high resolution. Keep every shape, edge, position, colour and brightness exactly the same. The picture shows only the ground, seen from above: a straight path of large dark stone slabs dusted with wind-blown powder snow, running away from the camera, and smooth untouched deep snow on both sides, filling the whole frame. There is no sky, no horizon, no building, no wall, no fence, no tree, no footprints, no people. Rough worn granite texture, fine snow grain. Realistic photographic texture.

## `emperor-wind.png` (512 × 768, seed 3, no guide)

Full-length photograph of a Ming dynasty Chinese emperor seen directly from behind, standing perfectly upright and still, centred, whole figure from hat to hem visible with empty space around. He wears a dark crimson, almost maroon, heavy silk imperial dragon robe with a round collar, very wide sleeves hanging at his sides, a large round embroidered gold dragon medallion on the upper back, small dragon roundels on the shoulders, and a jade belt low on the waist. On his head the black gauze winged-crown Yishan guan of the Ming emperors, two small upright wings rising behind. Below the waist the long full skirt of the robe is blown strongly sideways to the right by a gale, billowing with deep natural folds, hem lifted. Face not visible. Soft overcast winter daylight, muted desaturated colours, realistic aged silk texture, documentary film still. Plain flat pure white seamless background, no floor, no shadow.

## `emperor-still.png` (512 × 768, seed 5, guide: `emperor-wind.png`)

Remove the loose flying piece of cloth on the right side, so the long skirt of the crimson robe hangs down naturally and symmetrically from the belt to the hem with soft vertical folds. Replace the hat with a smooth black silk gauze Ming emperor's crown: a rounded cap with a slightly higher rounded back part, and two short narrow rounded flaps standing upright close together at the back, no taller than half the height of the cap. Change the belt to a dark narrow belt with small pale jade plaques. Everything else stays exactly the same: the same man seen from behind, same pose, same position and size in the frame, same shoulders, sleeves and gold dragon medallion, same white background.

The top of the hat is repainted by `src/cut.mjs`, because the model drew the crown's wings too large.
