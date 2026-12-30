"""The title, as a picture with a clear ground.   python src/title.py WORKDIR     writes WORKDIR/title.png"""
import os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont
W, H = 1920, 1080; font = lambda s, names: next(ImageFont.truetype(n, s) for n in names if os.path.exists(os.path.join('C:/Windows/Fonts', n)) or not sys.platform.startswith('win'))
im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
def line(text, y, size, gap, names):
    """Centred text with space between its letters."""
    f = font(size, names); w = [d.textlength(c, font=f) for c in text]; x = (W - sum(w) - gap * (len(text) - 1)) / 2
    for c, k in zip(text, w): d.text((x, y), c, font=f, fill=255); x += k + gap
line('FIRST LIGHT, LAST LIGHT', 200, 62, 17, ['pala.ttf', 'georgia.ttf', 'DejaVuSerif.ttf']); line('path traced in three.js with ThreeRT', 304, 32, 4, ['palai.ttf', 'georgiai.ttf', 'DejaVuSerif.ttf'])
# White letters on a soft dark breath, so that they read on a bright aurora too.
soft = im.filter(ImageFilter.GaussianBlur(20)).point(lambda v: min(255, int(v * 2.2))).point(lambda v: v * .5); a = ImageChops.lighter(soft, im); shade = im.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.8)).point(lambda v: min(255, int(v * 1.5)))
out = Image.merge('RGBA', [shade.point(lambda v, k=k: v * k) for k in (1, .965, .90)] + [a]); out.save(os.path.join(sys.argv[1], 'title.png'))
