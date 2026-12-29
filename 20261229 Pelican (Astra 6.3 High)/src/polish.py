"""Secondary surfaces on the character."""
from form import *
def fluff(g,count,width=.00145,length=.017):
    # Sample the last lofted surface by triangle area. Lay down tightly against it.
    data=g.items[-1];f=g.tris[-1].reshape(-1,3)-g.count+len(data)
    q=data[f,:3]
    ar=np.linalg.norm(cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)
    rng=np.random.default_rng(count)
    ii=rng.choice(len(q),size=count,p=ar/ar.sum())
    w=rng.dirichlet([1.,1.,1.],size=count)[:,:,None]
    p=(q[ii]*w).sum(1)
    n=unit((data[f[ii],3:6]*w).sum(1))
    direction=v([-.82,.0,-.59])+rng.normal(0,.118,p.shape)
    e=unit(cross(n,direction));t=unit(cross(e,n))
    f=length*rng.uniform(.41,1.26,(count,1))
    root=p-.0016*n
    tip=p+f*(t+n*rng.uniform(.105,.366,(count,1)))
    m=(root+tip)*.5+.00135*n
    pos=np.stack([root-e*width,root+e*width,m+e*width*.78,tip,m-e*width*.78],1)
    norm=np.stack([n-.13*e,n+.13*e,n+.094*e,n+.05*t,n-.094*e],1)
    idx=(np.arange(count,dtype='i4')[:,None]*5+np.array([0,1,2,0,2,4,4,2,3],dtype='i4')).ravel()
    cols=np.broadcast_to(rng.uniform(.864,1.19,(count,1,1)),pos.shape)
    g.mesh(pos,norm,idx,mat('fff6e6',.87,0,1),col=cols)
def ribbon(g,j,red,accent):
    n=63;r=20
    b=np.arange(r)[None,:]*tau/r
    a=np.arange(n)[:,None]
    f=np.ones((n,1));f[-3:]=[[.975],[.924],[.78]]
    p=np.stack([np.zeros((n,r)),(.021+.004*np.sin(4*b+a*.1))*np.cos(b),(.082 if j else .108)*np.sin(b)*f],-1)
    normal=np.stack([np.zeros((n,r)),np.broadcast_to(np.cos(b),(n,r)),np.broadcast_to(np.sin(b)*.24,(n,r))],-1)
    bones=np.broadcast_to(v([g.bone('tail%d_%d'%(j,i)) for i in range(n)])[:,None],(n,r))
    for a,b in [(0,50),(50,52),(52,55),(55,57),(57,n-1)]:
        g.grid(p[a:b+1],accent if a in (50,55) else red,n=unit(normal[a:b+1]),bones=bones[a:b+1])
    with g.part('tail%d_%d'%(j,n-1)):g.egg((0,0,0),(.009,.022,(.082 if j else .108)*.8),red,n=18)
def lids(g,s):
    k=str(s)
    for j in [-1,1]:
        with g.part('lid'+k+'_'+str(j)):
            a=np.linspace(-1.47,1.47,48)[None,:]
            b=np.linspace(0,1.567,19)[:,None]
            u=np.stack([np.cos(a)*np.cos(b),np.sin(a)*np.cos(b),np.broadcast_to(j*np.sin(b),[19,48])],-1)
            g.grid(u*.199,mat('ffca72',.54,0,2),wrap=False,n=u)
            g.tube(u[0]*.2,.009 if j==1 else .005,'422436',9,ref=Z)
def flight(g,s,plume,navy,slate,feather):
    with g.part('primary'+str(s)):
        for i in range(8):
            f=i/7
            a=[-.03+f*.378,0,.004]
            b=[.234+.87*sin(f*1.62),s*.061,-.612+.662*f**1.81]
            feather(g,a,b,.099,.038,slate if i%2 else navy,Y,.016,14)
    with g.part('secondary'+str(s)):
        for i in range(7):
            a=[.067+i*.092,0,0]
            b=[-.062+i*.125,.073*s,-.488-.152*sin(i*.416)]
            feather(g,a,b,.087,.037,plume,Y,.008)

