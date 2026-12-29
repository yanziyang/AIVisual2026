"""Inspect streams, decode every video frame, check the actual embedded file."""
from pathlib import Path
import subprocess as sp,json,base64
import numpy as np
from PIL import Image,ImageDraw
master=Path('Tailwind.mp4')
info=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',master]))
v,a=info['streams']
assert (v['codec_name'],v['width'],v['height'],v['r_frame_rate'],v['pix_fmt'],v['nb_frames'])==('h264',1920,1080,'24/1','yuv420p','768')
assert (a['codec_name'],a['sample_rate'],a['channels'])==('aac','48000',2)
assert abs(float(v['duration'])-32)<.001 and abs(float(a['duration'])-32)<.025
data=sp.check_output(['ffmpeg','-loglevel','error','-xerror','-i',master,'-an','-vf','scale=256:144','-f','rawvideo','-pix_fmt','rgb24','pipe:1'])
frames=np.frombuffer(data,dtype='u1').reshape((-1,144,256,3))
assert len(frames)==768 and np.min(frames[:-14].mean(axis=(1,2,3)))>20
delta=np.mean(abs(np.diff(frames.astype('i2'),axis=0)),axis=(1,2,3))
assert np.min(delta[:-14])>.12
data=sp.check_output(['ffmpeg','-v','error','-xerror','-i',master,'-vn','-f','f32le','pipe:1'])
audio=np.frombuffer(data,dtype='f4')
assert np.max(abs(audio))<1. and np.mean(audio**2)>.0001
page=Path('Implementation.html').read_bytes()
assert base64.b64encode(master.read_bytes()) in page and b'@@' not in page
poster=Image.new('RGB',(256*6,144*10))
for j,i in enumerate(np.linspace(0,756,60,dtype=int)):
    poster.paste(Image.fromarray(frames[i]),(j%6*256,j//6*144))
poster.save('work/finished.jpg',quality=94)
print('Decoded',len(frames),'frames and',len(audio)//2,'stereo samples. Peak',20*np.log10(abs(audio).max()),'dBFS.')
print('Lowest mean change before fade',delta[:-14].min())
print('Video and standalone guide bytes',master.stat().st_size,len(page))
Path('work/streams.json').write_text(json.dumps(info,indent=2))

