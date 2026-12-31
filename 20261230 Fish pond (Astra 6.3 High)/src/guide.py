"""Pack a self-contained film companion. The browser needs no server or external files."""
import base64,io,json,re,sys
from pathlib import Path
from PIL import Image
from life import clock
root=Path('src')
draft='--draft' in sys.argv
def url(data,mime='image/jpeg'):
    return 'data:'+mime+';base64,'+base64.b64encode(data).decode('ascii')
def jpg(frame,w=960,q=90):
    f=Path('work/cut/%04d.png'%frame)
    if draft and not f.exists():f=Path('work/frames/0026.png')
    im=Image.open(f).convert('RGB')
    im.thumbnail((w,round(w*9/16)),Image.Resampling.LANCZOS)
    dst=io.BytesIO()
    im.save(dst,format='JPEG',quality=q,optimize=True)
    return url(dst.getvalue())
def study(name):
    return url((Path('work/studies')/(name+'.jpg')).read_bytes())
def js(data):
    return json.dumps(data,ensure_ascii=False).replace('<','\\u003c')
shots=[('The basin',0,31),('The spout',6,218),('Free fall',10.5,277),('Impact',13,334),('Underwater',17.5,526),('Koi',25.5,630),('Maple',32,796),('Blue wings',38,958),('Dusk',43,1112)]
chapters=[[name,t,jpg(i,340,85)] for name,t,i in shots]
splash=[]
for i in range(312,420,3):
    t=(i+.5)/24
    splash.append([jpg(i,800,84),f'{t:.2f} s  /  +{round((clock(t)-7.45)*1000)} ms'])
passes=[['Final frame',jpg(627,1536,94),'Frame 627 at 26.15 s. Reflections, refraction, depth of field and the final color grade combine in the finished shot.'],
        ['Wireframe',study('wire'),'The gold lines follow the fish meshes. Each fin has its own surface. The stone bed uses more triangles on the larger rocks.'],
        ['Normals',study('normals'),'Each color encodes the orientation of a surface. Smooth gradients across the fish show how their curved bodies catch the light.'],
        ['Before water',study('bed'),'The lit garden and fish before the surface pass. The underwater geometry already has an apparent-depth adjustment.']]
files={f:(root/f).read_text(encoding='utf8') for f in ['common.glsl','water.vert','water.frag','garden.py','shape.py','life.py','dragon.py','shot.py','model.vert','model.frag','grade.frag','full.vert','pollen.vert','pollen.frag','render.py','film.py','macro.py','autumn.py','rim.py','splash.py','crest.glsl','dive.py','underwater.frag','rays.frag','mix.py','studies.py','encode.py','audit.py','requirements.txt']}
data=dict(CHAPTERS=js(chapters),SPLASH=js(splash),PASSES=js(passes),CODE=js(files),
          HERO=jpg(28,1920,94),GLASS=jpg(279),SURFACE=jpg(395),FISH=jpg(686),DIVE=jpg(535,1200),WINGS=jpg(958),DUSK=jpg(1113),
          VIDEO=url(Path('work/draft.mp4' if draft else 'work/watch.mp4').read_bytes(),'video/mp4'))
template=(root/'guide.template').read_text(encoding='utf8')
html=re.sub('@@([A-Z]+)@@',lambda m:data[m[1]],template)
target=Path('work/draft.html' if draft else 'Implementation.html')
target.write_text(html,encoding='utf8')
print(target,target.stat().st_size)
