from PIL import Image,ImageDraw
from pathlib import Path
import sys
p=Path(sys.argv[1])
files=sorted(p.glob('*.png'))[::int(sys.argv[2]) if len(sys.argv)>2 else 1]
w=int(sys.argv[3]) if len(sys.argv)>3 else 400;h=w*9//16
out=Image.new('RGB',(w*4,h*((len(files)+3)//4)))
d=ImageDraw.Draw(out)
for i,f in enumerate(files):
    im=Image.open(f);im.thumbnail((w,h));x=i%4*w;y=i//4*h;out.paste(im,(x,y));d.text((x+4,y+4),'%.2f'%(int(f.stem)/24),fill='white',stroke_width=2,stroke_fill='black')
out.save(str(p)+'.jpg',quality=91)
