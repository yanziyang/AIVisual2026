"""Render the sequence in numerical order, resuming after interruptions."""
from render import *
from cut import shot,cuts
jobs=[(180,20),(216,24),(144,24),(160,20),(144,24),(180,20),(192,24),(192,24)]
def render():
    directory=Path('work/frames')
    directory.mkdir(parents=True,exist_ok=True)
    start=time.monotonic()
    r=Renderer(1920)
    first=None
    for j,(n,steps) in enumerate(jobs):
        for i in range(int(24*cuts[j]),int(24*cuts[j+1])):
            path=directory/f'{i:04d}.png'
            if path.exists():continue
            if first==None:first=i
            t=(i+.5)/24
            if i<68:n,steps=384,24
            elif i<104:n,steps=240,20
            tick=time.monotonic()
            image=r.frame(t,shot(t),n,steps)
            tmp=directory/'next.png'
            image.save(tmp,compress_level=1)
            if i and tmp.stat().st_size==(directory/f'{i-1:04d}.png').stat().st_size and tmp.read_bytes()==(directory/f'{i-1:04d}.png').read_bytes():
                raise RuntimeError('Repeated frame. Restart GPU context.')
            tmp.replace(path)
            now=time.monotonic()
            print(f'{i:04d}  {now-tick:.2f}s  avg {(now-start)/(i+1-first):.2f}s  elapsed {(now-start)/60:.2f}m',flush=True)
            if i-first==21:return
if __name__=='__main__':
    if '--batch' in sys.argv:render()
    else:
        import subprocess
        failures=0
        while not Path('work/frames/0863.png').exists():
            rc=subprocess.call([sys.executable,'-u',__file__,'--batch'])
            if rc:
                failures+=1
                if failures>5:raise RuntimeError('Graphics driver error')
                time.sleep(8)
            else:failures=0
