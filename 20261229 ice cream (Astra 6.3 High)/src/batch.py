"""Resumable performance-aware render for an integrated GPU."""
from pathlib import Path
import time,sys,os,subprocess as sp
os.chdir(Path(__file__).resolve().parents[1])
sys.path.insert(0,str(Path('work/lib').resolve()))
os.environ['OPENBLAS_NUM_THREADS']='1'
def worker():
    from film import Film
    import numpy as np
    from PIL import Image
    out=Path('work/frames')
    out.mkdir(exist_ok=True,parents=True)
    film=Film(1920)
    prev=None
    n=40
    for i in range(960):
        dst=out/f'{i:04}.png'
        if dst.exists():continue
        if Path("work/pause.flag").exists():return
        t=time.time()
        pic=film.frame(i/60,n)
        err=film.c.error
        if err!='GL_NO_ERROR':raise RuntimeError(err)
        small=np.array(pic.resize((192,108)),dtype='i2')
        if prev is not None:
            diff=abs(prev-small).mean()
            if diff<.018 or diff>55:raise RuntimeError('Invalid transition '+str(diff))
        if small.std()<15:raise RuntimeError('Lost framebuffer')
        prev=small
        tmp=dst.with_suffix('.tmp')
        pic.save(tmp,'PNG',compress_level=1)
        tmp.replace(dst)
        cost=time.time()-t
        print(f'Saved {i:04}   {n} samples   {cost:.2f}s',flush=True)
        target=np.clip(n*8.35/cost,24,352)
        n=int(np.clip(round((.25*n+.75*target)/4)*4,24,352))
def run():
    for k in range(20):
        before=len(list(Path('work/frames').glob('*.png')))
        if before==960:return
        result=sp.run([sys.executable,'-u',__file__,'--worker'])
        if result.returncode==0:return
        print('Restarting after a failed frame',flush=True)
        time.sleep(5)
    raise RuntimeError('Retries exhausted')
if __name__=='__main__':
    if '--worker' in sys.argv:worker()
    else:run()
