"""Z up, forward +Y. Indexed meshes with local UVs, vertex cavity and smooth normals."""
import numpy as np
from math import *
V=lambda *v:np.array(v,float)
def unit(x):return x/(np.linalg.norm(x,axis=-1,keepdims=True)+1.e-30)
def R(a,b=0,c=0):
    x,y,z=np.radians([a,b,c]);cx,cy,cz=np.cos([x,y,z]);sx,sy,sz=np.sin([x,y,z])
    return np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])
I=np.eye(3)
def align(d):
    n=unit(np.array(d));u=unit(np.cross([0,1,0] if abs(n[1])<.95 else [0,0,1],n))
    return np.stack([u,np.cross(n,u),n],1)
def pose(t=(0,0,0),rot=I):
    m=np.eye(4);m[:3,:3]=rot;m[:3,3]=t;return m
def M(hex,rough=.4,metal=.0,light=0,mode=0):
    return (*((np.frombuffer(bytes.fromhex(hex),np.uint8)/255.)**2.2),rough,metal,light,mode)
ink=M('111922',.32,.38)
rubber=M('171d20',.65)
tire=M('090d12',.64)
steel=M('636d76',.28,.8)
titan=M('373f49',.33,.78)
brass=M('ce8d43',.22,.84)
chrome=M('ccd3d4',.18,.94)
orange=M('ff5a0b',.29,.3,0,1)
red=M('c83909',.33,.42,0,1)
ivory=M('e5e5da',.32,.32,0,1)
glass=M('081721',.085,.26,0,2)
white=M('fff1cf',.28,0,9)
blue=M('79eaff',.2,0,9)
stop=M('ff2916',.25,0,12)
gold=M('ff8b2d',.22,0,6)
green=M('35ffbc',.27,0,7)
def quadindices(h,w):
    a=(np.arange(h-1)[:,None]*w+np.arange(w-1)).ravel().astype('i4')
    return (a[:,None]+np.array([0,1,w,1,w+1,w],dtype='i4')).ravel()
class Mesh:
    def __init__(s):
        s.v=[];s.f=[];s.n=0
    def add(s,p,n,m,uv=None,ao=1,rot=I,c=(0,0,0)):
        h,w,_=p.shape
        if uv is None:
            uv=np.stack(np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h)),2)
        a=np.empty((h,w,16),'f4')
        a[:,:,:3]=p@rot.T+c;a[:,:,3:6]=n@rot.T;a[:,:,6:8]=uv
        a[:,:,8:15]=m;a[:,:,15]=ao
        s.v.append(a.reshape(-1,16));s.f.append(s.n+quadindices(h,w));s.n+=w*h
    def data(s):return np.concatenate(s.v),np.concatenate(s.f)
    def box(s,c,size,m,b=0,rot=I,k=3,ao=1):
        size=np.array(size)*.5;b=min(b,min(size)*.9999);q=size-b
        def grid(i):
            a=size[i]
            if not b:return [-a,a]
            u=np.tan(np.linspace(0,pi/4,k+1))*b+q[i]
            return np.r_[-u[::-1],u]
        for j in range(3):
            a=(j+1)%3;l=(j+2)%3;u,v=np.meshgrid(grid(a),grid(l))
            for d in [-1,1]:
                p=np.empty((*u.shape,3));p[:,:,j]=size[j]*d;p[:,:,a]=u*d;p[:,:,l]=v
                if b:
                    center=np.clip(p,-q,q);n=unit(p-center);p=center+b*n
                else:n=np.eye(3)[j]*d
                s.add(p,n,m,ao=ao,rot=rot,c=c)
    def sheet(s,c,size,m,rot=I,uv=(0,0,1,1),ao=1):
        x,y=np.array(size)/2
        p=np.array([[[-x,-y,0],[x,-y,0]],[[-x,y,0],[x,y,0]]])
        s.add(p,I[2],m,np.stack(np.meshgrid(uv[::2],uv[1::2]),2),ao,rot,c)
    def lathe(s,c,path,m,rot=I,k=48,angles=(0,360),smooth=False,ao=1):
        a=np.linspace(*np.radians(angles),k+1)
        p=np.array(path,float);r,z=p.T[:2]
        cs=np.stack((np.cos(a),np.sin(a),0*a),1)
        pts=cs[None]*r[:,None,None]+I[2]*z[:,None,None]
        n=unit(np.diff(z)[:,None,None]*cs-np.diff(r)[:,None,None]*I[2])
        if smooth:n=unit(np.concatenate([n[:1],n])+np.concatenate([n,n[-1:]]))
        else:
            pts=pts.repeat(2,axis=0)[1:-1];n=n.repeat(2,axis=0)
        s.add(pts,n,m,ao=ao,rot=rot,c=c)
    def cyl(s,c,r,h,m,b=0,rot=I,k=40):
        z=h*.5;b=min(.9*z,b,r*.9)
        p=[(0,-z),(r-b,-z)]
        if b:p.extend([(r,-z+b),(r,z-b)])
        p.extend([(r-b,z),(0,z)])
        s.lathe(c,p,m,rot,k)
    def ring(s,c,r,t,h,m,b=0,rot=I,k=64,angles=(0,360)):
        z=h*.5;u=r-t;b=min(b,.49*t,.99*z)
        p=[(u+b,-z),(r-b,-z),(r,-z+b),(r,z-b),(r-b,z),(u+b,z),(u,z-b),(u,-z+b),(u+b,-z)] if b else [(u,-z),(r,-z),(r,z),(u,z),(u,-z)]
        s.lathe(c,p,m,rot,k,angles)
    def rod(s,a,b,r,m,k=12):
        v=np.array(b)-a;s.cyl(a+.5*v,r,np.linalg.norm(v),m,rot=align(v),k=k)
    def ball(s,c,size,m,rot=I,k=32):
        u,v=np.meshgrid(np.linspace(0,2*pi,k+1),np.linspace(-pi/2,pi/2,k//2+1))
        n=np.stack([np.cos(v)*np.cos(u),np.cos(v)*np.sin(u),np.sin(v)],2)
        s.add(n*size,unit(n/size),m,rot=rot,c=c)
    def tube(s,path,r,m,k=10):
        p=np.array(path,float);t=unit(np.gradient(p,axis=0));u=align(t[0])[:,0];basis=[]
        for a in t:
            v=unit(np.cross(a,u));u=np.cross(v,a);basis.append([u,v])
        h=np.linspace(0,2*pi,k+1);n=np.stack([np.cos(h),np.sin(h)],1)@np.array(basis)
        s.add(p[:,None,:]+r*n,n,m)
    def wire(s,path,r,m,k=10):
        a,b,c,d=np.array(path);u=np.linspace(0,1,21)[:,None];v=1-u
        s.tube(v**3*a+3*v*v*u*b+3*v*u*u*c+u**3*d,r,m,k)
    def badge(s,c,size,i,rot=I,light=0):
        s.sheet(c,size,M('ffffff',.42,.2,light,10+i),rot)
F=R(90,0,180)
B=R(90)
