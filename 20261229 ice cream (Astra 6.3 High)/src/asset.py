"""Export an inspection copy from the very meshes passed to the renderer."""
from model import *
from pour import Pour, tube
import json,struct
def simplify(v,i):
    # Every surface is a regular grid with a periodic last column.
    # Separate grids by the fact that each face starts with a unique index at the seam.
    faces=i.reshape(-1,6)
    starts=[0]; ranges=[]
    while starts[-1]<len(faces):
        a=starts[-1]
        first=faces[a].astype(int)
        isflip=first[0]>first[2]
        if isflip: first=first[[2,1,0,5,4,3]]
        columns=first[2]-first[0]
        if columns<=0:raise ValueError((a,first))
        lo=first[0]
        # Nonperiodic grids have a missing cell in each row.
        closed=(int(faces[a+columns-1].min())==lo)
        assert closed
        end=a
        while end<len(faces) and int(faces[end].min())==lo+end-a and int(faces[end].max())-int(faces[end].min())==columns+1:
            end+=columns
        h=(end-a)//columns+1
        assert end<=len(faces)
        vv=v[lo:lo+h*columns].reshape(h,columns,-1)
        ranges.append((vv,isflip))
        starts.append(end)
    kept=[]
    for grid,rev in ranges:
        h,w,_=grid.shape
        mat=round(grid[0,0,6])
        step=(2 if mat==1 else 1)
        angular=step
        if mat==6:step=3;angular=2
        if mat==3:step=2;angular=2
        rows=np.unique(np.r_[np.arange(0,h,step),h-1])
        cols=np.arange(0,w,angular)
        verts=grid[rows][:,cols].copy()
        q=np.arange(len(rows)*len(cols)).reshape(len(rows),len(cols))[:-1]
        s=np.roll(q,-1,axis=1)
        tris=np.stack([q,s,q+len(cols),s,s+len(cols),q+len(cols)],-1).reshape(-1,3)
        if rev:tris=tris[:,::-1]
        kept.append((verts.reshape(-1,9),tris.ravel()))
    return combine(kept)
def write_model():
    base=np.load('work/base.npz')
    v=base['v'];i=base['i']
    last=np.where(v[:,6]==4)[0][0]
    iii=i.reshape(-1,3);iii=iii[iii[:,0]<last].ravel()
    core=simplify(v[:last],iii)
    pour=Pour(base['height'])
    # A settled strand, without the airborne tail.
    r=pour.r*pour.swell
    p=pour.path.copy()
    n=np.searchsorted(pour.T,15.98)
    p[:,2]-=(.05+.15*pour.slope+pour.pools*.28)*r
    r[n-8:n]*=np.sqrt(1-np.linspace(0,.999,8)**2)
    topping=simplify(*tube(p[:n],r[:n],np.ones(n),M=28))
    v,i=combine([core,topping])
    pos=(v[:,[0,2,1]]*[.01,.01,-.01]).astype('<f4')
    normal=unit(v[:,[3,5,4]]*[1,1,-1]).astype('<f4')
    normal[np.linalg.norm(normal,axis=1)<.999]=[0,1,0]
    i=i.reshape(-1,3)
    mats=v[:,6].astype(int)
    mtl=[(1,'Vanilla',[.963,.922,.808,1.],0.,.75),(2,'Brushed steel',[.52,.54,.56,1.],.91,.29),
         (3,'Spatula',[.947,.943,.851,1.],.02,.5),(6,'Chocolate',[.075,.021,.009,1.],0.,.19)]
    b=bytearray()
    scene={'asset':{'version':'2.0','generator':'The Pour / inspection mesh'},'nodes':[],'scenes':[{'nodes':[]}],'scene':0,
        'meshes':[],'materials':[],'accessors':[],'bufferViews':[]}
    def data(arr,kind,ctype,element=False):
        start=len(b)
        b.extend(arr.tobytes())
        b.extend(bytes((-len(b))%4))
        view=len(scene['bufferViews'])
        scene['bufferViews'].append(dict(buffer=0,byteOffset=start,byteLength=arr.nbytes,target=34963 if element else 34962))
        a=dict(bufferView=view,componentType=ctype,count=len(arr),type=kind)
        if kind=='VEC3':
            a.update(min=arr.min(0).tolist(),max=arr.max(0).tolist())
        if ctype==5121:a['normalized']=True
        scene['accessors'].append(a)
        return len(scene['accessors'])-1
    for j,(m,name,color,metal,roughness) in enumerate(mtl):
        mask=mats==m
        ix=i[mask[i[:,0]]]
        idx=(np.cumsum(mask)-1)[ix].ravel().astype('<u4')
        albedo=np.full((mask.sum(),3),1.)
        if m==1:albedo*=np.clip(.47+.53*v[mask,8:9],0,1)
        if m==6:albedo*=np.clip(1.4-v[mask,7:8]*1.7,.69,1)
        attrs={'POSITION':data(pos[mask],'VEC3',5126),'NORMAL':data(normal[mask],'VEC3',5126)}
        attrs['COLOR_0']=data(np.uint8(np.c_[albedo,np.ones(len(albedo))]*255),'VEC4',5121)
        scene['materials'].append(dict(name=name,doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=color,roughnessFactor=roughness,metallicFactor=metal)))
        scene['meshes'].append(dict(name=name,primitives=[dict(attributes=attrs,indices=data(idx,'SCALAR',5125,True),material=j)]))
        scene['nodes'].append(dict(name=name,mesh=j))
        scene['scenes'][0]['nodes'].append(j)
    scene['buffers']=[{'byteLength':len(b)}]
    txt=json.dumps(scene,separators=(',',':')).encode()
    txt+=b' '*((-len(txt))%4)
    Path('Gelato.glb').write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(txt)+len(b),len(txt),0x4E4F534A)+txt+struct.pack('<II',len(b),0x004E4942)+b)
    print(len(v),len(i),len(b))
if __name__=='__main__':write_model()
