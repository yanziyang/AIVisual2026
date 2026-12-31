"""Publish a single offline HTML with WebGL geometry, film chapters and embedded videos."""
import os,base64,subprocess,re
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
def encoded(p):return base64.b64encode(Path(p).read_bytes()).decode('ascii')
def ff(*cmd):
 subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y',*map(str,cmd)],check=True)
def still(p,t,width,name):
 target=Path(name+'.jpg')
 ff('-ss',t,'-i',p,'-frames:v',1,'-vf','scale=%d:-2:flags=lanczos'%width,'-q:v','2',target)
 return encoded(target)
def compact(path,out):
 if not Path(out).exists() or Path(path).stat().st_mtime>Path(out).stat().st_mtime:
  ff('-i',path,'-map','0:v','-map','0:a?','-vf','scale=1280:720:flags=lanczos','-c:v','libx264','-preset','medium','-threads','3','-crf','19','-c:a','aac','-b:a','160k','-movflags','+faststart',out)
 return encoded(out)
long=Path('../Soft Capture.mp4')
short=Path('../Soft Capture - 14s.mp4')
page=Path('index.in.html').read_text(encoding='utf8')
chapters=''
for idx,(start,t,label) in enumerate([(0,3.86,'First light'),(8,12.6,'Station ahead'),(14,15.5,'Along the hull'),(19,21.2,'Closing distance'),(24,25.38,'On axis'),(28,30.3,'The last metre'),(788/24,33.92,'Soft capture'),(915/24,46.37,'Joined in orbit')]):
 image=still(long,t,608,'shot'+str(idx))
 chapters+=f'<button data-play="{start}" aria-label="Play from {label}"><div class="thumb"><img alt="" src="data:image/jpeg;base64,{image}"><span class="stamp">00:{int(start):02d}.{int(round(start%1*100)):02d}</span></div><div class="label">{label}</div></button>'
backup=still(long,28.1,1440,'side')
front=still(short,4.6,1152,'front')
wide=still(long,46.36,1152,'wide')
rings=still(long,33.46,1152,'rings')
renderer='The long cut combines 41 samples per frame and the short cut combines 31. The opening of the short cut uses a 3840 × 2160 buffer. Most shots use 2880 × 1620, with smaller buffers for retries on integrated graphics.'
replace={'EXPLORER':Path('explorer.js').read_text(encoding='utf8'),'CHAPTERS':chapters,'RENDER':renderer,'PAINT':encoded('hull.png'),'MESH':encoded('ship.gz'),'POSTER':encoded('poster-01.00.jpg'),'SMALLPOSTER':encoded('p1.jpg'),'FRONT':front,'WIDE':wide,'RINGS':rings,'BACKUP':backup,'SHORT':compact(short,'web-short.mp4'),'FULL':compact(long,'web-film.mp4')}
for key,value in replace.items():page=page.replace('@@'+key+'@@',value)
assert not re.findall(r'@@[A-Z]+@@',page)
target=Path('../Soft Capture - Making Of.html')
target.write_text(page,encoding='utf8')
print('Built',target,target.stat().st_size)
