"""Build the standalone Break North production guide from the completed master."""
import base64
import html
import json
from pathlib import Path
import subprocess
import sys

src = Path(__file__).resolve().parent
root = src.parent
work = Path(sys.argv[1] if len(sys.argv) > 1 else 'work').resolve()
master = root / 'Break North - F-15 Eagle.mp4'
reuse = '--reuse-media' in sys.argv[2:]

def run(*args):
    subprocess.run(['ffmpeg', '-hide_banner', '-v', 'error', '-y', *map(str,args)], check=True)

def base64_file(path):
    return base64.b64encode(path.read_bytes()).decode('ascii')

def still(name, time):
    jpg = work / (name + '.jpg')
    if not reuse or not jpg.exists():
        run('-ss', time, '-i', master, '-frames:v', 1, '-vf', 'scale=1600:-2:flags=lanczos', '-q:v', 2, jpg)
    return 'data:image/jpeg;base64,' + base64_file(jpg)

copy = work / 'screening.mp4'
if not reuse or not copy.exists():
    run('-i', master, '-vf','scale=1280:-2:flags=lanczos','-pix_fmt','yuv420p',
    '-c:v','libx264','-preset','medium','-crf',24,'-maxrate','4M','-bufsize','8M',
    '-c:a','aac','-b:a','128k','-movflags','+faststart',copy)
values = {
    'movie': base64_file(copy), 'hero': still('hero', 4.167),
    'mask': still('pilot', 5.75), 'climb': still('sun', 36.8),
    'fire': still('fire', 71.455), 'home': still('formation', 89.375)
}

def read(name):
    return (src / name).read_text(encoding='utf-8-sig')

models = sorted((work / 'cache').glob('eagle-*'),key=lambda file:file.stat().st_mtime)
if not models:
    raise FileNotFoundError('Render a shot first to create the exterior normal cache.')
normals = models[-1]
values['normals'] = base64_file(normals)
start = """window.KEEP=true;
const normalText=document.querySelector('#eagle-normals');
const readNormals=async key=>{
 if(key!==%s)return {ok:false};
 const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(normalText.textContent):Uint8Array.from(atob(normalText.textContent),c=>c.charCodeAt(0));
 normalText.remove();
 return {ok:true,arrayBuffer:async()=>bytes.buffer}
};
const nextTick=()=>new Promise(resolve=>setTimeout(resolve,0));
""" % json.dumps('/cache/'+normals.name)
gl = read('02-gl.js').replace(
    'antialias: false, alpha: false, depth: false, powerPreference:',
    'antialias: true, alpha: true, depth: true, preserveDrawingBuffer:true, powerPreference:'
).replace("gl.getExtension('EXT_color_buffer_float');", """if(!gl){
 document.querySelector('#model-info').textContent='WebGL 2 unavailable. The airframe still is shown.';
 throw Error('WebGL 2 is unavailable');
}
gl.getExtension('EXT_color_buffer_float');""")
mesh = read('03-build.js').replace('await fetch(key);','await readNormals(key);').replace(
    "if (keep) await fetch(key, { method: 'POST', body: new Float32Array(N) });", ''
)
values['studio']='\n'.join([start,read('01-math.js'),gl,mesh,read('04-eagle.js'),read('07-paint.js'),read('studio.js')])
def row(shot):
    m,s=divmod(shot['start'],60)
    stamp=f'{int(m):02d}:{s:04.1f}'
    light={'polar':'Fjord','day':'Daylight','gold':'Sunset'}[shot['light']]
    fields=(stamp, shot['id'], shot['n'], shot['samples'], light)
    return '<tr>'+''.join('<td>'+html.escape(str(value))+'</td>' for value in fields)+'</tr>'
events = json.loads((work / 'events.json').read_text())
values['shots'] = '\n'.join(map(row,events['shots']))
page = read('guide.in')
for name, data in values.items():
    if '@@'+name+'@@' not in page:
        raise ValueError(f'Missing template placeholder for {name}')
    page=page.replace('@@'+name+'@@',data)
target = root / 'Implementation.html'
target.write_text(page,encoding='utf-8')
print(f'{target.name} / {target.stat().st_size / 1e6:.1f} MB')
