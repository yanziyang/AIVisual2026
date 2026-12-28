from finish import *
import base64,html,wave
import numpy as np
shots=[
('First light',0,1.89,'The camera opens ahead of the Raptor, slows as the jet banks, then slips behind the twin exhausts. A long lens at the start gives way to a wider view during the pass.'),
('The other jet',3.5,4.49,'A cut to the mountain view introduces a fictional fighter. The single fin, swept delta wing and red tips keep its silhouette distinct through the roll.'),
('In pursuit',5.5,7.65,'The camera follows both fighters in one perspective projection. The distant jet crosses above the Raptor’s outward-canted fins so it stays visible as the gap closes.'),
('Separation',8.5,9.88,'The camera drops below the fuselage. The missile separates first, then its exhaust lights at 9.65 seconds. A brief flash and camera shake accent the change in speed.'),
('Riding the wake',11,11.36,'The viewpoint travels with the missile and arcs behind it. The camera moves closer to the exhaust axis as the other jet comes into view over the mountains.'),
('Last turn',13,14.01,'A side view holds on the red-tipped fighter. Flares spread into separate arcs while the incoming missile closes from the left edge of the frame.'),
('Impact',16,16.82,'An ignition flash covers the cut to slow motion. Expanding flame gives way to soot. The damaged aircraft tumbles down, leaving a trail that separates it from the initial blast.'),
('Climb out',20.25,23.29,'The camera crosses above the Raptor as it rolls toward the sun. The last pass ends in a wide view with the two exhausts centered against the clouds.')]
def b64(data):return base64.b64encode(data).decode()
def still(sec,width):
    return 'data:image/jpeg;base64,'+b64(sp.check_output(['ffmpeg','-loglevel','error','-ss',str(sec),'-i',movie,'-frames:v','1','-vf',f'scale={width}:-2','-q:v','2','-f','image2pipe','-c:v','mjpeg','-']))
def tc(t):
    a=round(t*30)
    return f'{a//30:02}.{a%30:02}'
Path('review').mkdir(exist_ok=True)
rows=[]
for i,(name,t,example,note) in enumerate(shots):
    rows.append(f'<button data-at="{t}" aria-pressed="false"><img alt="" src="{still(example,192)}"><span><small>0{i+1} &nbsp; / &nbsp; {tc(t)}</small>{name}</span></button>')
with wave.open('mix.wav') as w:
    raw=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float)
peaks=np.sqrt(np.mean(raw.reshape(360,-1)**2,axis=1))
bars=' '.join('M%d %.2f v%.2f'%(i*3,40-x,2*x) for i,x in enumerate(peaks/peaks.max()*39))
files=['flight.py','model.py','effects.py','render.py','metal.frag','world.frag','fx.frag','post.frag','mix.py','finish.py','requirements.txt']
code=''.join(f'<details><summary>{n}</summary><pre>{html.escape(Path(n).read_text())}</pre></details>' for n in files)
page=Path('guide.in').read_text(encoding='utf8')
for k,val in dict(POSTER=still(1.89,1536),SHOTS=''.join(rows),NOTES=json.dumps([s[3] for s in shots]),BARS=bars,CODE=code,MOVIE=b64(movie.read_bytes())).items():
    assert '@'+k+'@' in page
    page=page.replace('@'+k+'@',val)
out=Path('../Implementation.html')
out.write_text(page,encoding='utf8')
print(out,out.stat().st_size)
