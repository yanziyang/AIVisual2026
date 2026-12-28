import subprocess as sp
from pathlib import Path
import os,sys,json
os.chdir(Path(__file__).parent)
movie=Path('../Sundog - F-22 Raptor.mp4')
def run(*args):
    sp.run(['ffmpeg','-v','error','-y',*map(str,args)],check=True)
if __name__=='__main__':
    run('-i','part0.mp4','-i','mix.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','256k','-metadata','title=Sundog | F-22 Raptor','-movflags','+faststart',movie)
    streams=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',movie]))['streams']
    video,sound=streams
    assert (video['width'],video['height'],int(video['nb_frames']),video['r_frame_rate'])==(1920,1080,720,'30/1')
    assert sound['channels']==2 and sound['sample_rate']=='48000'
    assert all(abs(float(s['duration'])-24.)<.01 for s in streams)
    run('-xerror','-i',movie,'-f','null','-')
    print('Verified full decode, 720 frames, 1080p30, 24 s, stereo',movie.stat().st_size,flush=True)
    Path('review').mkdir(exist_ok=True)
    run('-i',movie,'-vf','fps=1,scale=384:-2,tile=4x6','-frames:v','1','-q:v','2','review/timeline.jpg')
    sp.run([sys.executable,'page.py'],check=True)
