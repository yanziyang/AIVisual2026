from pathlib import Path
import base64, io, json,sys,os
from PIL import Image
os.chdir(Path(__file__).resolve().parent.parent)
preview='--preview' in sys.argv
html=Path('src/guide.html').read_text(encoding='utf-8')
def url(kind,data):return 'data:'+kind+';base64,'+base64.b64encode(data).decode()
def shot(t,w):
    idx=int(t*24)
    file=Path(f'work/frames/{idx:04d}.png')
    if not file.exists() and preview:file=Path(f'work/t{t:.2f}.jpg')
    im=Image.open(file).convert('RGB')
    im.thumbnail((w,w),Image.Resampling.LANCZOS)
    stream=io.BytesIO();im.save(stream,'JPEG',quality=93,subsampling=0,optimize=True)
    return url('image/jpeg',stream.getvalue())
for key,t,w in [('cover',21.81,1920),('city',6.55,580),('field',14.05,580),('splash',22.53,580),('flower',33.32,580),('drop',19.17,850),('crown',21.81,850),('spray',23.65,850),('grass',12.33,1400)]:
    html=html.replace('@'+key+'@',shot(t,w))
studies=['1-0','2-0']+[f'3-{i}' for i in range(24)]
data=[url('image/webp',Path(f'work/study{i}.webp').read_bytes()) for i in studies]+[shot(16.10,1350)]
html=html.replace('@frames@',json.dumps(data))
mp4=Path('work/preview.mp4' if preview else 'Bee - The Golden Mile.mp4')
html=html.replace('@movie@',url('video/mp4',mp4.read_bytes()))
output=Path('work/guide-preview.html' if preview else 'Implementation.html')
output.write_text(html,encoding='utf8')
print(output,output.stat().st_size)
