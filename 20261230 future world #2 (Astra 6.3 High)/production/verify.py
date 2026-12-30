"""Check all decoded movie frames, the embedded video and the interactive model buffers."""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,json,base64,gzip,re,subprocess
movie=Path('../Rail Run.mp4')
page=Path('../Rail Run - Inside the Film.html')
raw=page.read_bytes()
def between(a,b):return raw.split(a,1)[1].split(b,1)[0]
assert base64.b64decode(between(b'data:video/mp4;base64,',b'"'),validate=True)==movie.read_bytes()
assert len(json.loads(between(b'const samples=',b';')))==576
mesh=gzip.decompress(base64.b64decode(between(b'id="geometry">',b'</script>')))
parts=json.loads(between(b'const pieces=',b';'))
for part in parts:
    v=np.frombuffer(mesh,np.float32,part['n']*15,part['start']);assert np.isfinite(v).all()
    f=np.frombuffer(mesh,np.uint32,part['count'],part['index']);assert np.max(f)<part['n']
assert len(parts)==8
assert b'@@' not in raw and raw.count(b'class="jump"')==6
print('Embedded master matches. Vertex count',sum(p['n'] for p in parts))
script=between(b'<script>',b'</script>')
subprocess.run(['node','--check','-'],input=script,check=True)
cmd=['ffmpeg','-loglevel','error','-i',str(movie),'-an','-vf','scale=320:180','-pix_fmt','rgb24','-f','rawvideo','-']
allframes=np.frombuffer(subprocess.check_output(cmd),np.uint8).reshape(576,180,320,3)
summary=Image.new('RGB',(320*4,180*6));draw=ImageDraw.Draw(summary)
for i in range(24):
    x=i%4*320;y=i//4*180
    summary.paste(Image.fromarray(allframes[i*24+8]),(x,y))
    draw.text((x+5,y+4),str(i),fill='white',stroke_width=2,stroke_fill='black')
summary.save('decoded.jpg',quality=92)
luma=allframes[:,:,:,1].mean(axis=(1,2))
diff=np.array([np.abs(b.astype('f4')-a).mean() for a,b in zip(allframes,allframes[1:])])
print('Adjacent differences',diff.min(),diff.mean(),diff.max(),'largest changes at',np.argsort(diff)[-8:]+1)
print('Mean green range',luma.min(),luma.max(),'duplicates',np.sum(diff==0))
assert 8<luma.min() and luma.max()<250 and diff.min()>0
