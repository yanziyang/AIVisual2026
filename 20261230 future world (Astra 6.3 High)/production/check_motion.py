import subprocess, numpy as np
from pathlib import Path
from master import run,check
from route import cuts
def motion(path):
    raw=subprocess.check_output(['ffmpeg','-v','error','-xerror','-threads','3','-i',str(path),'-vf','scale=96:54:flags=area','-pix_fmt','gray','-f','rawvideo','-'])
    im=np.frombuffer(raw,'uint8').astype('f4').reshape(-1,96*54)
    return np.abs(np.diff(im,axis=0)).mean(axis=1)
def inspect():
    count=0;bad=[]
    for a,b in zip(cuts,cuts[1:]):
        path=Path(f'film/v{a*30:04d}.mp4')
        if not path.exists():continue
        check(path,(b-a)*30)
        d=motion(path)
        if len(d)!=(b-a)*30-1 or min(d)<.15:bad.append((a,np.where(d<.15)[0].tolist()))
        count+=1
    print(count,'shots read, repeated frames:',bad,flush=True)
    return bad
if __name__=='__main__':inspect()
