import sys, glob, math
from PIL import Image,ImageDraw
fs=sorted(glob.glob(sys.argv[1]+'/*.jpg'),key=lambda x:float(x.split('\\')[-1][1:-4]))
w=320;h=180
out=Image.new('RGB',(w*4,h*math.ceil(len(fs)/4)))
for i,f in enumerate(fs):
    im=Image.open(f).resize((w,h))
    ImageDraw.Draw(im).text((4,3),f.split('\\')[-1][1:-4],fill='white',stroke_width=2,stroke_fill='black')
    out.paste(im,(w*(i%4),h*(i//4)))
out.save(sys.argv[1]+'.jpg',quality=90)
