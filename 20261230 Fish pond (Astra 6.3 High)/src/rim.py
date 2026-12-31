"""Close detail at the garden edge for opening and sunset."""
from render import *
import render
def detail():
    rng=np.random.default_rng(726)
    U=rng.uniform
    m=Mesh()
    data=np.load('work/garden.npz')
    p=data['arr_0']
    i=data['arr_1']
    patch=p[(p[:,9]==8)&(p[:,10]==1.)]
    roots=patch[patch[:,2]<.116,:3]
    o=roots[rng.integers(len(roots),size=1570)].copy()
    o[:,:2]+=rng.normal(0,.028,size=(len(o),2))
    o=o[(np.maximum(abs(o[:,0]),abs(o[:,1])+.07)<.997)&(np.maximum(abs(o[:,0]),abs(o[:,1])+.07)>.77)]
    o[:,2]=.078+rng.normal(0,.0018,len(o))
    u,v=uvgrid(5,8)
    a=(u-.5)*3.137;b=v*tau
    d=xyz(cos(a)*cos(b),cos(a)*sin(b),sin(a))
    rad=U(.008,.038,(len(o),1,1,1))
    r=rad*U([.7,.65,.21],[1.12,.93,.65],(len(o),1,1,3))
    c=A([.269,.349,.063])*U(.64,1.14,(len(o),1,1,1))
    small=o[:,None,None,:]+d*r*(1+.094*rng.standard_normal((len(o),*d.shape[:2],1)))
    m.surface(small,c,3,u,v,-1,True)
    bases=np.repeat(o,22,0)
    a=U(0,tau,len(bases))
    b=U(.1,1.31,len(bases))
    p0=bases+xyz(cos(a)*cos(b),sin(a)*cos(b),sin(b))*np.repeat(r[:,0,0],22,0)
    colors=np.repeat(c[:,0,0],22,0)*U(.65,1.46,(len(bases),1))
    cluster(m,p0-Z*.0025,p0+Z*.006+rng.normal(0,.003,p0.shape),U(.00072,.00235,(len(p0),1)),colors,8)
    # Slender sporophyte stalks and paired leaves.
    for j in range(540):
        base=patch[rng.integers(len(patch)),:3]
        tip=base+Z*U(.006,.026)+vec(U(0,tau))*.008
        m.rod(base-.006*Z,tip,.00039,.00024,[.48,.413,.116],6,4)
        m.blob(tip,[.0014,.00083,.0021],[.76,.54,.102],6,3,5)
    u,v=uvgrid(8,4)
    for j in range(85):
        base=o[rng.integers(len(o))]
        for k in range(4):
            a=k*2.41+j*5.212
            d=vec(a);s=vec(a+pi/2)
            l=U(.016,.038)
            h=.011+.022*rng.random()
            leafmesh=base+l*d*u[...,None]+Z*(h*sin(u*1.92)+.007*abs(v-.5))[...,None]+l*.222*s*(sin(u*pi)**.42*(v*2-1))[...,None]
            m.surface(leafmesh,A([.29,.493,.095])*U(.65,1.13),6,u,2*v-1)
    for x,y,a,sz in [(-.847,-.566,.2,.102),(-.898,.269,2.98,.085),(.931,.382,.151,.071),(.522,-.863,1.7,.081),(-.53,.836,-.53,.072)]:
        nearest=patch[(patch[:,0]-x)**2+(patch[:,1]-y)**2<.048**2]
        z=max(.087,np.max(nearest[:,2])-.004 if len(nearest) else .086)
        maple(m,A([x,y,z]),sz,a,[.936,U(.114,.478),.032],-.136,.083)
    P,I=m.data()
    return np.vstack([p,P]),np.hstack([i,I+len(p)]).astype('i')
def init(w):
    r=Render(w,w*9//16,4096)
    r.static=r.batch(*detail())
    return r
if __name__=='__main__':
    if '--final' in sys.argv:
        r=init(2560)
        folder=Path('work/rim')
        folder.mkdir(exist_ok=True)
        tic=time.perf_counter();count=0
        for i in [*range(144),*range(840,960)]:
            f=folder/f'{i:04d}.png'
            if f.exists():continue
            im=r.frame((i+.5)/24,40).resize((1920,1080),Image.Resampling.LANCZOS)
            part=f.with_suffix('.part')
            im.save(part,format='PNG',compress_level=2)
            os.replace(part,f);count+=1
            print(time.strftime('%H:%M:%S'),i,round((time.perf_counter()-tic)/count,2),flush=True)
    else:
        r=init(1280)
        for i in [0,39,128,852,924,959]:
            r.frame((i+.5)/24,4).save('work/rim%d.jpg'%i,quality=96)
