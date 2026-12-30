"""Bundle the 24 s movie, track transforms, photographs of the render and a WebGL model."""
import base64,io,json,gzip,html,sys,inspect
from pathlib import Path
from PIL import Image
from flight import *
import pip7
def b64(data):return base64.b64encode(data).decode()
def datauri(b):return 'data:image/jpeg;base64,'+b64(b)
def still(i,width=900):
    source=Path('frames/%04d.png'%i)
    if not source.exists() and '--draft' in sys.argv:source=Path('frames/0252.png')
    im=Image.open(source).convert('RGB');im.thumbnail((width,round(width*9/16)),Image.Resampling.LANCZOS)
    out=io.BytesIO();im.save(out,'JPEG',quality=92,subsampling=0)
    return datauri(out.getvalue())
def parts():
    pieces=[];data=bytearray()
    meshes={key:build() for key,build in [('body',pip7.body),('whip',pip7.antenna),('foot',pip7.foot),('rotor',pip7.impeller),('fan1',lambda:pip7.fan(1)),('fan-1',lambda:pip7.fan(-1))]}
    for name,m in cast(21.7):
        v,f=meshes[name].data()
        q=v[:,:15].copy()
        q[:,:3]=q[:,:3]@m[:3,:3].T+(m[:3,3]-V(0,pad,.415))
        q[:,3:6]=q[:,3:6]@m[:3,:3].T
        j=1 if m[0,3]>0 else -1
        delta=[0,0]
        if name.startswith('fan'):delta=[j*.23,0]
        if name=='rotor':delta=[j*.23,.36]
        if name=='whip':delta=[0,.144]
        if name=='foot':delta=[j*.07,-.2]
        rec=dict(start=len(data),n=len(v),delta=delta,count=len(f))
        data.extend(q.round(6).tobytes());rec['index']=len(data)
        data.extend(f.astype('<u4').tobytes());pieces.append(rec)
    return json.dumps(pieces),b64(gzip.compress(data,compresslevel=4,mtime=0))
def motion():
    data=[]
    for i in range(576):
        t=i/24;root,e,g,roll,angle=plan(t);x,y,z=root[:3,3]
        bank=degrees(asin(-root[2,0]));heading=degrees(atan2(root[1,0],root[0,0]))
        data.append([round(float(a),4) for a in [y,x,z,bank,angle,(run(t+.001)-run(t-.001))/.002,e[0],e[1]-y,g[0],g[1]-y,train(t,-1)-y,train(t,1)-y,heading]])
    return json.dumps(data,separators=(',',':'))
def main():
    src=Path('guide.html').read_text(encoding='utf-8')
    items=[(0,'Rear chase'),(102,'Oncoming'),(174,'Overtaking'),(252,'Inside the gap'),(396,'Open sky'),(516,'Touchdown')]
    chapters=''.join(f'<button class="jump" data-frame="{i}"><img src="{still(i,402)}" alt=""><small>{i/24:05.2f} s</small>{label}</button>' for i,label in items)
    meta,mesh=parts()
    draft='--draft' in sys.argv
    name='Rail Run - Inside the Film.html'
    video=Path('sample.mp4' if draft else '../Rail Run.mp4')
    dst=Path('draft.html' if draft else '../'+name)
    values=dict(POSTER=still(234,1600),FACE=still(564,1120),SPARK=still(252,1280),CHAPTERS=chapters,CLOCK=html.escape('\n'.join(inspect.getsource(f) for f in [ramp,clock,run])),DATA=motion(),PLAYER=Path('player.js').read_text(encoding='utf8'),MODEL=Path('model.js').read_text(encoding='utf8'),ATLAS=b64(Path('print.png').read_bytes()),PARTS=meta,GEO=mesh,MOVIE=b64(video.read_bytes()))
    for k,v in values.items():src=src.replace('@@'+k+'@@',v)
    assert '@@' not in src
    dst.write_text(src,encoding='utf-8')
    print(dst,dst.stat().st_size)
if __name__=='__main__':main()
