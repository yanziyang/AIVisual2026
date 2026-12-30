"""Check all frame-to-frame deltas and collect a proof strip per reel."""
import numpy as np,subprocess
from PIL import Image,ImageDraw
from pathlib import Path
from route import cuts
from master import check
import sys
proofs=[]
for a,b in zip(cuts,cuts[1:]):
    if len(sys.argv)>1 and a<int(sys.argv[1]): continue
    clip=Path('film',f'v{30*a:04d}.mp4')
    if not clip.exists():break
    check(clip,(b-a)*30)
    r=subprocess.run(['ffmpeg','-v','error','-threads','3','-i',str(clip),'-an','-vf','scale=256:144:flags=bilinear','-pix_fmt','rgb24','-f','rawvideo','-'],capture_output=True,check=True)
    x=np.frombuffer(r.stdout,np.uint8).reshape(-1,144,256,3)
    assert len(x)==(b-a)*30
    delta=np.mean(abs(np.diff(x.astype('f4'),axis=0)),axis=(1,2,3))
    lum=x.mean(axis=(1,2,3));i=delta.argmax()
    print(f'{a:2} – {b:2}  brightness {lum.min():.0f}–{lum.max():.0f}  min/median/max delta {delta.min():.2f}/{np.median(delta):.2f}/{delta.max():.2f} peak at {a+(i+1)/30:.2f}',flush=True)
    ids=np.linspace(2,len(x)-2,5,dtype=int)
    y=Image.fromarray(np.concatenate(x[ids],1))
    ImageDraw.Draw(y).text((4,4),str(a),stroke_width=2,stroke_fill='black')
    proofs.append(y)
if proofs:
    Image.fromarray(np.concatenate(proofs,0)).save('review/strip'+(sys.argv[1] if len(sys.argv)>1 else '0')+'.jpg',quality=93)
