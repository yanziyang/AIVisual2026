"""Render missing PNGs, generate foley, encode and verify. Python 3.14, FFmpeg."""
from pathlib import Path
import os,sys,time,subprocess as sp
os.chdir(Path(__file__).resolve().parents[1])
Path('work').mkdir(exist_ok=True)
sys.path.insert(0,str(Path('work/lib').resolve()))
os.environ['OPENBLAS_NUM_THREADS']='1'
from film import Film
N=352
def render():
    from PIL import Image
    out=Path('work/frames')
    out.mkdir(exist_ok=True)
    start=time.time()
    order=list(dict.fromkeys([0,65,128,170,200,295,371,440,490,540,639,724,801,868,959]+list(range(960))))
    from finish import counts
    samples=counts()
    film=None
    for i in order:
        dst=out/f'{i:04}.png'
        if dst.exists():
            with Image.open(dst) as pic:
                assert pic.size==(1920,1080)
            continue
        if film is None:film=Film(1920)
        t0=time.time()
        pic=film.frame(i/60,int(samples[i]))
        err=film.c.error
        if err!='GL_NO_ERROR':raise RuntimeError(err)
        tmp=dst.with_suffix('.tmp')
        pic.save(tmp,'PNG',compress_level=1)
        tmp.replace(dst)
        print(f'Frame {i:04}   {time.time()-t0:.2f}s   Run time {time.time()-start:.2f}s',flush=True)
def finish():
    from finish import develop
    develop()
    from foley import sound
    sound()
    sp.run(['ffmpeg','-v','warning','-y','-framerate','60','-i','work/developed/%04d.png',
      '-channel_layout','stereo','-i','work/mix.wav','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-preset','slow',
      '-crf','14','-maxrate','55M','-bufsize','70M','-g','120','-profile:v','high','-level:v','4.2',
      '-c:a','aac','-b:a','224k','-movflags','+faststart','-metadata','title=The Pour',
      '-metadata','comment=Procedural 3D animation | Python and OpenGL','work/master.mp4'],check=True)
    sp.run(['ffmpeg','-v','error','-xerror','-i','work/master.mp4','-f','null','-'],check=True)
    Path('work/master.mp4').replace('The Pour.mp4')
    print('Verified The Pour.mp4',flush=True)
if __name__=='__main__':
    render()
    if '--frames' not in sys.argv:finish()
