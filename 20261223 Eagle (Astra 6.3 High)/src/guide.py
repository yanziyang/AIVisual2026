"""Bundle the production notes, screen captures, code and viewing copy into one HTML file."""
import base64, html, subprocess
from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parent.parent)
work=Path('work')
work.mkdir(exist_ok=True)
def media(file,mime):
    return 'data:'+mime+';base64,'+base64.b64encode(file.read_bytes()).decode('ascii')
def encode(*args):
    subprocess.run(['ffmpeg','-v','error','-y',*args],check=True)
source=Path('src/guide.html').read_text(encoding='utf8')
for name,t in [('poster',.3),('ridge',2.2),('dive',9.3),('water',14),('climb',22.2)]:
    shot=work/(name+'.jpg')
    encode('-ss',str(t),'-i','Eagle.mp4','-vf','scale=1152:648','-frames:v','1','-q:v','2',str(shot))
    source=source.replace('@'+name+'@',media(shot,'image/jpeg'))
code=''
for name in ['src/Camera.cs','src/Birds.cs','src/Valley.cs','src/Stones.cs','src/Light.cs','src/Flight.csproj','Render.ps1']:
    code+='<details><summary>'+name+'</summary><pre tabindex="0">'+html.escape(Path(name).read_text(encoding='utf8'))+'</pre></details>'
source=source.replace('@source@',code)
encode('-i','Eagle.mp4','-vf','scale=960:540:flags=lanczos','-c:v','libx264','-preset','veryfast','-crf','22','-g','30','-movflags','+faststart','-c:a','aac','-b:a','160k','work/preview.mp4')
Path('Implementation.html').write_text(source.replace('@film@',media(work/'preview.mp4','video/mp4')),encoding='utf8')
print('HTML bytes',Path('Implementation.html').stat().st_size)
