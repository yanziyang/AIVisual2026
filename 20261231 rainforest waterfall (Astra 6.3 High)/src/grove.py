"""Geometry for the Sanara river set. Metres, +Y up, downstream +Z."""
from pathlib import Path
import numpy as np
from numpy import sin,cos,pi,exp,sqrt,abs,stack
from scipy.ndimage import map_coordinates
rng=np.random.default_rng(2654)
R=rng.uniform
Y=np.array([0.,1.,0.])
def norm(a):return a/np.maximum(1.e-10,np.linalg.norm(a,axis=-1,keepdims=True))
def lateral(a):return stack([cos(a),a*0,sin(a)],-1)
def col(a):return np.asarray(a)[...,None]
def sat(a):return np.clip(a,0,1)
def sm(a):
    a=sat(a)
    return a*a*(3.-2.*a)
def vector(x,y,z):return stack(np.broadcast_arrays(x,y,z),-1)
def mesh_norm(p):return norm(np.cross(np.gradient(p,axis=1),np.gradient(p,axis=2)))
def grid(n,m):
    return (np.linspace(0,1,n+1)[None,:,None],np.linspace(0,1,m+1)[None,None,:])
noise3=rng.normal(size=(96,96,96)).astype('f')
def noise(p):
    return map_coordinates(noise3,np.moveaxis(p,-1,0),order=1,mode='grid-wrap')
def fb(p,k=4):
    return sum(noise(p*(2.07**i))*(.53**i) for i in range(k))
