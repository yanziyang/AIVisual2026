"""Geometry in decimetres. Y is up. The squirrel runs along positive Z."""
import numpy as np
from math import *
from pathlib import Path
import os
home=Path(__file__).resolve().parent
os.chdir(home.parent)
def v(*a):return np.array(a,dtype=float)
X,Y,Z=np.eye(3)
O=X*0
def unit(a):return a/np.maximum(1e-10,np.linalg.norm(a,axis=-1,keepdims=True))
def R(axis,angle):
    x,y,z=unit(axis)
    a=np.array([[0,-z,y],[z,0,-x],[-y,x,0]])
    return np.eye(3)+a*sin(angle)+(1-cos(angle))*a@a
def rx(a):return R(X,a)
def ry(a):return R(Y,a)
def rz(a):return R(Z,a)
def mat(p=O,r=np.eye(3),s=1):
    m=np.eye(4);m[:3,:3]=r*s;m[:3,3]=p
    return m
def seg(a,b,r=1):
    d=b-a;up=unit(d);side=unit(np.cross(up,X if abs(up[0])<.96 else Z))
    return mat((a+b)/2,np.stack([side,up,np.cross(side,up)],1),v(r,np.linalg.norm(d),r))
def mix(a,b,u):return a+(b-a)*u
def smooth(x):x=np.clip(x,0,1);return x*x*(3-2*x)
def ease(a,b,t):return smooth((t-a)/(b-a))
def grid(n,m):
    i=(np.arange(n)[:,None]*(m+1)+np.arange(m)).reshape(-1,1)
    return (i+[0,1,m+1,1,m+2,m+1]).ravel()
def rings(p):
    d=np.gradient(p,axis=0)
    n=unit(np.cross(np.gradient(p,axis=1),d))
    return n
def sphere(u,t):
    a=tau*u;b=pi*(t-.5)
    return np.stack([np.sin(a)*np.cos(b),np.sin(b),np.cos(a)*np.cos(b)],-1)
def coords(n,m):
    t,u=np.mgrid[0:n+1,0:m+1];return u/m,t/n
def expand(a,b):return np.broadcast_to(a,b.shape[:-1]+(3,))
class Mesh:
    def __init__(self,seed=41):
        self.rng=np.random.default_rng(seed)
        self.data=[];self.idx=[];self.count=0;self.b=0
    def add(self,p,n,c,k,idx=None,uv=None,b=None):
        p=np.asarray(p);q=p.reshape(-1,3)
        data=np.empty((len(q),14),'f')
        data[:,:3]=q
        data[:,3:6]=expand(n,p).reshape(-1,3)
        data[:,6:9]=expand(c,p).reshape(-1,3)
        data[:,9:12]=q if uv is None else expand(uv,p).reshape(-1,3)
        data[:,12]=k;data[:,13]=self.b if b is None else (np.broadcast_to(b,p.shape[:-1])).ravel()
        if idx is None:idx=np.arange(len(q))
        self.data.append(data);self.idx.append(np.asarray(idx,dtype='u4').ravel()+self.count)
        self.count+=len(q)
    def ball(self,p,r,c,k=0,A=np.eye(3),res=16,hair=None,warp=None):
        p=np.array(p);r=np.array(r)
        def surf(u,t):
            n=sphere(u,t)
            a=n if warp is None else warp(n.copy())
            col=c(n) if callable(c) else expand(c,n)
            return p+(a*r)@A.T,unit(n/r)@A.T,col,n
        q,n,col,coord=surf(*coords(res,res*2))
        self.add(q,n,col,k,grid(res,res*2),coord)
        if hair:
            count,length,flow=hair[:3]
            rng=self.rng
            q,n,col,coord=surf(rng.random(count),np.arcsin(rng.uniform(-1,1,count))/pi+.5)
            d=flow(coord) if callable(flow) else flow
            self.coat(q,n,col,length,d,*hair[3:])
    def coat(self,q,n,col,length,flow,width=.004,jitter=.16):
        rng=self.rng;N=len(q)
        h=length*rng.uniform(.58,1.28,(N,1))
        d=expand(flow,q)
        d=unit(d-n*np.sum(d*n,-1,keepdims=True)+n*.48+rng.normal(0,jitter,q.shape))
        side=unit(np.cross(d,rng.normal(size=q.shape)))*rng.uniform(.27,.78,(N,1))*width
        root=q-n*.002
        p=np.stack((root-side,root+side,q+d*h),1)
        c=col*rng.lognormal(-.025,.265,(N,1))
        self.add(p,unit(n+.16*d)[:,None,:],c[:,None,:]*np.array([.68,.68,1.38])[None,:,None],1,uv=d[:,None,:])
    def tube(self,pts,rad,col,k=0,m=9,axis=None):
        a=np.array(pts)
        d=unit(np.gradient(a,axis=0))
        if axis is None:axis=np.eye(3)[np.argmin(abs(d[0]))]
        s=unit(np.cross(d,axis));w=np.cross(d,s)
        u,t=coords(len(a)-1,m)
        n=s[:,None,:]*np.cos(tau*u)[...,None]+w[:,None,:]*np.sin(tau*u)[...,None]
        p=a[:,None,:]+np.broadcast_to(rad,(len(a),))[:,None,None]*n
        self.add(p,n,col,k,grid(len(a)-1,m),np.stack([u,t,t*0],2))
    def export(self,name):
        d=np.concatenate(self.data);idx=np.concatenate(self.idx)
        print(name,len(d),'vertices',len(idx)//3,'triangles',flush=True)
        np.save('work/'+name+'-v',d);np.save('work/'+name+'-i',idx)
