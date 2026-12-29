"""Run with python src/release.py in the project root. Safe to resume."""
from pathlib import Path
import subprocess as sp,sys,os
root=Path(__file__).resolve().parent.parent
os.chdir(root)
def run(*args):sp.run([str(q) for q in args],check=True)
def render():
    if any(not Path('work/frames/%04d.png'%i).exists() for i in range(768)):
        run(sys.executable,'-u','src/render.py','-w',1920,'--master','--shadow',3072,'--span',0,768,'-o','work/frames','--keep')
def encode():
    run(sys.executable,'src/mix.py')
    run('ffmpeg','-nostdin','-y','-loglevel','warning','-stats','-framerate','24','-i','work/frames/%04d.png',
        '-i','work/mix.wav','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,fade=t=out:st=31.458333:d=0.5',
        '-c:v','libx264','-preset','slow','-crf','14','-maxrate','44M','-bufsize','74M','-pix_fmt','yuv420p',
        '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
        '-force_key_frames','0,2.25,7.083333,10.25,13.5,16.416667,20.75,23.25,25.75,29.25',
        '-c:a','aac','-b:a','256k','-movflags','+faststart','-metadata','title=Tailwind',
        '-metadata','comment=A pelican, a bicycle and a butterfly on a summer pier. Original 3D animation.',
        '-t','32','work/Tailwind.mp4')
    Path('work/Tailwind.mp4').replace('Tailwind.mp4')
if __name__=='__main__':
    if '--finish' not in sys.argv:render()
    encode()
    run(sys.executable,'src/guide.py')
    run(sys.executable,'src/audit.py')

