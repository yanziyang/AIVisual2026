import numpy as np, math, random
from math import pi, sin, cos, sqrt, atan2
from functools import lru_cache
V=lambda *x: np.asarray(x,float)
X,Y,Z=np.eye(3)
tau=2*pi
def unit(a):return a/np.maximum(1e-10,np.linalg.norm(a,axis=-1,keepdims=True))
def rot(a,t):
    x,y,z=unit(np.array(a)); k=np.array([[0,-z,y],[z,0,-x],[-y,x,0]])
    return np.eye(3)+sin(t)*k+(1-cos(t))*(k@k)
def axes(n):
    n=unit(np.array(n)); u=unit(np.cross(Y if abs(n[1])<.9 else Z,n))
    return np.stack([u,np.cross(n,u),n],1)
def sp(x,p):return np.sign(x)*np.abs(x)**p
@lru_cache(None)
def faces(h,w):
    a=np.arange(h*w,dtype='i4').reshape(h,w)[:-1,:-1].reshape(-1,1)
    return (a+np.array([0,1,w,w,1,w+1],'i4')).ravel()
D=(.06,.085,.115); STEEL=(.27,.32,.36); GOLD=(.85,.39,.105)
RED=(15,.04,.012); ICE=(2.9,8,11); WARM=(7.3,3.8,1.45); WHITE=(6,6.6,6.4)
PLATE,WINDOW,LAMP,SIGN,ROAD,WATER,PAINT,GLASS,METAL,TAIL,DRIVE,HOLO,GRID,SKIN,BEACON=range(15)
class Mesh:
    def __init__(self):
        self.vert=[];self.ind=[];self.num=0;self.R=np.eye(3);self.T=np.zeros(3)
    def add(self,p,n,uv,f,c,m):
        a=np.empty((p.size//3,12),'f4')
        a[:,:3]=p.reshape(-1,3)@self.R.T+self.T
        a[:,3:6]=n.reshape(-1,3)@self.R.T
        a[:,6:8]=uv.reshape(-1,2); a[:,8:11]=c;a[:,11]=m
        self.vert.append(a);self.ind.append(f+self.num); self.num+=len(a)
    def arrays(self):return np.concatenate(self.vert),np.concatenate(self.ind)
    def surface(self,p,c=D,m=PLATE,n=None,uv=None):
        h,w=p.shape[:2]
        if n is None:
            dv,du=np.gradient(p,axis=(0,1)); n=unit(np.cross(du,dv))
        if uv is None:uv=np.stack(np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h)),axis=2)
        self.add(p,n,uv,faces(h,w),c,m)
    def quad(self,pos,u,v,c=D,m=PLATE):
        u=np.array(u);v=np.array(v)
        p=np.array([pos-u*.5-v*.5,pos+u*.5-v*.5,pos-u*.5+v*.5,pos+u*.5+v*.5])
        self.add(p,unit(np.cross(u,v))[None],np.array([[0,0],[1,0],[0,1],[1,1]]),faces(2,2),c,m)
    def box(self,pos,size,c=D,m=PLATE,R=None):
        p=bp*size;n=bn
        if R is not None:p=p@R.T;n=n@R.T
        self.add(p+pos,n,buv,bf,c,m)
    def beam(self,a,b,w,c=D,m=PLATE,h=None):
        d=np.subtract(b,a);self.box(a+.5*d,(w,h or w,np.linalg.norm(d)),c,m,axes(d))
    def lathe(self,pos,axis,profile,c=D,m=PLATE,N=48,arc=(0,tau),smooth=False):
        A=axes(axis);t=np.linspace(*arc,N+1)
        circle=np.outer(np.cos(t),A[:,0])+np.outer(np.sin(t),A[:,1])
        z,r=np.array(profile).T
        if not smooth:
            z=np.stack((z[:-1],z[1:]),axis=1).ravel();r=np.stack((r[:-1],r[1:]),axis=1).ravel()
            dz=np.repeat(z[1::2]-z[::2],2);dr=np.repeat(r[1::2]-r[::2],2)
        else: dz=np.gradient(z);dr=np.gradient(r)
        p=pos+r[:,None,None]*circle+np.outer(z,A[:,2])[:,None,:]
        n=unit(dz[:,None,None]*circle-np.outer(dr,A[:,2])[:,None,:])
        self.surface(p,c,m,n)
    def cyl(self,pos,axis,r,d,c=D,m=PLATE,N=24):
        self.lathe(pos,axis,[(-d/2,0),(-d/2,r),(d/2,r),(d/2,0)],c,m,N)
    def ring(self,pos,axis,r,w,c=D,m=PLATE,N=64,arc=(0,tau),depth=None):
        d=(depth or w)*.5;a=r-w*.5;b=r+w*.5
        self.lathe(pos,axis,[(-d,a),(-d,b),(d,b),(d,a),(-d,a)],c,m,N,arc)
    def tube(self,path,r,c=D,m=PLATE,N=8):
        p=np.array(path);t=unit(np.gradient(p,axis=0))
        a=unit(np.cross(t,np.eye(3)[np.argmin(np.max(abs(t),axis=0))]));b=np.cross(t,a)
        u=np.linspace(0,tau,N+1)[None,:,None]
        n=a[:,None,:]*np.cos(u)+b[:,None,:]*np.sin(u)
        self.surface(p[:,None,:]+r*n,c,m,n)
    def egg(self,pos,size,c=D,m=PLATE,R=None,N=48,pow=1):
        u,v=np.meshgrid(np.linspace(0,tau,N+1),np.linspace(-pi/2,pi/2,N//2+1))
        p=np.stack([np.cos(u)*np.cos(v),np.sin(v),np.sin(u)*np.cos(v)],2)
        n=unit(sp(p,2-pow)/size);p=sp(p,pow)*size
        if R is not None:p=p@R.T;n=n@R.T
        self.surface(p+pos,c,m,n)
bp=[];bn=[];bf=[];buv=[]
for i,a in enumerate((X,Y,Z)):
    b=np.roll(a,1);d=np.roll(a,2)
    for s in (-1,1):
        bf.extend(faces(2,2)+len(bp))
        for j in [-1,1]:
            for k in [-1,1]:
                bp.append(.5*(a*s+b*s*k+d*j));bn.append(a*s);buv.append([(k+1)*.5,(j+1)*.5])
bp=np.array(bp);bn=np.array(bn);bf=np.array(bf);buv=np.array(buv)
