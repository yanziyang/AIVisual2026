"""Bundle compressed frames, preview video, and measured camera heights into one file."""
from base64 import b64encode
from pathlib import Path
from shutil import which
import json
import subprocess
from PIL import Image
import numpy as np
from river import camera
from study import plates

work = Path('work/guide')
src = Path(__file__).resolve().parent
shots = {
    'approach': 0.30,
    'dive': 5.50,
    'shoal': 7.90,
    'canopy-view': 10.10,
    'rise': 13.00,
    'falls': 16.90,
    'lip': 23.80,
}

def ffmpeg(*args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)

def inline(path, mime, prefix=True):
    body = b64encode(path.read_bytes()).decode('ascii')
    return f'data:{mime};base64,{body}' if prefix else body

def main():
    if not Path('Sanara.mp4').exists() or not which('ffmpeg'):
        raise SystemExit('Run in the Sanara project folder with the MP4 and FFmpeg available.')
    if not all((work / (name + '.jpg')).is_file() for name in ('stone', 'canopy', 'lighting')):
        plates()
    preview = work / 'film.mp4'
    if not preview.exists():
        ffmpeg('-i', 'Sanara.mp4', '-vf', 'scale=1280:720:flags=lanczos,fps=30',
               '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
               '-maxrate', '5M', '-bufsize', '10M',
               '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', str(preview))
    for name, time in shots.items():
        dest = work / (name + '.jpg')
        if not dest.exists():
            ffmpeg('-ss', str(time), '-i', 'Sanara.mp4', '-frames:v', '1',
                   '-vf', 'scale=1600:900:flags=lanczos', '-q:v', '2', str(dest))
        with Image.open(dest) as image:
            assert image.size == (1600, 900), (dest, image.size)
    heights = [round(float(camera(t)[0][1]), 4) for t in np.linspace(0, 24, 481)]
    html = (src / 'guide.html').read_text(encoding='utf8')
    html = html.replace('@@PATH@@', json.dumps(heights, separators=(',', ':')))
    html = html.replace('@@FILM@@', inline(preview, 'video/mp4', prefix=False))
    for name in (*shots, 'stone', 'canopy', 'lighting'):
        encoded = inline(work / (name + '.jpg'), 'image/jpeg')
        html = html.replace('@' * 2 + name.upper() + '@' * 2, encoded)
    if '@@' in html:
        raise RuntimeError('Unresolved guide placeholder')
    out = Path('Inside Sanara.html')
    out.write_text(html, encoding='utf8', newline='\n')
    print(f'{out.name} · {out.stat().st_size:,} bytes')

if __name__ == '__main__':
    main()
