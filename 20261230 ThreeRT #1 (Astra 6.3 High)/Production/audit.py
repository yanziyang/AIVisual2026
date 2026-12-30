"""Read the master through FFmpeg and check frame changes plus cut locations."""
from pathlib import Path
from subprocess import Popen,PIPE
import sys
sys.path.insert(0,'lib')
import numpy as np
from PIL import Image,ImageDraw
movie=sys.argv[1] if len(sys.argv)>1 else '../Evenfall.mp4'
proc=Popen(['ffmpeg','-v','error','-xerror','-i',movie,'-an','-vf','scale=320:180:flags=area','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=PIPE)
prev=None;delta=[];luma=[];sheets=[]
i=0
while True:
 b=proc.stdout.read(320*180*3)
 if not b:break
 a=np.frombuffer(b,dtype=np.uint8).reshape(180,320,3).astype('int16')
 if prev is not None:delta.append(np.mean(np.abs(a-prev)))
 luma.append(np.mean(a))
 prev=a
 if i%120==60 or (len(sys.argv)>1 and i%30==15):
  im=Image.frombytes('RGB',(320,180),b)
  ImageDraw.Draw(im).text((9,7),'%.2fs'%(i/60),'white',stroke_width=1,stroke_fill='black')
  sheets.append(im)
 i+=1
assert proc.wait()==0
delta=np.array(delta)
print(i,'frames fully decoded')
print('Mean RGB range',min(luma),max(luma),'largest changes',[(round((ix+1)/60,3),round(float(delta[ix]),2)) for ix in np.argsort(delta)[-10:]])
print('Frozen pairs outside fades',np.where(delta[60:-90]==0)[0][:15]+60)
print('Nearly black outside fades',np.where(np.array(luma[60:-90])<4)[0][:15]+60)
cols=2 if len(sheets)<12 else 3
sheet=Image.new('RGB',(320*cols,180*((len(sheets)+cols-1)//cols)))
for j,im in enumerate(sheets):sheet.paste(im,(320*(j%cols),180*(j//cols)))
sheet.save('book/audit.jpg',quality=91)
if len(sys.argv)==1: assert i==3600

