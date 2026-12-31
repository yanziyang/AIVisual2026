"""Rebuild the two movies and their offline guide. Run in studio with Python 3.14."""
from pathlib import Path
import os,subprocess,sys,hashlib
os.chdir(Path(__file__).resolve().parent)
assets=[
 ('station.glb','https://assets.science.nasa.gov/content/dam/science/cds/3d/resources/model/international-space-station-(iss)-(d)-(igoal)/International%20Space%20Station%20(ISS)%20(D)%20(IGOAL).glb','3b03742fb55f2a495c4a72aaa2cb175aaeff5ee38f4f42b95f92083e30a464ef'),
 ('cloudmap.jpg','https://www.solarsystemscope.com/textures/download/8k_earth_clouds.jpg','c792eca228989d36ebb45d3ea6ff1198be5e21a25d70d2fbcb2124ffd14ba7f5'),
 ('earth.jpg','https://www.solarsystemscope.com/textures/download/8k_earth_daymap.jpg','88ab060b6e7d241cfc590c69f528fab2b3247b738d40124cb590999a6fe44abc')]
def fetch():
 for name,url,digest in assets:
  path=Path(name)
  if not path.exists():
   partial=path.with_suffix('.part')
   subprocess.run(['curl.exe','-fsSL','--retry','2','-o',str(partial),url],check=True)
   if hashlib.sha256(partial.read_bytes()).hexdigest()!=digest:raise ValueError('Unexpected download for '+name)
   partial.rename(path)
  if hashlib.sha256(path.read_bytes()).hexdigest()!=digest:raise ValueError('Check asset version for '+name)
def run(name,*args):subprocess.run([sys.executable,name+'.py',*args],check=True)
if __name__=='__main__':
 fetch()
 if '--check-assets' in sys.argv:sys.exit()
 run('station','all')
 run('prep')
 run('paint')
 run('vehicle')
 run('pack')
 if '--guide-only' not in sys.argv:
  run('mix')
  run('jobs')
 run('cover','--width','2304','--out','poster','--test','1','--physical','--samples','13')
 subprocess.run(['ffmpeg','-v','error','-y','-i','poster-01.00.jpg','-vf','scale=864:-1','-q:v','3','p1.jpg'],check=True)
 run('build')
