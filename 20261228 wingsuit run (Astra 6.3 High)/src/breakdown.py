from pathlib import Path
import sys,os,runpy,base64,json,zipfile,io,html,subprocess
src=Path(__file__).resolve().parent
os.chdir(src)
sys.path.insert(0,'lib')
from camera import *
from PIL import Image
from scipy.io import wavfile
work=Path('review')
work.mkdir(exist_ok=True)
movie=Path('../Wingsuit Run.mp4')
def still(t,width=1280):
    return subprocess.check_output(['ffmpeg','-loglevel','error','-ss',str(t),'-i',str(movie),'-vf',f'scale={width}:-2','-frames:v','1','-q:v','2','-f','image2pipe','-vcodec','mjpeg','-'])
def data(x):return base64.b64encode(x).decode()
def jpeg(x):return 'data:image/jpeg;base64,'+data(x)
def passes():
    sys.argv=['render.py','1280','test']
    g=runpy.run_path('render.py')
    get=lambda key:g[key]
    t=6.8
    k=frame(t);old=frame(t-1/60)
    k.update(old=old['vp'],oldRot=old['rot'],oldTarget=old['target'],sun=get('sun'),light=get('light'))
    ctx=get('ctx')
    def save(fbo,name):
        pixels=fbo.read(components=3)
        Image.frombytes('RGB',fbo.size,pixels).transpose(Image.Transpose.FLIP_TOP_BOTTOM).save(work/(name+'.jpg'),quality=93)
    s=get('scene')
    s.use();s.clear()
    ctx.disable(get('gl').DEPTH_TEST)
    get('day').use(0)
    get('sky')(plate=0,**k)
    save(s,'plate')
    ctx.enable(get('gl').DEPTH_TEST)
    get('setvars')(get('prog'),rock=1,shadow=2,**k)
    get('geo').render()
    save(s,'stone')
    get('render')(t)
    save(s,'suit')
    save(get('cfbo'),'mist')
    (work/'graded.jpg').write_bytes(still(t))
if not (work/'graded.jpg').exists():passes()
samples=[]
for i in range(601):
    t=i/30
    a=frame(t)
    pilot=bank(t)+.032*sin(t*8)+.012*sin(t*21)
    samples.append([round(float(j),3) for j in (pilot*180/pi,-a['tilt']/1.52*180/pi,dist(t),-Y(t))])
_,mix=wavfile.read('mix.wav')
wave=np.mean((mix.astype(float)/32768).reshape(500,-1)**2,axis=1)**.5
wave=(wave/wave.max()*48).round().astype(int).tolist()
files=['scene.py','camera.py','render.py','rock.frag','pilot.frag','sky.frag','cloud.frag','blend.frag','post.frag','mix.py','export.py','verify.py','requirements.txt']
sources={f:Path(f).read_text(encoding='utf-8') for f in files}
archive=io.BytesIO()
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=3) as z:
    for f in files+['rock.png','sky.png','valley.png','music-20s-05608f266346.wav','music-20s-45417c17d0ac.wav']:
        z.write(f,'src/'+f)
    z.writestr('README.txt',"""WINGSUIT RUN / Render package
Tested on Windows with Python 3.14, FFmpeg and FFprobe on PATH and a GPU supporting OpenGL 3.3.
Extract into a fresh directory. From that directory run

python -m pip install -r src/requirements.txt --target src/lib
python src/export.py
python src/verify.py

The exporter replaces Wingsuit Run.mp4 in the extraction directory.
The verification script creates src/review/sequence.jpg and prints frame and audio statistics.
The renderer uses a generated sky, valley and cliff texture, a generated instrumental score and a separate wind track. All five inputs are included.
""")
doc=Path('breakdown.template').read_text(encoding='utf-8')
fields={'POSTER':jpeg(still(6.8,1600)),'PASSES':json.dumps([jpeg((work/(n+'.jpg')).read_bytes()) for n in ('plate','stone','suit','mist','graded')]),'SAMPLES':json.dumps(samples),'SOURCES':json.dumps(sources).replace('<','\\u003c'),'WAVE':json.dumps(wave),'SIZE':f'{len(archive.getvalue())/1e6:.1f}','ZIP':data(archive.getvalue()),'MOVIE':data(movie.read_bytes())}
for i,t in enumerate((3.8,7.5,12.43,15.65)):
    fields['SHOT'+str(i)]=jpeg(still(t,512))
for key,value in fields.items():
    doc=doc.replace('@@'+key+'@@',value)
assert '@@' not in doc
Path('../Implementation.html').write_text(doc,encoding='utf-8')
print(len(doc))
