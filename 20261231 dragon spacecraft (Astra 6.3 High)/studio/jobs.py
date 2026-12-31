# Pausable render queue. Every shot has an independent encoder and a validation pass.
import sys,os,subprocess,datetime,time
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
def say(*x):print(datetime.datetime.now().isoformat(timespec='seconds'),*x,flush=True)
def run(a,**kw):return subprocess.run(a,check=True,**kw)
def frames(path):
 try:
  return int(run(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=nb_frames','-of','csv=p=0',str(path)],capture_output=True).stdout)
 except (ValueError,subprocess.CalledProcessError):return -1
def checked(p,n):
 if not p.exists() or frames(p)!=n:return False
 verify=subprocess.run(['ffmpeg','-hide_banner','-i',str(p),'-vf','scale=480:270,freezedetect=n=-54dB:d=0.22','-f','null','-'],capture_output=True)
 return not verify.returncode and b'freeze_start' not in verify.stderr
def make(short):
 name='orb' if short else 'cine'
 gates=[0,72,144,216,276,336] if short else [0,192,336,456,576,672,788,915,1152]
 manifest=[]
 for i,(first,end) in enumerate(zip(gates,gates[1:]),1):
  stem=name+'%02d'%i
  if short and i==1:stem='close01'
  path=Path(stem+'.mp4')
  manifest.append("file '"+path.name+"'")
  if checked(path,end-first):
   say('Verified',stem);continue
  for attempt in range(3):
   samples=31 if short else 41
   width=[3840 if short and i==1 else 2880,2560,1920][attempt]
   say('Rendering',stem,first,end,width,samples)
   with open(stem+'.log','w') as f:
    cmd=[sys.executable,'-u','render.py','--width',str(width),'--samples',str(samples),'--physical','--begin',str(first),'--end',str(end),'--out',stem]+(['--short'] if short else [])
    result=subprocess.run(cmd,stdout=f,stderr=subprocess.STDOUT)
   if result.returncode==0 and checked(path,end-first):break
   say('Retrying',stem,attempt);time.sleep(5)
  else:raise ValueError(stem)
  say('Verified',stem)
 out='close' if short else 'film'
 Path(name+'.txt').write_text('\n'.join(manifest)+'\n')
 run(['ffmpeg','-loglevel','error','-y','-f','concat','-safe','0','-i',name+'.txt','-c','copy',out+'.mp4'])
 assert frames(out+'.mp4')==gates[-1]
 say('Assembled',out)
 run([sys.executable,'master.py','short' if short else 'feature'])
if __name__=='__main__':
 make(True)
 make(False)
 say('Both complete')
