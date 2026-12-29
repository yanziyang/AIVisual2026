"""Parametric surfaces, rigid parts and skinning indices. Z up, +X down the pier."""
import numpy as np
from math import *
from functools import lru_cache
from contextlib import contextmanager
from scipy.interpolate import PchipInterpolator, CubicSpline
import random
v=np.asarray
X,Y,Z=np.eye(3)
I=np.eye(4)
def unit(x):
    return x/np.maximum(1.e-14,np.sqrt((x*x).sum(axis=-1,keepdims=True)))
def T(*xyz):
    m=I.copy();m[:3,3]=xyz[0] if len(xyz)==1 else xyz;return m
def S(x,y=None,z=None):
    return np.diag((x,y if y!=None else x,z if z!=None else x,1))
def R(axis,t):
    a,b,c=axis;sn=sin(t);cs=cos(t);om=1-cs
    return np.array([[cs+a*a*om,a*b*om-c*sn,a*c*om+b*sn,0],[a*b*om+c*sn,cs+b*b*om,b*c*om-a*sn,0],[a*c*om-b*sn,b*c*om+a*sn,cs+c*c*om,0],[0,0,0,1]])
def rx(t):return R(X,t)
def ry(t):return R(Y,t)
def rz(t):return R(Z,t)
def pivot(p,rot):return T(p)@rot@T(-v(p))
def basis(a,b,c,origin=(0,0,0)):
    m=I.copy();m[:3,:3]=np.array([a,b,c]).T;m[:3,3]=origin;return m
def point(m,p):return m[:3,:3]@p+m[:3,3]
def smooth(a,b,x):
    f=max(0.,min(1.,(x-a)/(b-a)));return f*f*(3.-2.*f)
def blend(a,b,f):return a*(1-f)+b*f
def interp(k,t):
    for (a,x),(b,y) in zip(k,k[1:]):
        if t<=b:return blend(x,y,smooth(a,b,t))
    return k[-1][1]
def align(a,b):
    d=v(b)-a;l=np.linalg.norm(d);d/=l
    e=unit(np.cross(d,Y if abs(d[1])<.92 else X))
    return basis(d,e,np.cross(d,e),a)@S(l,1,1)
def mat(col,rough=.48,metal=0.,kind=0):
    return (col,rough,metal,kind)
def tint(m,f):
    c,r,g,k=material(m)
    return (c*f,r,g,k)
@lru_cache(None)
def rgb(h):
    return (np.array(list(bytes.fromhex(h)))/255.)**2.2
def material(m):
    if isinstance(m,str):m=mat(m)
    c,r,g,k=m
    return (rgb(c) if isinstance(c,str) else v(c),r,g,k)
@lru_cache(None)
def faces(h,w,loopu,loopv):
    a=np.arange(h*w,dtype='i4').reshape(h,w)
    if loopu:a=np.vstack((a,a[:1]))
    if loopv:a=np.hstack((a,a[:,:1]))
    return np.stack([a[:-1,:-1],a[1:,:-1],a[1:,1:],a[:-1,:-1],a[1:,1:],a[:-1,1:]],-1).ravel()
def delta(p,axis,wrap):
    if wrap:return np.roll(p,-1,axis)-np.roll(p,1,axis)
    return np.gradient(p,axis=axis)
def cross(a,b):
    return np.cross(a,b)
def normals(p,lu,lv):
    return unit(cross(delta(p,0,lu),delta(p,1,lv)))
