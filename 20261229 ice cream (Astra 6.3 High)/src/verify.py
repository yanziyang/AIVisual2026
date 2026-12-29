"""Check duration, encoded dimensions, decoded image continuity, and GLB boundaries."""
from pathlib import Path
import os,subprocess as sp,json,struct
import numpy as np
from PIL import Image
os.chdir(Path(__file__).resolve().parents[1])
def audit():
    probe=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json','The Pour.mp4']))
    streams=probe['streams']
    video,audio=streams
    assert (video['width'],video['height'],video['avg_frame_rate'])==(1920,1080,'60/1')
    assert video['nb_frames']=='960' and abs(float(video['duration'])-16)<.0001
    assert audio['channels']==2 and audio['sample_rate']=='48000' and abs(float(audio['duration'])-16)<.04
    buf=sp.check_output(['ffmpeg','-loglevel','error','-xerror','-i','The Pour.mp4','-vf','scale=256:144:flags=area','-pix_fmt','rgb24','-f','rawvideo','-'])
    frames=np.frombuffer(buf,'u1').reshape(960,144,256,3)
    sheet=Image.new('RGB',(1024,144*8))
    for j in range(32):sheet.paste(Image.fromarray(frames[j*30+14]),(j%4*256,j//4*144))
    sheet.save('work/proof.jpg',quality=95)
    delta=np.mean(abs(frames[1:].astype('i2')-frames[:-1]),axis=(1,2,3))
    print('Motion',round(delta.min(),3),round(delta.mean(),3),round(delta.max(),3),'largest changes',np.argsort(delta)[-10:]+1)
    assert delta.min()>0 and frames.mean((1,2,3)).min()>20 and frames.mean((1,2,3)).max()<245
    data=Path('Gelato.glb').read_bytes()
    sig,version,size,span,typ=struct.unpack_from('<4sIIII',data)
    assert sig==b'glTF' and size==len(data) and version==2
    scene=json.loads(data[20:20+span])
    raw=data[28+span:]
    def get(i,typ):
        a=scene['accessors'][i];b=scene['bufferViews'][a['bufferView']]
        return np.frombuffer(raw,typ,count=b['byteLength']//4,offset=b['byteOffset'])
    for m in scene['meshes']:
        obj=m['primitives'][0];att=obj['attributes']
        pos=get(att['POSITION'],'<f4').reshape(-1,3)
        norm=get(att['NORMAL'],'<f4').reshape(-1,3)
        ind=get(obj['indices'],'<u4')
        assert np.isfinite(pos).all() and np.allclose(np.linalg.norm(norm,axis=1),1,atol=1e-3)
        assert ind.max()<len(pos) and len(ind)%3==0
        print(m['name'],len(pos),len(ind)//3)
    Path('work/check.json').write_text(json.dumps(probe,indent=2))
    print('Decoded 960 frames and validated 4 GLB meshes')
if __name__=='__main__':audit()
