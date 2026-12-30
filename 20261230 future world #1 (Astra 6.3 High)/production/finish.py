"""Resume the production queue. The renderer writes a temporary file per shot."""
import sys,time,subprocess,os
from pathlib import Path
from route import cuts
os.chdir(Path(__file__).parent)
def done(t):return Path(f'film/v{t*30:04d}.mp4').exists()
if '--follow' in sys.argv:
    while not done(30):
        if time.time()-Path('film0.log').stat().st_mtime>660:break
        time.sleep(20)
for a,b,n in [(0,34,64),(34,56,48),(56,62,64),(62,83,28),(83,86,48),(86,90,32)]:
    if all(done(t) for t in cuts if a<=t<b):continue
    cmd=[sys.executable,'-u','render.py','--w','1920','--spp',str(n),'--env','640','--out','film','--film','--span',str(a),str(b)]
    print(time.ctime(),a,b,n,flush=True)
    with open(f'film{a}.log','a') as log:
        subprocess.run(cmd,stdout=log,stderr=log,check=True)
print(time.ctime(),'all shots complete',flush=True)
