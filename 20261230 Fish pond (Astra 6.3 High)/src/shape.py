"""Mesh building blocks. Right-handed coordinates, metres, Z up."""
import numpy as np
from numpy import sin,cos,pi,sqrt,exp
from math import tau
from functools import lru_cache
A=np.asarray
Z=A([0.,0.,1.])
def unit(v):
    return v/np.maximum(1.e-10,np.linalg.norm(v,axis=-1,keepdims=True))
def xyz(x,y,z):
    return np.stack(np.broadcast_arrays(x,y,z),-1)
def uvgrid(m,n):
    return np.linspace(0,1,m+1)[:,None],np.linspace(0,1,n+1)[None,:]
def vec(a):
    return xyz(cos(a),sin(a),0)
def axis(v):
    return unit(np.cross(v,Z if abs(v[2])<.95 else [0,1,0]))
@lru_cache(None)
def grididx(m,n):
    i=(np.arange(m)[:,None]*(n+1)+np.arange(n)[None,:]).flatten()
    return (i[:,None]+A([0,n+1,1,1,n+1,n+2])).astype('i').flatten()
class Mesh:
    def __init__(self):
        self.v,self.i,self.size=[],[],0
    def put(self,p,n,c,mat,u=0,v=0,idx=None):
        dims=p.shape[:-1]
        if idx is None: idx=grididx(dims[-2]-1,dims[-1]-1)
        if len(dims)==3:idx=(idx[None,:]+(np.arange(dims[0])*dims[1]*dims[2])[:,None]).ravel()
        x=np.empty((*dims,12),'f')
        x[...,:3]=p
        x[...,3:6]=n
        x[...,6:9]=c
        x[...,9]=mat
        x[...,10]=u
        x[...,11]=v
        self.v.append(x.reshape(-1,12))
        self.i.append((idx+self.size).astype('i'))
        self.size+=self.v[-1].shape[0]
    def surface(self,p,c,mat,u=0,v=0,flip=1,wrap=False):
        du,dv=np.gradient(p,axis=(-3,-2))
        if wrap:dv[...,0,:]=dv[...,-1,:]=p[...,1,:]-p[...,-2,:]
        n=unit(np.cross(du,dv))*flip
        self.put(p,n,c,mat,u,v)
    def blob(self,o,r,c,mat=0,m=10,n=16,ang=0,rough=0,seed=0):
        u,v=uvgrid(m,n)
        a,b=(u-.5)*(pi-.0002),v*tau
        d=xyz(cos(a)*cos(b),cos(a)*sin(b),sin(a))
        h=d[...,0]*4+d[...,1]*3+seed
        f=1+rough*(.6*sin(h)*sin(d[...,2]*4+seed)+.3*cos(d[...,1]*6+seed)*cos(d[...,0]*5)+.1*sin(h*4))
        p=d*r*f[...,None]
        p=o+p[...,0,None]*vec(ang)+p[...,1,None]*vec(ang+pi/2)+p[...,2,None]*Z
        self.surface(p,c,mat,u,v,-1,True)
    def rod(self,a,b,r,s,c,mat=0,n=8):
        d=unit(A(b)-a)
        x=axis(d)
        u,v=uvgrid(1,n)
        normal=x*cos(tau*v)[...,None]+np.cross(d,x)*sin(tau*v)[...,None]
        p=a+(A(b)-a)*u[...,None]+normal*(r+(s-r)*u)[...,None]
        self.put(p,normal,c,mat,u,v)
    def data(self):
        return np.concatenate(self.v),np.concatenate(self.i)
def cluster(mesh,base,tip,width,col,mat,side=None,bend=None):
    # Each blade has a distinct crease, taper and light-catching tip.
    d=tip-base
    if side is None:side=unit(np.cross(d,Z))
    if bend is None:bend=0*d
    p=np.stack([base-side*width,base+side*width,base+.49*d+.8*width*side+bend,
                tip,base+.49*d-.8*width*side+bend,base+.43*d+Z*width*.48+bend],1)
    normal=unit(np.cross(side,d))
    normal=np.where(normal[:,2:3]<0,-normal,normal)
    normals=unit(normal[:,None,:]+side[:,None,:]*A([-.38,.38,.38,.1,-.38,0])[None,:,None])
    mesh.put(p[:,None],normals[:,None],col[:,None,None],mat,A([0.,0,.5,1,.5,.43]),A([-1,1,1,0,-1,0]),A([0,1,5,1,2,5,2,3,5,3,4,5,4,0,5]))
