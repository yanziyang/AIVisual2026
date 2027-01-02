"""Render the True North camera move. Run from the project root with Python 3 and FFmpeg."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import os
from subprocess import run
import time

os.chdir(Path(__file__).resolve().parents[1])
work = Path('work')
work.mkdir(exist_ok=True)
samples = 20
fps = 24
score = next(Path('assets').glob('music-18s-*.wav'))
start = time.monotonic()


def render(i):
    target = work / f'f{i:04}.ppm'
    if not target.exists() or target.stat().st_size != 6220817:
        temp = target.with_suffix('.tmp')
        run([work / 'north.exe', '1920', str((i + .5) / fps), temp, str(samples)], check=True)
        assert temp.stat().st_size == 6220817
        temp.replace(target)
    print(i, round(time.monotonic() - start), flush=True)


# Review evenly spaced frames early, then fill the gaps.
order = [i for j in range(24) for i in range(j, 432, 24)]
with ThreadPoolExecutor(4) as pool:
    list(pool.map(render, order))

run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-framerate', str(fps),
     '-i', 'work/f%04d.ppm', '-i', score, '-vf',
     'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
     '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
     '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-c:a', 'aac',
     '-b:a', '256k', '-af', 'afade=t=out:st=17.6:d=0.4',
     '-movflags', '+faststart', '-metadata', 'title=True North', 'True North.mp4'], check=True)
print('Finished', time.monotonic() - start)
