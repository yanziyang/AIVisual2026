"""The forest set, built entirely from mesh geometry."""
from stage import *
bark=v(.153,.061,.027)
palette=np.array([[.98,.306,.012],[.93,.087,.009],[.79,.03,.006],[.94,.58,.028],[.47,.55,.035],[.137,.319,.043],[.92,.441,.025]])
def row(a):return np.asarray(a)[...,None]
def leaves(s,p,d,w,col,k=9,wind=1,style=0):
    # Creased lamina with tapered tip and serrated margin
    N=len(p);L=np.linalg.norm(d,axis=1)
    norm=unit(np.cross(d,w))
    if style==1:profile=[0,.33,.5,.45,.32,.19,0]
    elif style==2:profile=[0,.31,.37,.2,.5,.21,.29,.102,0]
    else:profile=[0,.24,.39,.326,.423,.29,.33,.201,.212,.136,0]
    f=np.linspace(0,1,len(profile))
    q=np.stack(np.meshgrid([-1.,0,1],f),-1).reshape(-1,2)
    x=q[:,0][None,:,None];y=q[:,1][None,:,None]
    width=x*np.repeat(profile,3)[None,:,None]
    pos=p[:,None,:]+d[:,None,:]*y+w[:,None,:]*width+norm[:,None,:]*row(L)[:,None,:]*(.087*np.sin(y*pi)+.056*abs(width*2.))
    n=unit(norm[:,None,:]-.23*x*unit(w)[:,None,:]+.32*(y-.5)*unit(d)[:,None,:])
    uv=np.stack([q[:,0],q[:,1],q[:,1]*wind],-1)
    idx=grid(len(profile)-1,2)+np.arange(N)[:,None]*len(q)
    s.add(pos,n,col[:,None,:],k,idx,uv)
def branchR(z):
    r=1.48+.121*np.sin(.81*z)+.092*np.cos(z*1.419)
    return r*(1-.69*ease(38.,45.,z)*ease(60.,54.,z))
def surface(z,a):
    r=branchR(z)
    return track(z)+row(r)*np.stack([np.sin(a),np.cos(a)-1.,z*0],-1)
