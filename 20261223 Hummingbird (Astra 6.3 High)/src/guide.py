"""Bundle the film, artwork, camera keys and readable source into a single HTML file."""
import base64, html, json, os, re, subprocess as sp
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1])
work=Path('work')
src=Path('src')
work.mkdir(exist_ok=True)
movie=next(Path('.').glob('*.mp4'))
if not (work/'guide10.50.jpg').exists():
    for frame in ['5.55','10.5','10.50','18.7','26.8']:
        env=os.environ.copy()
        env['FLIGHT_PIGMENT']='base' if frame=='10.50' else 'auto'
        sp.run(['dotnet','work/app/Flight.dll','1440','1','frames',frame],env=env,check=True)
        sp.run(['ffmpeg','-loglevel','error','-y','-i',f'work/f{frame}.ppm','-q:v','2',f'work/guide{frame}.jpg'],check=True)
proxy=work/'embedded.mp4'
if not proxy.exists() or proxy.stat().st_mtime<movie.stat().st_mtime:
    sp.run(['ffmpeg','-v','error','-y','-i',movie,'-vf','scale=960:540:flags=lanczos',
            '-c:v','libx264','-threads','4','-crf','23','-preset','veryfast','-g','45','-pix_fmt','yuv420p',
            '-c:a','aac','-b:a','128k','-movflags','+faststart',proxy],check=True)
def embed(path,mime='image/jpeg'):
    return 'data:'+mime+';base64,'+base64.b64encode(path.read_bytes()).decode()
def read(path):return path.read_text(encoding='utf-8-sig')
template=read(src/'guide.html')
for key,f in [('cover','26.8'),('garden','5.55'),('chase','18.7'),('base','10.50'),('violet','10.5')]:
    template=template.replace('@@'+key+'@@',embed(work/f'guide{f}.jpg'))
keys=read(src/'Camera.cs').split('track={')[1].split('};')[0]
track=[[float(x.strip('f ')) for x in row.split(',')] for row in re.findall(r'\[([^\]]+)\]',keys)]
assert len(track)==23
files=[src/name for name in ['Camera.cs','Garden.cs','Pigment.cs','Visitor.cs','Engine.cs','Film.cs','Flight.csproj','render.py']]
listing=''.join('<details><summary>'+p.as_posix()+'</summary><pre><code>'+html.escape(read(p))+'</code></pre></details>' for p in files)
template=template.replace('@@source@@',listing).replace('@@track@@',json.dumps(track)).replace('@@video@@',embed(proxy,'video/mp4'))
assert '@@' not in template
Path('Implementation.html').write_text(template,encoding='utf-8')
print('Built guide',len(template),'characters')
