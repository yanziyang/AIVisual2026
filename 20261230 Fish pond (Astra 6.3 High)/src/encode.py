"""Encode the 1080p master and a small self-contained viewing copy."""
import subprocess as sp,json
from pathlib import Path
TITLE='A Garden in a Drop'
def run(*args):
    sp.run(['ffmpeg','-hide_banner','-loglevel','error','-y',*args],check=True)
def sequence():
    for i in range(960):
        if i==420:
            for j in range(192):yield Path(f'work/dive/{j:04d}.png')
        folder='rim' if i<144 or i>=840 else 'macro' if 144<=i<312 else 'splash' if 312<=i<420 else 'leaf' if 576<=i<720 else 'frames'
        yield Path(f'work/{folder}/{i:04d}.png')
def encode():
    ordered=Path('work/cut')
    import os,shutil
    ordered.mkdir(exist_ok=True)
    for i,f in enumerate(sequence()):
        assert f.is_file(),f
        dest=ordered/f'{i:04d}.png'
        if dest.exists() and dest.samefile(f):continue
        if dest.exists():dest.unlink()
        try:os.link(f,dest)
        except OSError:shutil.copyfile(f,dest)
    assert i==1151
    master=Path(TITLE+'.mp4')
    ready=Path('work/release.mp4')
    fmt=['-pix_fmt','yuv420p','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','-metadata','title='+TITLE]
    run('-framerate','24','-i','work/cut/%04d.png','-i','work/mix.wav','-vf','scale=1920:1080:out_color_matrix=bt709:out_range=tv,format=yuv420p',
        '-c:v','libx264','-preset','slow','-crf','14','-g','48','-c:a','aac','-b:a','256k',*fmt,str(ready))
    info=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(ready)]))
    v,a=info['streams']
    print(v['width'],v['height'],v['nb_frames'],v['avg_frame_rate'],a['codec_name'],a['duration'])
    assert (v['width'],v['height'],int(v['nb_frames']))==(1920,1080,1152)
    assert a['codec_name']=='aac' and abs(float(a['duration'])-48)<.05
    ready.replace(master)
    run('-i',str(master),'-vf','scale=1280:720:flags=lanczos','-c:v','libx264','-preset','medium','-crf','22','-g','24','-c:a','aac','-b:a','160k',*fmt,'work/watch.mp4')
if __name__=='__main__':encode()