def log(s,lo,hi):
    r=s.rng
    u,t=coords(int((hi-lo)*28),180);a=u*tau;z=mix(lo,hi,t)
    p=surface(z,a)
    n=np.stack([np.sin(a),np.cos(a),-np.gradient(p[...,1],axis=0)*28*np.cos(a)],-1)
    g=.031*np.sin(a*24+np.sin(a*13+z)*1.35)+.018*np.cos(a*39+np.sin(z*1.6))+.011*np.sin(a*76+z)
    p+=n*row(g*.71)
    uv=np.stack([a*1.41,z,z*0],-1)
    s.add(p,unit(n),bark*(1.+row(.19*np.sin(z+a*3)+.13*np.sin(a*15+z))),6,grid(len(z)-1,180),uv)
    # broken taper at the tip
    for edge,h in [(0,-1),(-1,1)]:
        cap=p[edge];center=cap.mean(0)
        face=np.stack([cap,cap*.83+center*.17+Z*h*.041,cap*.6+center*.4+Z*h*.073,cap*0+center+Z*h*.05])
        s.add(face,h*Z,v(.33,.16,.057),7,grid(3,180))
    # Moss mounds follow the two shoulders of the limb
    L=hi-lo
    N=int(L*11200)
    z=r.uniform(lo,hi,N);a=r.uniform(-1.29,1.29,N)
    f=np.sin(z*3.7+a*11)+.7*np.cos(z*7.2-a*21)+.57*np.sin(z*13+a*22)+.42*np.cos(z*22+a*34)
    mask=f+r.normal(0,.56,N)>1.25-abs(a)*1.49
    a=a[mask];z=z[mask];f=f[mask]
    p=surface(z,a)
    n=np.stack([np.sin(a),np.cos(a),z*0],-1)
    h=r.uniform(.022,.089,(len(p),1))*(1.+row(f)*.29)
    d=unit(n+r.normal(0,.43,p.shape))
    w=unit(np.cross(d,r.normal(size=p.shape)))*r.uniform(.007,.028,(len(p),1))
    c=mix(v(.061,.133,.008),v(.421,.481,.043),r.random((len(p),1))**2)
    s.add(np.stack([p-w-n*.019,p+w-n*.019,p+h*d],1),unit(n+d)[:,None,:],c[:,None,:]*np.array([.29,.29,1.42])[None,:,None],8)
    # wild sorrel
    for j in range(int(L*3)):
        z=r.uniform(lo,hi);a=r.choice([-1,1])*r.uniform(.52,1.24)
        pos=surface(z,a);h=r.uniform(.157,.46)
        n=unit(v(sin(a)*.63,1,r.uniform(-.41,.41)))
        q=pos+n*h
        s.tube([pos-.065*Y,(pos+q)*.5-Y*.021,q],[.009,.007,.004],v(.11,.17,.013),8,m=4)
        A=np.arange(3)*tau/3+z
        d=np.stack([np.cos(A),r.uniform(.05,.41,3),np.sin(A)],-1)*h*.51
        leaves(s,np.tile(q,(3,1)),d,np.cross(Y,d),r.uniform(.49,1.45,(3,1))*v(.173,.313,.018),wind=.2,style=1)
    # dry leaves
    N=int(L*8)
    z=r.uniform(lo,hi,N);a=r.uniform(-.97,.97,N)
    n=np.stack([np.sin(a),np.cos(a),z*0],-1)
    d=unit(np.cross(n,r.normal(size=n.shape)))*r.uniform(.197,.48,(N,1))
    p=surface(z,a)+n*r.uniform(.028,.093,(N,1))-d*.4
    leaves(s,p,d+n*.02,np.cross(d,n)*.89,palette[r.integers(0,5,N)]*.71,wind=0,style=2)
    for j in range(int(L*1.6)):
        z=r.uniform(lo,hi);a=r.choice([-1,1])*r.uniform(.63,1.26)
        pos=surface(z,a)
        col=v(.91,.142,.026) if j%2 else v(.91,.472,.153)
        for jj in range(r.integers(2,6)):
            q=pos+r.uniform(-.27,.27)*Z
            h=r.uniform(.123,.43)
            tip=q+v(sin(a)*.129,h,0);size=h*r.uniform(.28,.46)
            s.tube([q-.186*Y,q+v(sin(a)*.106,h*.36,0),tip],[.079*h,.103*h,.066*h],v(.752,.543,.311),m=8)
            s.ball(tip,[size,size*.69,size],col*r.uniform(.55,1.02),res=7,warp=lambda n:n*np.stack([1-.21*n[...,1],np.maximum(n[...,1],-.24)/np.where(n[...,1]==0,1,n[...,1]),1-.21*n[...,1]],-1))
            if j%2:
                for k in range(6):
                    angle=tau*r.random();p=tip+v(.57*cos(angle),.555,.57*sin(angle))*size
                    s.ball(p,size*.097,cream,res=3)
cream=v(1,.824,.576)
def twig(s,start,end,radius,shade):
    r=s.rng
    t=np.linspace(0,1,9)
    path=start+row(t)*(end-start)+row(np.sin(t*pi))*v(.37,.51,-.27)
    s.tube(path,radius*(1.-.987*t),bark,7,m=9)
    for j in range(3,9):
        p=path[j]
        side=(-1)**j
        tip=p+v(r.uniform(-.46,.46),r.uniform(.12,.48),side*r.uniform(.55,1.32))
        s.tube([p,(p+tip)*.5-Y*.096,tip],[.038,.024,.004],bark,7,m=5)
        N=11
        a=r.uniform(0,tau,N)
        base=p+row(r.uniform(.25,1,N))*(tip-p)
        d=np.stack([np.cos(a),r.uniform(-.68,.32,N),np.sin(a)],-1)*r.uniform(.43,1.06,(N,1))
        w=unit(np.cross(d,Y+r.normal(0,.42,d.shape)))*row(np.linalg.norm(d,axis=-1))
        leaves(s,base,d,w,shade*r.uniform(.47,1.26,(N,1)),style=2)
