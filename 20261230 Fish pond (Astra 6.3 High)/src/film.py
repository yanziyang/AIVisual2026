"""Resumable 24 fps render to individual lossless RGB frames."""
import time,sys,os,argparse
from pathlib import Path
from render import Render
def main():
    a=argparse.ArgumentParser()
    a.add_argument('--spp',type=int,default=28)
    a.add_argument('--start',type=int,default=0)
    a.add_argument('--end',type=int,default=960)
    a.add_argument('--width',type=int,default=1920)
    a.add_argument('--dir',default="work/frames")
    a.add_argument('--all-shots',action='store_true',help='Also render the base versions of the high-resolution inserts')
    args=a.parse_args()
    folder=Path(args.dir)
    folder.mkdir(parents=True,exist_ok=True)
    r=Render(args.width,args.width*9//16,4096)
    tic=time.perf_counter()
    count=0
    chosen=[i for i in range(args.start,args.end) if args.all_shots or 420<=i<576 or 720<=i<840]
    for k,frame in enumerate(chosen):
        dest=folder/('%04d.png'%frame)
        if dest.exists():continue
        t=(frame+.5)/24
        shot=r.frame(t,args.spp)
        part=dest.with_suffix('.part')
        shot.save(part,format='PNG',compress_level=2)
        os.replace(part,dest)
        count+=1
        elapsed=time.perf_counter()-tic
        print('%s | %04d    %.3f s / frame   %.2f min left'%(time.strftime('%H:%M:%S'),frame,elapsed/count,(len(chosen)-k-1)*elapsed/count/60),flush=True)
if __name__=='__main__':main()
