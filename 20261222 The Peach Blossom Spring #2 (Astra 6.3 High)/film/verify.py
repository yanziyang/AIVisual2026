from pathlib import Path
import subprocess as sp
import json,zipfile
import numpy as np
movie=Path('../桃花源记 · 一镜到底.mp4')
for p in (movie,Path('work/web.mp4')):
    data=json.loads(sp.check_output(['ffprobe','-v','error','-of','json','-show_streams',str(p)]))
    print('Movie bytes',p.stat().st_size)
    for s in data['streams']:
        print({k:s.get(k)for k in ('codec_name','width','height','duration','nb_frames','r_frame_rate','channels','sample_rate')})
    s=data['streams'][0]
    assert (s['width'],s['height'],s['r_frame_rate'],int(s['nb_frames']))==(1920,1080,'24/1',2304)
    assert abs(float(data['streams'][1]['duration'])-96)<.05
    raw=sp.check_output(['ffmpeg','-v','error','-xerror','-i',str(p),'-map','0:v','-vf','scale=128:72,format=gray','-f','rawvideo','pipe:1'])
    a=np.frombuffer(raw,np.uint8).astype('f').reshape(2304,-1)
    diffs=abs(np.diff(a,axis=0)).mean(axis=1)
    print('Mean absolute luma steps',np.percentile(diffs,[0,5,50,95,100]),'Peak at',diffs.argmax()/24)
    print('Darkest non-fade frame',a[48:-72].mean(axis=1).min())
    a=np.frombuffer(sp.check_output(['ffmpeg','-loglevel','error','-xerror','-i',str(p),'-map','0:a','-f','f32le','pipe:1']),'<f4')
    print('Audio peak dBFS',20*np.log10(abs(a).max()),'RMS',10*np.log10((a*a).mean()))
    assert abs(a).max()<1 and len(a)>=96*48000*2
d=Path('work/download.zip')
if d.exists():
    assert d.read_bytes()==Path('work/export.zip').read_bytes()
    with zipfile.ZipFile(d) as z:
        assert z.testzip()==None
        print('Export ZIP verified,',len(z.namelist()),'files')