def foreground():
    for j,(lo,hi) in enumerate([(-10,44.26),(54.74,77)]):
        s=Mesh(418+j);log(s,lo,hi)
        for i in range(int((hi-lo)*.75)):
            z=s.rng.uniform(lo,hi)
            h=(-1)**i
            p=surface(z,h*1.15)
            twig(s,p-Y*.34,p+v(h*s.rng.uniform(2.4,5.),s.rng.uniform(-.4,1.9),.85),.22,palette[i%6])
        s.export('log'+str(j))
    s=Mesh(103)
    for i,z in enumerate([3,6,8,11,14,17,19,22,26,28,33,36,38,42,57,59,64,67]):
        h=(-1)**i
        p=track(z)
        y=s.rng.uniform(3.6,5.97)
        twig(s,p+v(7*h,y,0),p+v(.74*h,y-1.53,1),.21,palette[i%6])
    s.export('arch')
def crowns(s,balls,high=False):
    r=s.rng
    for center,size,shade in balls:
        N=int(size**2*(14 if high else 4.5)+60)
        n=unit(r.normal(size=(N,3)))
        p=center+n*r.random((N,1))**.48*size*v(1,.68,1)
        d=unit(r.normal(size=(N,3))-Y*.36)*r.uniform(.52,1.27,(N,1))*(1 if high else 1.58)
        w=np.cross(d,unit(r.normal(size=(N,3))))*1.41
        c=shade*r.uniform(.36,1.19,(N,1))*row(.69+.32*n[:,1])
        # Leave clearance for camera and flight
        inside=(abs(p[:,0]-1.0)<5.1)&(p[:,1]>-4)&(p[:,1]<6.4)
        inside|=(p[:,0]<0)&(p[:,0]>-10)&(p[:,1]>-2.6)&(p[:,1]<6)&(p[:,2]>12)&(p[:,2]<56)
        inside|=(abs(p[:,0])<7)&(p[:,1]>-4.5)&(p[:,1]<4)&(p[:,2]>57)
        p,d,w,c=[a[~inside] for a in (p,d,w,c)];N=len(p)
        if not N:continue
        q=np.stack([p,p+d*.39+w*.41,p+d,p+d*.55-w*.49],1)
        s.add(q,unit(np.cross(d,w))[:,None,:],c[:,None,:],10,np.array([0,1,2,0,2,3])+np.arange(N)[:,None]*4,np.array([[0,0,.1],[1,.39,.9],[0,1,1],[-1,.55,.7]]))
