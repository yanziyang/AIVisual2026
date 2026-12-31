"""Anchor cliff plantings on actual stone facets, a second growth pass."""
import numpy as np
from grove import R,rng,M,Y,plant,plants,creepers,vines,tube,lateral,norm,grid,col,leaves,sm
from pathlib import Path
from math import pi

world=np.memmap('work/earth.v',mode='r',dtype='f').reshape(-1,11)
p=world[:,:3]; normals=world[:,3:6]
x,y,z=p.T
mask=(y>.15)&(y<10.7)&(np.abs(x)<8.2)&(world[:,8]==0)&(normals[:,1]>-.29)
mask&=((z<3.6)&(normals[:,2]>.08)&(np.abs(x+.82)>1.23) | ((z>=3.6)&(x*normals[:,0]<-.1)))
def choose(ex,count):
    ids=np.flatnonzero(mask&ex)
    return rng.choice(ids,count)
ids=np.concatenate([choose((z<4)&(z>-.6),850),choose(z>=4,1460)])
for i in ids:
    a=p[i].copy();n=normals[i]
    scale=R(.25,.9)**1.73
    if z[i]<4:scale*=.86
    if abs(x[i]+.88)<2.15 and z[i]<3.1:scale*=.58
    a-=n*.021
    for j in range(rng.integers(1,4)):
        mode=rng.choice([0,1,2,3,8],p=[.23,.25,.067,.22,.233])
        plant(a+R(-.05,.05,3),scale*R(.46,1.32),mode)
    if R()<.094 and a[1]>1.2:
        for _ in range(rng.integers(1,6)):
            creepers.append((a+n*.085,R(.33,2.31),R(.004,.013)))
vines()
M.save('ivy')
# Tufts of tiny arching blades along the moss boundary.
seeds=np.concatenate([choose((z<4)&(z>-.6),5300),choose(z>=4,6700)])
def fuzz(ids):
    count=12
    a=np.repeat(p[ids],count,axis=0)[:,None,None,:]
    n=np.repeat(normals[ids],count,axis=0)[:,None,None,:]
    c=len(a)
    s=R(.052,.204,(c,1,1,1))
    a=a+R(-1,1,a.shape)*s*.64-n*.016
    t,u=grid(2,1)
    d=lateral(R(0,2*pi,(c,1,1)))
    h=col(t); w=col(u)-.5
    B=np.cross(d,Y)
    v=a+s*(h*(n*.53+Y*.58+d*.65)-.45*h*h*Y+B*w*(.32-.316*h))
    M.add(v,n,u,t,4,R(0,1,(c,1,1)),9)
for group in np.array_split(seeds,8):fuzz(group)
M.save('moss')
old=M.save
M.save=lambda name:old('cliff'+name)
leaves()
