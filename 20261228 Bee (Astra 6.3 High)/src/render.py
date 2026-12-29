"""Rebuild every missing frame and encode the film from the project directory."""
from pathlib import Path
import subprocess as sp, sys, os, time
root=Path(__file__).resolve().parent.parent
os.chdir(root)
out=Path('work/frames')
out.mkdir(exist_ok=True,parents=True)
jobs=[(0,276,512),(276,456,320),(456,660,288),(660,864,512)]
def render():
    for a,b,n in jobs:
        missing=next((i for i in range(a,b) if not (out/f'{i:04d}.png').exists()),b)
        if missing==b:continue
        sp.run([sys.executable,'-u','src/film.py','-w','1920','-n',str(n),'-f',str(missing),str(b),'-o',str(out)],check=True)
def encode():
    sp.run([sys.executable,'src/mix.py'],check=True)
    sp.run(['ffmpeg','-v','warning','-stats','-y','-framerate','24','-i','work/frames/%04d.png',
      '-i','work/mix.wav','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,fade=t=out:st=35.54:d=0.42',
      '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
      '-c:v','libx264','-preset','slow','-crf','15','-maxrate','36M','-bufsize','60M',
      '-c:a','aac','-b:a','256k','-movflags','+faststart','-metadata','title=Bee | The Golden Mile',
      '-metadata','comment=An original animated short. Rendered in OpenGL.','work/encoded.mp4'],check=True)
    Path('work/encoded.mp4').replace('Bee - The Golden Mile.mp4')
if __name__=='__main__':
    if '--after-city' in sys.argv:
        while not (out/'0275.png').exists():
            if time.time()-Path('work/city.log').stat().st_mtime>240: raise RuntimeError('City render stalled')
            time.sleep(15)
        time.sleep(3)
    render()
    if '--frames-only' not in sys.argv:encode()