def woods():
    s=Mesh(1701);r=s.rng
    balls=[]
    def tree(p,radius,height,near):
        axis=v(r.uniform(-.106,.106),1,r.uniform(-.07,.07))
        t=np.linspace(0,1,17)
        path=p+row(t)*(height*axis)+row(np.sin(t*8.2))*v(.611,.57,-.41)
        rr=radius*(1.-.881*t**1.89)
        s.tube(path,rr,bark*r.uniform(.61,1.22),7,m=32 if near else 11)
        s.data[-1][:,9:11]*=v(radius*tau,height)
        # Mossy islets seat the tree roots at the waterline
        ra=np.random.default_rng(int(abs(p[2])*109))
        base=path[2].copy();base[1]=-16.16
        for j in range(13):
            angle=j*2.4
            q=base+v(cos(angle),0,sin(angle))*ra.uniform(1.,radius*3.26)
            size=ra.uniform(.69,2.55)
            s.ball(q,v(1.24,.63,.91)*size,v(.078,.107,.066)*ra.uniform(.41,1.22),res=6,warp=lambda n:n*(1+.077*np.sin(n*11)))
        s.ball(base,[radius*2.5,1.43,radius*2.5],v(.102,.124,.039),res=9)
        color=palette[r.integers(0,7)]
        for i in range(5,17):
            if not near and i%2:continue
            a=i*2.39+p[2];d=v(cos(a),0,sin(a))
            L=r.uniform(5,12)*(.53 if i>13 else 1)
            q=path[i]
            mid=q+d*L*.51+Y*1.73
            tip=q+d*L+Y*r.uniform(2.35,7.64)
            if abs(tip[0])<5 and abs(tip[1]-1)<4:continue
            if abs(mid[0])<4 and abs(mid[1]-1)<4:continue
            s.tube([q,mid,tip-Y*.86,tip],[.45*rr[i],.216*rr[i],.066*rr[i],.013*rr[i]],bark,7,m=7)
            balls.append((tip,r.uniform(3,6.2),color))
            if near:
                fork=mid+np.cross(d,Y)*3.5+Y*2.3
                s.tube([mid,fork-Y,fork],[.19,.076,.016],bark,7,m=6)
                balls.append((fork,3.21,color*1.18))
    for x,z in [(-9,-9),(9,-6),(6.8,6),(-10,8),(-7,18),(9,19),(6.7,27),(-11,29),(10,35),(-10,39),(-11,56),(9,65),(-9,69),(2,76),(-1,-11)]:
        tree(v(x,-20,z),r.uniform(1.12,2.61),r.uniform(36,54),True)
    crowns(s,balls,True);balls.clear()
    s.export('grove')
    s=Mesh(1985);r=s.rng
    for i in range(93):
        x=r.choice([-1,1])*r.uniform(14.,56.)
        z=r.uniform(-61,130)
        if x>0 and z>21 and z<82:continue
        tree(v(x,-23,z),r.uniform(1.15,3.1),r.uniform(33,61),False)
    crowns(s,balls);s.export('woods')
def backdrop():
    s=Mesh(84);r=s.rng
    p=v(0,-16,38)
    s.add(p+np.array([[-319,0,-319],[319,0,-319],[319,0,319],[-319,0,319]]),Y,X,15,[0,1,2,2,3,0]);s.export('water')
    s=Mesh(106)
    for i in range(3):
        a=np.linspace(0,tau,560)
        h=sum(np.sin(a*j+r.random()*tau)/j**.92 for j in range(4,54))
        radius=94+i*56+np.sin(a*7)*12+np.cos(a*13)*7
        base=p+row(radius)*np.stack([np.cos(a),a*0,np.sin(a)],-1)
        H=(14+i*16)+h*(12+i*9)
        t=np.linspace(0,1,12)[:,None,None]
        mountains=base+(base-p)*t*.44+t*row(H)*Y
        s.add(mountains,rings(mountains),v(.044,.119,.15),0,grid(len(t)-1,len(a)-1))
        if i==0:
            for j in range(0,len(a),1):
                center=base[j]+v(0,-2,0)
                L=r.uniform(7,24)
                s.tube([center,center+Y*L*.2,center+Y*L],[.32,2.54,.01],v(.013,.118,.076)*r.uniform(.42,1.25),m=6)
    s.export('hills')
    s=Mesh(344)
    N=6300
    pos=r.uniform([-14,-7,-11],[14,13,78],(N,3))
    d=unit(r.normal(size=pos.shape))*r.uniform(.005,.035,(N,1))
    w=np.cross(d,unit(r.normal(size=d.shape)))
    s.add(np.stack([pos-d-w,pos+w,pos+d-w],1),Y,r.uniform(.16,1.46,(N,1,1))*v(1,1,1),11,uv=r.random((N,1,3))*tau)
    N=450
    p=r.uniform([-17,0,-10],[17,33,80],(N,3));p[:,0]+=np.where(p[:,0]<0,-2.9,2.9)
    d=unit(r.normal(size=p.shape))*r.uniform(.23,.75,(N,1));w=unit(np.cross(d,r.normal(size=d.shape)))*row(np.linalg.norm(d,axis=-1))
    leaves(s,p,d,w,palette[r.integers(0,5,N)],12,0,2)
    s.data[-1][:,11]=np.repeat(r.uniform(0,tau,N),27)
    s.export('air')
if __name__=='__main__':
    foreground();woods();backdrop()
