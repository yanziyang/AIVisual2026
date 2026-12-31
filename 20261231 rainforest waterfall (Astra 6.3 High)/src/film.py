"""Offline exposure and encoding. Run in the folder that contains src/ and sound/."""
from pathlib import Path
import argparse
from time import perf_counter as clock
from river import Render, work
from mix import build
import subprocess,os
from datetime import datetime
W,H,FPS,SECONDS=1920,1080,60,24
SAMPLES=16
output=Path('Sanara.mp4')
frames=work/'frames'
def name(i):return frames/f'{i:04d}.rgb'
def ready(i):
    p=name(i)
    return p.exists() and p.stat().st_size==W*H*3
def render(first,last,samples):
    frames.mkdir(exist_ok=True,parents=True)
    todo=[i for i in range(first,last) if not ready(i)]
    if not todo:return
    r=Render(W,H)
    start=clock()
    for j,i in enumerate(todo):
        then=clock()
        r.sample(i/FPS,samples,FPS)
        b=r.finish.read(components=3,alignment=1)
        if len(b)!=W*H*3 or max(b[::2831])<15:raise RuntimeError(f'Bad render at {i}')
        tmp=name(i).with_suffix('.part')
        tmp.write_bytes(b)
        os.replace(tmp,name(i))
        elapsed=clock()-start
        eta=elapsed/(j+1)*(len(todo)-j-1)
        print(datetime.now().strftime('%H:%M:%S'),i+1,'/',last,'%.2fs'%(clock()-then),
              'avg %.2fs'%(elapsed/(j+1)),'remaining %.1fm'%(eta/60),flush=True)
def encode():
    if not all(ready(i) for i in range(FPS*SECONDS)):raise ValueError('Missing frames')
    build()
    args=['ffmpeg','-v','warning','-stats','-y','-f','rawvideo','-pixel_format','rgb24','-s',f'{W}x{H}',
        '-framerate',str(FPS),'-i','pipe:0','-i','work/river.wav',
        '-vf','vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
        '-c:v','libx264','-preset','slow','-threads','6','-crf','14','-maxrate','31M','-bufsize','40M',
        '-g','120','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
        '-movflags','+faststart','-metadata','title=Sanara','-c:a','aac','-b:a','256k',str(output)]
    with subprocess.Popen(args,stdin=subprocess.PIPE) as ff:
        for i in range(FPS*SECONDS):ff.stdin.write(name(i).read_bytes())
        ff.stdin.close()
        if ff.wait():raise RuntimeError('Encoding failed')
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--first',type=int,default=0)
    p.add_argument('--last',type=int,default=FPS*SECONDS)
    p.add_argument('--samples',type=int,default=SAMPLES)
    p.add_argument('--encode',action='store_true')
    a=p.parse_args()
    if a.encode:encode()
    else:render(a.first,a.last,a.samples)
