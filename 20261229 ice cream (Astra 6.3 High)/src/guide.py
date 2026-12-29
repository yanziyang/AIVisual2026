"""Assemble the standalone making-of page, including film, GLB and source archive."""
from pathlib import Path
import os,sys,subprocess as sp,base64,zipfile,io
from PIL import Image
os.chdir(Path(__file__).resolve().parents[1])
def b64(data):return base64.b64encode(data).decode('ascii')
def pic(path,width):
    f=io.BytesIO()
    im=Image.open(path).convert('RGB')
    im.thumbnail((width,width),Image.Resampling.LANCZOS)
    im.save(f,'JPEG',quality=91,optimize=True)
    return 'data:image/jpeg;base64,'+b64(f.getvalue())
def snapshot(n,size):
    folder='developed' if Path(f'work/developed/{n:04}.png').exists() else 'frames'
    return pic(f'work/{folder}/{n:04}.png',size)
def build(draft=False):
    if not Path('work/clay13.35.png').is_file():
        sp.run([sys.executable,'src/film.py','-m','3','-o','clay','-n','64','-t','13.35','-w','1088'],check=True)
    archive=io.BytesIO()
    with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as z:
        for src in sorted(Path('src').iterdir()):
            if src.is_file() and src.suffix in ('.py','.frag','.vert','.txt','.html','.js'):
                z.write(src,src.as_posix())
    if not draft:
        sp.run(['ffmpeg','-v','error','-y','-i','The Pour.mp4','-vf','fps=30,scale=1280:720:flags=lanczos',
                '-c:v','libx264','-crf','19','-preset','medium','-c:a','aac','-b:a','160k','-movflags','+faststart','work/preview.mp4'],check=True)
    story=[
        (0,'A fine thread','The opening view places the paddle above the pan. A narrow line crosses the top fold.'),
        (170,'The push in','As the camera approaches, the focus moves past the front edge to the back of the scoop.'),
        (295,'A thicker pass','The chocolate spreads along a crease. A broad reflection traces the turn over the lip.'),
        (540,'Across the lens','The paddle passes close to the camera, briefly obscuring the point of contact.'),
        (801,'A coil forms','Quick reversals lay the fresh strand across the previous pass. The new loops stack up.'),
        (959,'The pullback','The camera lifts to show the full path of the pour as the last thread narrows.')]
    cards=[]
    for n,title,desc in story:
        cards.append(f'<article><button data-time="{n/60:.5f}"><img src="{snapshot(n,736)}" alt=""><span class="clock">▶ &nbsp; {n//60:02}.{int((n%60)/60*100):02} s</span><h3>{title}</h3></button><p>{desc}</p></article>')
    content=dict(POSTER=snapshot(801,1680),STORY=''.join(cards),CLAY=pic('work/clay13.35.png',1016),BEAUTY=snapshot(801,1016),
        JS=Path('src/viewer.js').read_text(encoding='utf-8'),CODE=b64(archive.getvalue()),
        MESH=b64(Path('Gelato.glb').read_bytes()),PREVIEW='' if draft else b64(Path('work/preview.mp4').read_bytes()))
    page=Path('src/guide.html').read_text(encoding='utf-8')
    for key,value in content.items():page=page.replace('@@'+key+'@@',value)
    path=Path('work/draft.html' if draft else 'Implementation.html')
    path.write_text(page,encoding='utf-8')
    print(path,path.stat().st_size)
if __name__=='__main__':build('--draft' in sys.argv)
