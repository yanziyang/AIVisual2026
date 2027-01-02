"""Build the offline production notes from the finished film and render passes."""
from pathlib import Path
import os
from base64 import b64encode
from subprocess import run
import re

def asset(name):
    f = Path('work') / name
    return 'data:' + ('video/mp4' if name.endswith('mp4') else 'image/jpeg') + ';base64,' + b64encode(f.read_bytes()).decode()

def transcode(*args):
    run(['ffmpeg','-loglevel','error','-y',*args], check=True)

if __name__ == '__main__':
    os.chdir(Path(__file__).resolve().parents[1])
    for n in range(1,4):
        frame = Path(f'work/pass{n}.ppm')
        if not frame.exists():
            run(['work/north.exe','1440',str(180.5/24),frame,'4',str(n)],check=True)
        transcode('-i',frame,'-q:v','2',frame.with_suffix('.jpg'))
    for n in (108,180,252,384):
        transcode('-i',f'work/f{n:04}.ppm','-vf','scale=1440:-2','-q:v','2',f'work/{n}.jpg')
    transcode('-i','True North.mp4','-vf','scale=1280:720','-c:v','libx264','-preset','medium',
              '-crf','19','-c:a','copy','-movflags','+faststart','work/review.mp4')
    html = Path(__file__).resolve().with_name('notes.in').read_text(encoding='utf-8')
    html = re.sub(r'@@([\w.]+)@@', lambda m: asset(m[1]), html)
    Path('Making True North.html').write_text(html, encoding='utf-8')
