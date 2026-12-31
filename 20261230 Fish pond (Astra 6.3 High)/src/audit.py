"""Check decoded stream, exposure and changes between neighbouring frames."""
import numpy as np
from PIL import Image,ImageDraw
from pathlib import Path
from encode import TITLE
import subprocess as sp
import sys,json
cuts={0,144,252,312,420,612,768,912,1032,1152}
def review(n):
    prev=None; changes=[]; images=[]
    sheet=Image.new("RGB",(6*300,8*180),(7,18,17))
    draw=ImageDraw.Draw(sheet)
    if n==1152:
        file=TITLE+'.mp4'
        pipe=sp.Popen(['ffmpeg','-loglevel','error','-i',file,'-vf','scale=320:180','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=sp.PIPE)
    for i in range(n):
        if n==1152:
            frame=Image.frombytes("RGB",(320,180),pipe.stdout.read(320*180*3))
        else:
            frame=Image.open('work/frames/%04d.png'%i).resize((320,180),Image.Resampling.BILINEAR)
        if i%24==10:
            x,y=i//24%6*300,i//144*180
            sheet.paste(frame.resize((299,168)),(x,y))
            draw.text((x+1,y+168),str(i//24)+' s',fill=(207,212,192))
        x=np.array(frame,dtype='f')
        assert x.std()>4
        if prev is not None and i not in cuts:changes.append((i,float(np.mean(abs(x-prev))),float(x.mean()-prev.mean())))
        prev=x
    if n==1152:
        assert not pipe.stdout.read(1)
        assert pipe.wait()==0
    sheet.save('work/review.jpg',quality=94)
    (Path('work')/'review.json').write_text(json.dumps(changes))
    for a,b in zip(sorted(cuts),sorted(cuts)[1:]):
        block=[x for x in changes if a<x[0]<b]
        if not block:continue
        print(a,'to',b-1,'min/max mean change',np.round(min(block,key=lambda x:x[1])[:2],2),np.round(max(block,key=lambda x:x[1])[:2],2),'largest exposure step',np.round(max(block,key=lambda x:abs(x[2]))[::2],2))
if __name__=='__main__':review(int(sys.argv[1]) if len(sys.argv)>1 else 1152)