class Mesh:
    def __init__(self):self.data=[]; self.idx=[]; self.n=0
    def add(self,p,n,u,v,kind,seed,param=0):
        ni,nj,nk,_=p.shape
        a=np.empty((ni,nj,nk,11),'f')
        a[...,:3]=p;a[...,3:6]=n
        for j,w in enumerate([u,v,kind,seed,param]):a[...,6+j]=w
        self.data.append(a.reshape(-1,11))
        i=np.arange(ni*nj*nk,dtype='i').reshape(ni,nj,nk)[:,:-1,:-1].reshape(-1,1)+self.n
        self.idx.append((i+np.int32([0,nk,nk+1,0,nk+1,1])).ravel())
        self.n+=ni*nj*nk
    def save(self,name):
        print(name,self.n,'vertices',sum(len(i) for i in self.idx)//3,'triangles',flush=True)
        for dest,src in [('v',self.data),('i',self.idx)]:
            with open('work/'+name+'.'+dest,'wb') as f:
                for a in src:a.tofile(f)
        self.__init__()
M=Mesh()
def center(z):return .88*sin(z*.218+.8)+.34*sin(z*.43+.7)
def radius(z,s):
    return 4.07+.65*cos(.33*z+.66)+.58*sin(.72*z+s)+.2*sin(z*1.48)+1.3*exp(-((z-6)/4)**2) + (s>0)*2.25*exp(-((z-24)/4)**2)
def bank(z,s):return center(z)+s*radius(z,s)
def bed(x,z):
    u=x-center(z);w=abs(u)/radius(z,np.sign(u))
    return -3.42+.38*sin(z*.44+.35*x)+3.6*sm((w-.24)/.83)+.15*sin(1.6*x+z)+.18*sin(x*.6-z*.9)
def ground():
    t,u=grid(360,182)
    z=-7+50*t;x=(u-.5)*21
    h=bed(x,z)
    p=vector(x,h,z)
    p[...,1]+=.115*fb(p*.92)+.023*fb(p*4.3)
    M.add(p,mesh_norm(p),u,t,1,0)
    for s in [-1,1]:
        v,u=grid(437,184)
        z=-7+50*v;y=-3+20*u
        x=bank(z,s)+s*(.85+1.2*sm((y-3)/6)+4.*sm((y-8)/7)+2.4*exp(-((z-23)/4)**2)*(s>0))
        p=vector(x,y,z)
        p[...,0]+=.6*fb(p*[.3,.52,.21])+.13*fb(p*1.67)
        M.add(p,mesh_norm(p)*s,v,u,0,.5)
    # vertical shelf under the lip, and the higher forest wall behind it
    t,u=grid(205,135)
    x=(t-.5)*26;y=-3+11.42*u
    p=vector(x,y,-.45-abs(x+.8)*.2)
    p[...,2]+=.3*fb(p*.55)+.105*fb(p*2)
    M.add(p,mesh_norm(p),t,u,0,.3)
    p=vector(x,-2+30*u,-8.5)
    p[...,2]+=1.2*fb(p*.31)
    M.add(p,mesh_norm(p),t,u,0,.7)
rocks=[]
outcrops=[]
def rock(pos,sz,level=1,m=0):
    rocks.append((pos,sz,level,m))
def boulders():
    for s in (-1,1):
        for i in range(320):
            z=R(-4,41)
            h=R(-1.,11.6)
            w=R(.5,2.6); size=R(.4,1.6)
            q=s*(.36+1.25*sm((h-4)/5)+R(-.4,1.1)+max(0,h-8)*.58)
            if s==1:q+=exp(-((z-24)/4)**2)*1.6
            a=np.array([bank(z,s)+q,h,z]);sz=[size,R(.53,2.15),w]
            rock(a,sz,2 if h<6 or i%2 else 1)
            outcrops.append((a,sz,s))
        for i in range(440):
            z=R(-3,40);d=R(.56,1.22)
            x=center(z)+s*radius(z,s)*d
            w=R(.09,.82)**1.6
            rock([x,bed(x,z),z],[w,R(.47,1.35)*w,w*R(.69,1.67)],int(w>.24),1)
    for i in range(245):
        x=R(-10,10);h=R(-1.,8)
        front=abs(x+.85)
        a=[x,h,-1.5+min(3,front*.4)+R(-.65,.45)]
        sz=[R(.55,1.91),min(8.59-h,R(.49,2.2)),R(.63,1.38)]
        if front<2.5:a[2]-=.7
        rock(a,sz,2)
        outcrops.append((np.array(a),sz,0))
    for i in range(180):
        x=R(-12,12);z=R(-8,-2.1)
        rock([x,7.5+R(-1,2.4)+max(0,abs(x)-2.)*.68,z],[R(.75,2.6),R(.68,2.39),R(.98,2)],1)
    # Channel stones
    for i in range(7800):
        z=R(4,38);x=R(-6,6)
        w=R(.19,.61)**3
        rock([x,bed(x,z)+R(-.05,.1),z],[w*1.24,w*R(.46,1),w],0,1)
    for a,sz in [([3.4,.03,10.2],[2.1,1.,2]),([-2.9,.26,13.1],[1.48,1.97,2.3]),([-1.75,.74,32.8],[1.29,1.12,1.24]),([4.2,.1,27.5],[1.45,.8,1.3]),([-3,.05,3.1],[1,.78,1.3]),([2.5,.03,2.2],[1.22,.62,1.3])]:
        rock(a,sz,3);outcrops.append((np.array(a),sz,-1 if a[0]<0 else 1))
    for k,(n,m) in enumerate([(5,7),(11,16),(19,27),(42,62)]):
        group=[r for r in rocks if r[2]==k]
        for start in range(0,len(group),240):
            g=group[start:start+240]; C=len(g)
            a=np.array([r[0] for r in g])[:,None,None,:]
            size=np.array([r[1] for r in g])[:,None,None,:]
            gravel=np.array([r[3] for r in g])[:,None,None]
            def rand(l,h):return R(l,h,(C,1,1))
            t,u=grid(n,m);phi=(t-.5)*pi;theta=u*2*pi
            power=rand(.42,.82)+gravel*.12
            v=vector(cos(phi)*cos(theta),sin(phi),cos(phi)*sin(theta))
            v=np.sign(v)*abs(v)**col(power)
            v[...,0]+=v[...,1]*rand(-.38,.38);v[...,1]+=v[...,2]*rand(-.35,.35)+v[...,0]*rand(-.25,.25)
            rot=rand(0,pi)
            v=vector(v[...,0]*cos(rot)-v[...,2]*sin(rot),v[...,1],v[...,2]*cos(rot)+v[...,0]*sin(rot))
            # Noise in pre-deformed local coordinates follows the facets around the stones.
            p=v*size
            bump=fb(v*1.84+a*2.5,4)*(.095-.044*gravel)
            p=a+p*col(1+bump)
            normal=mesh_norm(p)
            normal[:,:,0]=normal[:,:,-1]=norm(normal[:,:,0]+normal[:,:,-1])
            normal[:,0,:,:]=-Y;normal[:,-1,:,:]=Y
            M.add(p,normal,t,u,0,rand(0,1),gravel)

def tube(path,width,kind=2,sides=6,seed=None):
    C,L,_=path.shape
    if C==0:return
    tangent=norm(np.gradient(path,axis=1))
    side=norm(np.cross(tangent,[.83,0,.52]))
    other=np.cross(side,tangent)
    v,u=grid(L-1,sides)
    n=side[:,:,None,:]*col(cos(u*2*pi))+other[:,:,None,:]*col(sin(u*2*pi))
    p=path[:,:,None,:]+n*col(width)
    if seed is None:seed=R(0,1,(C,1,1))
    M.add(p,n,u,v,kind,seed,width)
plants=[]
creepers=[]
def plant(pos,size,mode=0):
    plants.append((pos,size,mode))
def forest():
    for a,sz,s in outcrops:
        top=a+Y*sz[1]*.94
        for i in range(rng.integers(1,5)):
            pos=top+R(.1,.94)*lateral(R(0,6.28))*sz[0]*.82
            if pos[1]<.04 or (abs(pos[0]+.76)<1.72 and pos[2]<1):continue
            plant(pos,R(.22,1.11)*(1.3 if i==0 else .73),rng.choice([0,1,2,3],p=[.45,.24,.22,.09]))
        if R()<.57 and a[1]>1.45:
            for i in range(rng.integers(1,5)):
                d=np.array([-s,0.,0.]) if s else np.array([0.,0.,1.])
                x=a+d*np.array(sz)*R(.82,1.14)+lateral(R(0,6.28))*.35
                if abs(x[0]+.8)>1.69:creepers.append((x+Y*sz[1]*.65,R(.89,5.4),R(.007,.032)))
    for s in (-1,1):
        for i in range(58):
            z=R(-6,40); x=bank(z,s)+s*R(.4,7.)
            base=R(3.4,8)
            if z<1:base=8.34
            tree(np.array([x+s*1.1,base-2,z]),R(8,18),R(.18,.67),s)
        # palms
        for i in range(34):
            z=R(0,39);x=bank(z,s)+s*R(-.25,1.25)
            h=R(3,10)
            t=np.linspace(0,1,20)[:,None]
            path=[x,0,z]+t*h*Y+t*(2-t)*[-s*R(.4,2.1),0,R(-1.6,1.6)]
            tube(path[None],(1-t*.48)*R(.09,.26),2,9)
            plant(path[-1],R(1.8,3.9),4)
        for i in range(380):
            z=R(1,38)
            x=bank(z,s)-s*R(-.8,.8)
            y=bed(x,z)
            if y>-.16:plant([x,y,z],R(.27,1.4),rng.choice([0,1,2,3]))
        for i in range(520):
            z=R(11,29); x=center(z)+s*radius(z,s)*R(.43,.9)
            plant([x,bed(x,z)-.11,z],R(.18,.94),6)
    for x,y,z,size in [(-1.8,1.7,32.6,1.25),(-1.29,1.44,32.61,.95),(3.15,.78,27,1.33),(3,.84,10.55,1.14),(-3.25,.56,3.65,1.26),(-2.7,.57,3.8,.75),(2.55,.56,2.4,1.14),(-2.37,1.67,13.26,.96)]:
        for i in range(5):plant(np.array([x,y,z])+R(0,.48)*lateral(R(0,6.28)),size*R(.75,1.32),[0,1,2,3,7][i])
    vines()

def tree(base,H,w,s):
    t=np.linspace(0,1,16)[:,None]
    path=base+t*H*Y+t**1.3*[-s*R(-.5,1.9),0,R(-1,1)]
    path+=np.cumsum(R(-.17,.17,path.shape),0)
    tube(path[None],w*(1-.83*t+.42*exp(-12*t)),2,9)
    A=[];W=[]
    for i in range(9):
        start=path[rng.integers(4,15)]
        d=lateral(i*2.4)*R(1.4,4.8)
        end=start+d+Y*R(1,4)
        pts=start+(end-start)*t+.44*sin(t*pi)*Y+R(-.09,.09,t.shape[:1]+(3,))
        A.append(pts);W.append(w*R(.18,.46)*(1.01-t))
        for j in range(4):
            p=pts[6+j*3]
            whorl=p+lateral(R(0,6.28))*R(.45,1.92)+Y*R(.27,1.37)
            A.append(p+(whorl-p)*t+.17*sin(t*pi)*Y);W.append(w*.14*(1.03-t))
            size=R(.5,1.21)
            aperture=whorl-np.array([.235,1,-.41])*whorl[1]
            if abs(aperture[0])>2.55+.86*sin(aperture[2]*.53) and abs(whorl[0])>1.2:
                plant(whorl,size,5)
            if j==3 and R()<.35 and abs(whorl[0])>2.1:
                creepers.append((whorl,min(whorl[1]-.2,R(2,9)),R(.008,.046)))
    tube(np.array(A),np.array(W),2,5)
def vines():
    a=np.array([c[0] for c in creepers])[:,None,:]
    h=np.array([c[1] for c in creepers])[:,None,None]
    w=np.array([c[2] for c in creepers])[:,None,None]
    t=np.linspace(0,1,19)[None,:,None]
    path=a-t*h*Y+.32*t*lateral(t[...,0]*4+a[...,0]*6)+.094*sin(16*t+a*2.7)+.034*sin(43*t+a*6.3)
    tube(path,w*(1.04-.78*t),2,4)
    for p in path[::3]:
        for q in p[1::2]:plant(q,R(.085,.29),8)

def leaves():
    # Each blade has a curved midrib and a folded, twisting surface.
    for mode,(num,L,W) in enumerate([(10,8,4),(8,8,4),(7,7,2),(11,10,4),(11,16,2),(22,2,1),(9,6,2),(9,7,4),(3,4,2)]):
        g=[r[:2] for r in plants if r[2]==mode]
        print('rosettes',mode,len(g),flush=True)
        if not g:continue
        for start in range(0,len(g),240):
            group=g[start:start+240]
            P=np.repeat(np.array([r[0] for r in group]),num,axis=0)[:,None,:]
            H=np.repeat([r[1] for r in group],num)[:,None,None]
            N=len(P)
            def rand(a=0,b=1):return R(a,b,(N,1,1))
            a=(np.repeat(R(0,6.28,len(group)),num)[:,None,None]+np.arange(N).reshape(-1,1,1)*2.399+rand(-.28,.28))
            D=lateral(a[...,0]); B=np.cross(D,Y)
            length=H*rand(.55,1.24)
            k=rand()
            slope=rand(.55,1.49)
            arch=rand(.39,1.26)
            ext=.42+.72*k
            wide=rand(.105,.195)
            if mode==1:wide*=1.46;slope*=.8;arch*=.92
            if mode==4:
                length*=np.where((P[...,2:]>24)&(P[...,0:1]>0),.63,.88)
            if mode in (2,4):wide*=1.47;slope*=.94;arch*=1.18;ext+=.13
            if mode==3:wide*=.35;slope*=1.18
            if mode==5:wide*=1.52;slope=rand(-.42,1.);arch*=.56;ext=rand(.45,1.22)
            if mode==6:wide*=.29;slope=rand(.8,1.45);arch*=.42;ext*=.54
            if mode==7:wide*=.74;slope*=1.44;arch*=.52;ext*=.56
            if mode==8:wide*=1.8;slope*=.48
            t=np.linspace(0,1,L+1)[None,:,None]
            def axis(t):return P+length*(D*ext*t*(.64+.36*t)+Y*(slope*t-arch*t*t)+B*randarb*t*t)
            randarb=rand(-.27,.27)
            mid=axis(t)
            if mode in (2,4):
                tube(mid,length*(.009-.008*t),3,4)
                # individually inclined pinnae on paired sides of each frond
                count=13 if mode==2 else 27
                times=np.linspace(.12,.986,count)[None,:,None]+R(-.013,.013,(N,count,1))
                for side in [-1,1]:
                    outset=axis(times)
                    span=length*wide*1.52*(sin(times*pi)**.63)
                    delta=span*(B*side+D*(.23+.68*times)+Y*R(-.63,.18,(N,count,1)))
                    j,u=grid(2 if mode==2 else 4,1 if mode==2 else 2)
                    j=col(j);u=col(u)
                    p=outset.reshape(-1,1,1,3)+j*delta.reshape(-1,1,1,3)+Y*(span.reshape(-1,1,1,1)*(.57*j*(1-j)-.18*j*j))
                    p=p+(u-.5)*np.repeat((length*D*1.2/count)[:,None],count,axis=1).reshape(-1,1,1,3)*(.77+.64*sin(j*pi)-.74*j)
                    M.add(p,mesh_norm(p),u[...,0],j[...,0],5,R(0,1,(N*count,1,1)),mode)
                continue
            twist=rand(-.64,.64)+t*rand(-.69,.69)
            if mode==5:twist*=2
            across=B*cos(twist)+Y*sin(twist)
            side=np.linspace(-1,1,W+1)[None,None,:,None]
            shape=(.014+sin(pi*t)**(.62 if mode!=1 else .5))
            if mode==1:shape*=1.31-.94*t
            if mode==5:shape=.59+shape*.62
            if mode==6:shape=.86-.59*t+.4*shape
            width=length*wide*shape
            fold=Y*rand(-.55,.15)+D*rand(-.25,.1)
            p=mid[:,:,None]+width[:,:,None]*(side*across[:,:,None]+abs(side)*fold[:,:,None])
            p+=Y*side**2*(width*.076*sin(t*24+a*17))[:,:,None]
            if W==1:n=norm(np.cross(across,np.gradient(mid,axis=1)))[:,:,None]
            else:n=mesh_norm(p)
            M.add(p,n,(side[...,0]+1)*.5,t,4,rand(),mode)
            if mode==7:
                # A rising spike with alternating scarlet and gold bracts
                j=np.arange(len(P))%num<3
                path=P+Y*t*length*1.12+D*.29*t*length
                tube(path[j],(length*(.009-.006*t))[j],3,5)
                for row in range(6):
                    v,u=grid(5,4);u=(u-.5)*2;ang=col(a)+pi*row+.25
                    d=lateral(ang[...,0])
                    b=P[:,None]+(Y*1.12+D[:,None]*.29)*col(length)*(.58+.074*row)
                    p=b+col(length)*(.23*col(v)*d+Y*(.047*col(v)+.146*col(v*v))+.056*col(u*sin(pi*v)**.55)*np.cross(d,Y)-Y*.037*col(u*u*sin(pi*v)))
                    j=np.arange(len(p))%num<3
                    M.add(p[j],mesh_norm(p[j]),u,v,6,rand()[j],row)
        if M.n>1200000:M.save('plants'+str(mode))
    if M.n:M.save('plants9')

if __name__=='__main__':
    Path('work').mkdir(exist_ok=True)
    ground()
    boulders()
    M.save('earth')
    forest()
    M.save('trees')
    leaves()
