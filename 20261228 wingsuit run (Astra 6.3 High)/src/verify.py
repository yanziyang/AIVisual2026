from pathlib import Path
import os,sys,subprocess as sp
os.chdir(Path(__file__).resolve().parent)
sys.path.insert(0,'lib')
import numpy as np
from PIL import Image
path='../Wingsuit Run.mp4'
sp.run(['ffprobe','-v','error','-show_entries','format=size,duration:stream=codec_name,nb_frames,width,height,channels,sample_rate,duration,avg_frame_rate','-of','compact',path],check=True)
data=sp.check_output(['ffmpeg','-xerror','-v','error','-i',path,'-vf','scale=320:180','-an','-f','rawvideo','-pix_fmt','rgb24','-'])
allframes=np.frombuffer(data,dtype='u1').reshape(-1,180,320,3)
assert len(allframes)==600
change=np.abs(np.diff(allframes.astype('i2'),axis=0)).mean((1,2,3))
print('Mean frame change, range',change.mean(),change.min(),change.max(),change.argsort()[-8:])
print('Brightness range before fade',allframes[:580].mean((1,2,3)).min(),allframes[:580].mean((1,2,3)).max())
print('Duplicate frames',np.nonzero(change==0)[0])
stills=allframes[np.arange(0,600,15)].reshape(8,5,180,320,3).transpose(0,2,1,3,4).reshape(8*180,1600,3)
Path('review').mkdir(exist_ok=True)
Image.fromarray(stills).save('review/sequence.jpg',quality=94)
sp.run(['ffmpeg','-xerror','-hide_banner','-i',path,'-vn','-af','ebur128=peak=true:framelog=verbose','-f','null','-'],check=True)
