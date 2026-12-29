"""Render or resume an offline master, then assemble the feature and a small viewing copy."""
from pathlib import Path
import subprocess,sys,time,os
os.chdir(Path(__file__).resolve().parent)
def run(*argv):
    print(time.strftime('%H:%M:%S'),*argv,flush=True)
    subprocess.run([str(x) for x in argv],check=True)

# Start / end (exclusive), samples, volume intervals, frames per checkpoint.
scenes=[(0,528,8,26,48),(528,744,8,22,72),(744,1008,8,25,66),
        (1008,1296,8,25,72),(1296,1488,16,20,48),(1488,1632,8,24,48),(1632,1728,8,12,96)]
def assemble():
    segments=[]
    for a,b,n,j,batch in scenes:
        for i in range(a,b,batch):
            target=Path('renders/film_%04d_%04d.mp4'%(i,min(b,i+batch)))
            count=subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=nb_frames','-of','csv=p=0',str(target)]).strip()
            if int(count)!=min(b-i,batch):raise ValueError(target)
            segments.append("file '%s'"%target.as_posix())
    Path('edit.txt').write_text('\n'.join(segments)+'\n',encoding='ascii')
    wav=next(Path('.').glob('music-72s*.wav'))
    run('ffmpeg','-hide_banner','-loglevel','warning','-y','-f','concat','-safe','0','-i','edit.txt','-i',wav,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','320k','-metadata','title=Singularity','-metadata','comment=Original 3D animation | OpenCL | 1920x1080 | 24 fps','-movflags','+faststart','renders/master.mp4')
    run('ffmpeg','-v','error','-xerror','-i','renders/master.mp4','-f','null','-')
    os.replace('renders/master.mp4','../Singularity.mp4')
    run('ffmpeg','-v','error','-y','-i','../Singularity.mp4','-vf','scale=960:540:flags=lanczos','-c:v','libx264','-preset','fast','-threads','4','-crf','22','-g','48','-c:a','aac','-b:a','160k','-movflags','+faststart','review/preview.mp4')
    run(sys.executable,'guide.py')
if __name__=='__main__':
    if '--queue' in sys.argv:
        while not Path('renders/film_0480_0528.mp4').exists():time.sleep(10)
    for a,b,n,j,batch in scenes:
        if all(Path('renders/film_%04d_%04d.mp4'%(i,min(b,i+batch))).exists() for i in range(a,b,batch)):continue
        run(sys.executable,'-u','render.py','--out','film','--start',a,'--end',b,'--spp',n,'--steps',j,'--batch',batch)
    assemble()
