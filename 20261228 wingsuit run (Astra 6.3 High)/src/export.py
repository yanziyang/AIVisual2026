import subprocess as sp,sys,os
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
w=2560
env=dict(os.environ,PYTHONPATH='lib')
for f in ['scene.py','mix.py']:
    sp.run([sys.executable,f],check=True,env=env)
with open('progress.log','w') as log:
    proc=sp.Popen([sys.executable,'render.py',str(w),'0','600'],stdout=sp.PIPE,stderr=log,env=env)
    try:
        sp.run(['ffmpeg','-v','warning','-y','-f','rawvideo','-pix_fmt','rgba','-s',f'{w}x{w*9//16}','-r','30','-i','pipe:0','-i','mix.wav','-vf','vflip,scale=1920:1080:flags=lanczos:out_color_matrix=bt709,format=yuv420p,fade=t=out:st=19.45:d=0.52','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-preset','fast','-threads','5','-crf','15','-c:a','aac','-b:a','256k','-movflags','+faststart','-metadata','title=Wingsuit Run','../Wingsuit Run.mp4'],stdin=proc.stdout,check=True)
    finally:
        proc.stdout.close()
        if proc.wait():raise RuntimeError('render failed')
