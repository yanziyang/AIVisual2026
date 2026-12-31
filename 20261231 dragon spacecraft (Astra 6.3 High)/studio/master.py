"""Package either cut and check duration, colour, frame count, and decoding."""
from pathlib import Path
import json,sys,subprocess,os
os.chdir(Path(__file__).resolve().parent)
def run(*s):
 return subprocess.run(list(map(str,s)),check=True,capture_output=True).stdout
def export(short):
 name,track,out,dur=('close','short','Soft Capture - 14s',14) if short else ('film','feature','Soft Capture',48)
 target=Path('..')/(out+'.mp4')
 run('ffmpeg','-v','error','-y','-i',name+'.mp4','-i',track+'-mix.wav','-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','320k','-ar','48000','-movflags','+faststart','-metadata','title='+out+' | Crew Dragon & the International Space Station','-metadata','comment=Original 3D animation. ISS geometry NASA/JSC/IGOAL. Earth maps adapted from Solar System Scope, https://www.solarsystemscope.com/textures/ (CC BY 4.0).',target)
 m=json.loads(run('ffprobe','-v','error','-print_format','json','-show_streams','-show_format',target))
 v,a=m['streams']
 assert v['width']==1920 and v['height']==1080 and v['pix_fmt']=='yuv420p' and v['color_space']=='bt709'
 assert int(v['nb_frames'])==24*dur and v['r_frame_rate']=='24/1'
 assert a['channels']==2 and int(a['sample_rate'])==48000
 assert max(abs(float(s['duration'])-dur) for s in (v,a))<.01
 run('ffmpeg','-v','error','-xerror','-i',target,'-f','null','-')
 print(target,target.stat().st_size, v['nb_frames'],a['duration'],'verified',flush=True)
 Path(name+'-verified.json').write_text(json.dumps(m,indent=2))
if __name__=='__main__':
 for mode in sys.argv[1:]:export(mode=='short')
