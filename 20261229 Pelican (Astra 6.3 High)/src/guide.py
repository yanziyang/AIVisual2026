"""Build a single offline HTML file from the master and the actual model."""
from pathlib import Path
from PIL import Image
import base64,json,io,sys,re
from rigdata import export
src=Path('src')
data=[
 [0,'The chainset','A low tracking camera moves past the crank as the foot comes down. The reflected light along the rim helps the eye follow the spinning wheel.',25],
 [54,'Meet the rider','The camera swings from behind the saddle to the front wheel. It holds the entire bicycle in view while the lamp posts and flowers slide past at different speeds.',107],
 [170,'First sight','The camera comes up to eye level. A blue butterfly crosses the warm colors of the bill, and the rider turns to follow it.',211],
 [246,'The chase','A low camera runs just ahead of the bicycle. The decreasing distance and tilted horizon make the acceleration easier to feel.',284],
 [324,'End of the pier','The camera rises behind the saddle. The rail ends, the wooden deck narrows in perspective and open water fills the frame.',386],
 [394,'Lift','The camera travels around the front as the bicycle clears the ramp. Forward motion slows, giving the wings time to unfold on the orchestral swell.',478],
 [498,'Across the gap','A wide side view brings the lighthouse and the landing platform into the same composition. The bicycle crosses a gap of about 25 scene units.',524],
 [558,'Touchdown','The camera drops to wheel height. The front and rear tires meet the slope in succession, and the rider dips on the saddle.',589],
 [618,'A passenger','The close camera holds on the bill. The butterfly settles for a moment while the pelican blinks twice and tips its head.',673],
 [702,'The wave','The camera pulls back as one wing lifts off the grip. A flock of butterflies rises from both edges of the pier before the picture fades.',740]]
def b64(blob):
    return base64.b64encode(blob).decode('ascii')
draft='--proof' in sys.argv
def pic(i,w):
    dirs=['frames'] if not draft else ['frames','proof','last','fine','review']
    p=next((Path('work')/d/f'{i:04}.png' for d in dirs if (Path('work')/d/f'{i:04}.png').exists()),None)
    if not p and draft:p=Path('work/check')/f'{i//4*4:04}.png'
    im=Image.open(p).convert('RGB')
    if im.width>w:im=im.resize((w,w*9//16),Image.Resampling.LANCZOS)
    buf=io.BytesIO()
    im.save(buf,'JPEG',quality=92,optimize=True,subsampling=0)
    return 'data:image/jpeg;base64,'+b64(buf.getvalue())
if not Path('work/model.gz').exists():export()
page=(src/'guide.template').read_text('utf-8')
shots=[]
for k,(f,name,t,i) in enumerate(data):
    shots.append(f'<button class="shot"><img src="{pic(i,480)}" alt=""><span class="time">{k+1:02} &nbsp; 00:{f//24:02}:{f%24:02}</span><b>{name}</b></button>')
D={'shots':''.join(shots),'data':json.dumps(data),'poster':pic(107,1920),'face':pic(673,1280),'water':pic(386,1280),'fly':pic(478,1280),'land':pic(589,1280),'model':b64(Path('work/model.gz').read_bytes()),'js':(src/'turntable.js').read_text('utf-8'),'samples':'256 samples per frame for the main ride, 384 for the opening and finale, and 512 for the two butterfly close-ups.'}
D['video']='data:video/mp4;base64,'+b64(Path('work/sample.mp4' if draft else 'Tailwind.mp4').read_bytes())
out=Path('work/preview.html' if draft else 'Implementation.html')
out.write_text(re.sub(r'@@(\w+)@@',lambda m:D[m[1]],page),encoding='utf-8')
print(out,out.stat().st_size)