class Model:
    def __init__(self):
        self.groups=[];self.bones={'world':0};self.b=0;self.M=I
        self.items=[];self.tris=[];self.count=0
    def bone(self,name):
        return self.bones.setdefault(name,len(self.bones))
    @contextmanager
    def part(self,name=None,m=None):
        old=self.b,self.M
        if name!=None:self.b=self.bone(name)
        if m is not None:self.M=self.M@m
        yield
        self.b,self.M=old
    def commit(self,label='set'):
        if not self.count:return
        a=np.concatenate(self.items);idx=np.concatenate(self.tris)
        self.groups.append((label,a,idx))
        self.count=0;self.items=[];self.tris=[]
    def mesh(self,p,n,f,m,bones=None,col=None):
        c,r,g,k=material(m)
        a=np.empty((p.size//3,14),np.float32)
        a[:,:3]=p.reshape(-1,3)@self.M[:3,:3].T+self.M[:3,3]
        a[:,3:6]=n.reshape(-1,3)@self.M[:3,:3].T
        a[:,6:9]=c if col is None else c*col.reshape(-1,3)
        a[:,9:12]=(r,g,k);a[:,12]=self.b if bones is None else bones.ravel();a[:,13]=0
        self.items.append(a);self.tris.append(f+self.count);self.count+=len(a)
    def grid(self,p,m,loop=False,wrap=True,flip=False,n=None,bones=None,col=None):
        if n is None:n=normals(p,loop,wrap)
        self.mesh(p,-n if flip else n,faces(*p.shape[:2],loop,wrap),m,bones,col)
    def egg(self,c,r,m,rot=I,n=20,h=None):
        if np.isscalar(r):r=(r,)*3
        q=sphere(n,h or max(6,n*2//3))
        self.grid((q*r)@rot[:3,:3].T+c,m,n=unit(q/r)@rot[:3,:3].T)
    def block(self,c,size,m,rot=I):
        p,n,f=cube()
        self.mesh((p*size)@rot[:3,:3].T+c,n@rot[:3,:3].T,f,m)
    def lathe(self,o,axis,profile,m,n=32,flip=False):
        """Revolve (axial distance,radius) pairs."""
        d=unit(v(axis));u=unit(cross(d,Y if abs(d[1])<.9 else Z));w=cross(d,u)
        a=np.arange(n)*(tau/n);x,r=v(profile).T
        p=o+d*x[:,None,None]+(u*np.cos(a[:,None])+w*np.sin(a[:,None]))*r[:,None,None]
        self.grid(p,m,flip=not flip)
    def rod(self,a,b,r,m,n=10,r2=None,caps=True):
        d=v(b)-a;l=np.linalg.norm(d)
        if l<1e-7:return
        r2=r if r2 is None else r2
        p=[(0,r),(l,r2)]
        if caps:p=[(0,1.e-5),(0,r*.96)]+p+[(l,r2*.96),(l,1.e-5)]
        self.lathe(a,d,p,m,n)
    def ring(self,c,axis,r,t,m,n=48,h=10,span=None):
        d=unit(v(axis));u=unit(cross(d,Z if abs(d[2])<.9 else Y));w=cross(d,u)
        a=(np.linspace(*span,n) if span else np.arange(n)*(tau/n))[:,None,None]
        b=np.arange(h)[:,None]*(tau/h)
        e=np.cos(a)*u+np.sin(a)*w
        norm=e*np.cos(b)+d*np.sin(b)
        self.grid(c+r*e+t*norm,m,loop=not span,n=norm)
    def tube(self,ctrl,r,m,n=10,steps=0,ref=None,flat=1.,bones=None):
        p=v(ctrl,dtype=float)
        if steps:
            dist=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
            a=np.linspace(0,dist[-1],steps)
            p=CubicSpline(dist,p,bc_type='natural')(a)
            if not np.isscalar(r):r=PchipInterpolator(dist,r)(a)
        t=unit(np.gradient(p,axis=0))
        if ref is None:ref=np.eye(3)[np.argmin(np.max(np.abs(t),axis=0))]
        u=unit(cross(t,ref));w=cross(t,u)
        b=np.arange(n)[:,None]*(tau/n)
        q=p[:,None,:]+v(r).reshape(-1,1,1)*(u[:,None,:]*np.cos(b)+w[:,None,:]*np.sin(b)*flat)
        self.grid(q,m,flip=True,bones=bones)
    def loft(self,ctrl,m,n=40,steps=44,axis=2,paint=None):
        """Cross sections (height, center U,V, radius U,V)."""
        ctrl=v(ctrl)
        a=np.linspace(ctrl[0,0],ctrl[-1,0],steps)
        b=np.arange(n)[None,:]*tau/n
        u,w,h,j=PchipInterpolator(ctrl[:,0],ctrl[:,1:])(a).T[:,:,None]
        q=np.stack([u+np.cos(b)*h,w+np.sin(b)*j,np.broadcast_to(a[:,None],(steps,n))],-1)
        self.grid(np.roll(q,axis-2,axis=-1),m,flip=True,col=paint(q) if paint else None)
@lru_cache(None)
def sphere(n,h):
    a=np.linspace(-pi/2+.0001,pi/2-.0001,h+1)[:,None];b=np.arange(n)[None,:]*(tau/n)
    return np.stack([np.cos(a)*np.cos(b),np.cos(a)*np.sin(b),np.broadcast_to(np.sin(a),(h+1,n))],-1)
@lru_cache(None)
def cube():
    p=[];norm=[]
    for d in (X,Y,Z,-X,-Y,-Z):
        e=np.roll(d,1);w=np.roll(d,2)
        p.extend([(d+e+w)/2,(d-e+w)/2,(d-e-w)/2,(d+e-w)/2]);norm.extend([d]*4)
    return v(p),v(norm),(np.arange(6,dtype='i4')[:,None]*4+[0,1,2,0,2,3]).astype('i4').ravel()

