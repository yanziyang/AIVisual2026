"""Resample the two fastest flybys and rebuild the master."""
import subprocess,time,os,sys
from pathlib import Path
from master import run,assemble
def improve():
    # Keep previous checkpoints available until the new ones are verified.
    for a,b,n in [(528,744,72),(744,1008,66)]:
        run(sys.executable,'-u','render.py','--out','refined','--start',a,'--end',b,'--spp',12,'--steps',28,'--batch',n)
        for i in range(a,b,n):
            part=Path('renders/refined_%04d_%04d.mp4'%(i,i+n))
            count=int(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=nb_frames','-of','csv=p=0',part]))
            assert count==n
            dst=part.with_name(part.name.replace('refined','film'))
            backup=dst.with_name(dst.name.replace('film','draft'))
            if not backup.exists(): os.replace(dst,backup)
            os.replace(part,dst)
    assemble()
if __name__=='__main__':improve()
