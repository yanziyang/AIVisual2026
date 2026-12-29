from film import *
from PIL import ImageDraw
f=Film(384)
for idx,(a,b) in enumerate([(11.5,15.5),(15.5,19),(19,24),(24,27.5),(27.5,36)]):
    n=32
    img=Image.new("RGB",(320*4,180*8))
    for i in range(n):
        t=a+(b-a)*(i+.5)/n
        pic=f.frame(t,5).resize((320,180))
        ImageDraw.Draw(pic).text((4,4),f'{t:.2f}',fill='white',stroke_width=1,stroke_fill='black')
        img.paste(pic,(i%4*320,i//4*180))
    img.save(f"work/proof{idx}.jpg",quality=91)

