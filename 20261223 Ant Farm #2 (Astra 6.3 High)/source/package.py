import subprocess, base64, html
from pathlib import Path
root=Path('source')
master='Below the Moss.mp4'
page=(root/'guide.html').read_text(encoding='utf-8')
def encode(b):
    return base64.b64encode(b).decode('ascii')
def still(sec,w):
    jpg=subprocess.check_output(['ffmpeg','-loglevel','error','-ss',str(sec),'-i',master,'-frames:v','1','-vf',f'scale={w}:-1:flags=lanczos','-q:v','2','-c:v','mjpeg','-f','image2pipe','-'])
    return 'data:image/jpeg;base64,'+encode(jpg)
cuts=[(0,5.5,0.62,'Across the bark'),(5.5,10.5,6.5,'The entrance'),(10.5,16.5,13.4,'The nursery'),(16.5,21,19.84,'The whole colony')]
buttons=''
for a,b,sec,title in cuts:
    buttons+=f'<button data-start="{a}" data-end="{b}"><img src="{still(sec,464)}" alt=""><time>00:{a:04.1f}</time><strong>{title}</strong></button>'
page=page.replace('@SHOTS@',buttons)
for tag,sec,width in [('POSTER',.57,1440),('ANT',4.85,864),('NEST',9.98,864),('BROOD',13.62,864)]:
    page=page.replace('@'+tag+'@',still(sec,width))
sources=''
for title,filename in [('C# renderer','Film.cs'),('Python audio synthesis','soundtrack.py'),('Habitat image prompts','Plates.txt'),('Build commands','build.ps1')]:
    body=html.escape((root/filename).read_text(encoding='utf-8'))
    sources+=f'<details><summary>{title}</summary><pre>{body}</pre></details>'
page=page.replace('@SOURCES@',sources).replace('@MOVIE@',encode(Path('work/viewer.mp4').read_bytes()))
out=Path('Below the Moss.html')
out.write_text(page,encoding='utf-8')
print(out,out.stat().st_size)
