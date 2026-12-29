from render import *
from PIL import ImageDraw
import cut
def proofs():
    r=Renderer(320)
    for section in range(6):
        output=Image.new("RGB",(1280,1080))
        for j in range(24):
            t=section*6+j/4+.02
            frame=r.frame(t,cut.shot(t),3)
            ImageDraw.Draw(frame).text((5,5),f'{t:.2f}',fill='white',stroke_width=1,stroke_fill='black')
            output.paste(frame,(j%4*320,j//4*180))
        output.save(f'work/cut{section}.jpg',quality=92)
if __name__=='__main__':proofs()
