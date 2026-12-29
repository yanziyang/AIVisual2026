"""Pack a platform-independent copy of the bicycle and bird for the offline viewer."""
from action import *
from bike import bicycle
from pathlib import Path
import gzip,struct
def export():
    import bird as model
    model.fluff=lambda *args:None # fine down omitted for small screens
    g=Model();bicycle(g);bird(g)
    data=[];faces=[];lo=0
    for label,a,f in g.groups:
        faces.append(f+lo);lo+=len(a)
        data.append(a)
    verts=np.concatenate(data);idx=np.concatenate(faces)
    names=list(g.bones)
    transforms=[]
    for i in range(768):
        sec=i/24.;mats=pose(sec)
        origin=track(sec)
        bones=np.array([mats[k] for k in names])
        bones[1:,:3,3]-=origin
        transforms.append(bones[:,:3,:])
    tr=np.array(transforms)
    assert abs(tr).max()<7.99 and abs(verts[:,:3]).max()<3.999
    position=np.round(verts[:,:3]*8192).astype('<i2')
    normal=np.round(verts[:,3:6]*127).astype('i1')
    color=np.round(np.clip(verts[:,6:9],0.,1.)**(1/2.2)*255).astype('u1')
    props=np.column_stack((verts[:,9:11]*255.,verts[:,11:13])).astype('u1')
    packed=np.concatenate([position.view('u1'),normal.view('u1'),color,props],axis=1)
    h=struct.pack('<4I',len(verts),len(idx),len(names),768)
    blob=h+packed.tobytes()+idx.astype('<u4').tobytes()+np.round(tr*4096.).astype('<i2').tobytes()
    path=Path('work/model.gz')
    path.write_bytes(gzip.compress(blob,compresslevel=5,mtime=0))
    print(len(verts),len(idx)//3,len(names),len(blob),path.stat().st_size)
if __name__=='__main__':export()

