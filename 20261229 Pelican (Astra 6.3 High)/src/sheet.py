from PIL import Image,ImageDraw
from pathlib import Path
import sys
d=Path('work')/sys.argv[1]
w=int(sys.argv[2]);h=w*9//16
files=sys.argv[3:] or [int(p.stem) for p in sorted(d.glob('*.png'))]
nx=3
sheet=Image.new('RGB',(w*nx,(h+17)*((len(files)+nx-1)//nx)))
draw=ImageDraw.Draw(sheet)
for i,f in enumerate(files):
    p=d/f'{int(f):04d}.png';x=i%nx*w;y=i//nx*(h+17)
    if p.exists():sheet.paste(Image.open(p).resize((w,h)),(x,y))
    draw.text((x+7,y+h+2),str(f))
sheet.save('work/contact.jpg',quality=92)
