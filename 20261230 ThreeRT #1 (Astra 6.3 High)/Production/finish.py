"""Join only complete segments. Make a silent check during rendering with --check."""
import subprocess as sp, json, sys, pathlib, time
from pathlib import Path
def probe(p):
 return json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(p)]))
def run(*args):
 sp.run(['ffmpeg','-loglevel','error','-nostdin','-y',*map(str,args)],check=True)
def parts():
 for s,e in zip([0,7,14,24,32,40,51],[7,14,24,32,40,51,60]):
  for i in range(60*s,60*e,240):
   yield i,min(60*e-i,240),Path('shots/take%04d.mp4'%i)
def verify(p,count):
 v=probe(p)['streams'][0]
 assert [v['width'],v['height'],v['r_frame_rate'],int(v['nb_frames']),v['pix_fmt'],v['color_space']]==[1920,1080,'60/1',count,'yuv420p','bt709'],(p,v)
def join():
 checklist=list(parts())
 for i,n,p in checklist: verify(p,n)
 Path('shots/list.txt').write_text(''.join("file '"+p.name+"'\n" for i,n,p in checklist))
 out='../Evenfall.mp4'
 run('-f','concat','-safe','0','-i','shots/list.txt','-i','mix.wav','-map','0:v','-map','1:a','-c:v','copy','-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','aac','-b:a','256k','-metadata','title=Evenfall','-metadata','comment=A ThreeRT landscape study','-movflags','+faststart',out)
 verify(out,3600)
 props=probe(out)
 assert abs(float(props['format']['duration'])-60)<.01
 assert props['streams'][1]['codec_name']=='aac' and props['streams'][1]['channels']==2
 print('Full HD master',props['format']['duration'],props['format']['size'],flush=True)
 run('-i',out,'-vf','fps=30,scale=1280:720:flags=lanczos:out_color_matrix=bt709','-c:v','libx264','-crf','21','-threads','4','-preset','fast','-c:a','aac','-b:a','160k','-movflags','+faststart','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','screening.mp4')
 sp.run(['python','book.py'],check=True)
if __name__=='__main__':
 if '--check' in sys.argv:
  total=0
  for i,n,p in parts():
   if not p.exists() or p.stat().st_size<1024:break
   try:verify(p,n)
   except (sp.CalledProcessError, AssertionError):break
   total+=n
  print(total,'complete frames. Next segment starts at',total/60)
 else:join()

