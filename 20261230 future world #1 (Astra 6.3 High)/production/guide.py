"""Build a single-file production journal. No server is required to use it."""
import sys,os,base64,re,subprocess
from route import cuts
from pathlib import Path
from PIL import Image
from io import BytesIO
os.chdir(Path(__file__).parent)
def b64(data):return base64.b64encode(data).decode()
def still(k,w=None):
    file=Path('plates',k+'.webp')
    if w:
        out=BytesIO()
        im=Image.open(file);im.thumbnail((w,w));im.save(out,'WEBP',quality=86);data=out.getvalue()
    else:data=file.read_bytes()
    return 'data:image/webp;base64,'+b64(data)
def clock(t):return '%02d:%02d'%divmod(t,60)
source=Path('guide.html').read_text(encoding='utf8')
cards=[(0,7,'Lift-off'),(10,24,'Neon canyon'),(26,28,'Lumen'),(34,36,'Cooling towers'),(42,46,'Harbor'),(56,57,'Launch tube'),(62,67,'Upper city'),(86,88,'First light')]
chapters=''
for t,idx,name in cards:
    key='light'+str(idx)
    if not Path('plates',key+'.webp').exists():
        frame=subprocess.check_output(['ffmpeg','-v','error','-ss','3','-i','film/v1260.mp4','-frames:v','1','-vf','scale=960:540','-f','image2pipe','-vcodec','png','-'])
        Image.open(BytesIO(frame)).save('plates/'+key+'.webp',quality=94)
    chapters+=f'<button class="chapter" data-time="{t}" onclick="playAt({t})"><img src="{still(key,512)}" alt=""><span>{clock(t)}</span>{name}</button>'
settings=[(0,34,'Hangar, canyon and plaza',64),(34,56,'Cooling stacks and harbor',48),(56,62,'Launch tube',64),(62,83,'Upper city and approach',28),(83,86,'Sky gate',48),(86,90,'Final flight',32)]
rows=''.join(f'<tr><td>{clock(a)}–{clock(b)}</td><td>{name}</td><td>{n}</td></tr>' for a,b,name,n in settings)
shotNames=['Tail light ignition','Turbine spin-up','Hangar lift-off','Drop into the canyon','Side tracking','Roof camera','Wet viaduct','Plaza approach','Lumen waves','Over the stacks','Reverse tracking','Harbor descent','Below the liner','Skimming the water','Thrust build-up','Launch tube','Cloud break','Upper city','Orbiting the car','Over the skybridges','Gate approach','Inside the gate','First light']
assert len(shotNames)==len(cuts)-1
shots=''.join(f'<tr><td>{i+1:02d}</td><td><button onclick="playAt({a})">▷ &nbsp; {name}</button></td><td>{clock(a)}–{clock(b)}</td><td>{30*(b-a)}</td></tr>' for i,(name,a,b) in enumerate(zip(shotNames,cuts,cuts[1:])))
html=source.replace('@shots@',shots).replace('@chapters@',chapters).replace('@rows@',rows).replace('@viewer@',Path('viewer.js').read_text(encoding='utf8'))
html=re.sub('@((?:clay|light)[0-9]+)@',lambda m:still(m[1]),html)
html=html.replace('@shell@',b64(Path('plates/body.gz').read_bytes()))
test='--test' in sys.argv
preview=Path('sample.mp4' if test else 'preview.mp4')
html=html.replace('@video@',b64(preview.read_bytes()))
path=Path('review/index.html' if test else '../Night Ascent - Inside the Film.html')
path.write_text(html,encoding='utf8')
print(path,path.stat().st_size)
