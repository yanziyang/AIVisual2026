"""Project the stone vertices into a grid to find exposed ledges for epiphytes."""
from grove import *
a=np.memmap('work/earth.v',dtype='f',mode='r').reshape(-1,11)
p=a[:,:3]
x,y,z=p.T
pick=(a[:,8]==0)&(y>.12)&(y<12.)&(abs(x)<6.4)
def front(px,py,pz,mask,area):
    keep=np.flatnonzero(pick&mask)
    key=np.floor(px[keep]*5).astype(int)*1100+np.floor(py[keep]*5).astype(int)
    ix=np.lexsort([-pz[keep],key])
    top=keep[ix[np.r_[True,np.diff(key[ix])!=0]]]
    return rng.choice(top,area,replace=False)
face=front(x,y,z,(z<3.4)&(z>-2.)&(abs(x+.85)>1.48),310)
left=front(z,y,x,(z>2.)&(z<38)&(x<0.),400)
right=front(z,y,-x,(z>2.)&(z<38)&(x>0.),400)
for i in np.r_[face,left,right]:
    n=a[i,3:6]
    if n[1]<-.37:continue
    q=p[i]
    r=R()
    size=R(.116,.57)
    if q[2]<3.5:size*=1.34
    if q[1]>8.1:size*=1.5
    if q[2]>23. and abs(q[0])<2.4:size*=.41
    if r<.38 and q[1]>1.44:
        for j in range(rng.integers(1,4)):
            w=R(.004,.018)
            creepers.append((q+n*.048,R(.68,2.16),w))
    if r>.8:plant(q,size*1.73,2)
    for j in range(rng.integers(1,4)):
        plant(q+R(-.05,.05,3),size*R(.48,1.26),rng.choice([0,1,3,8]))
vines()
M.save('ledges')
# Compound leaves along trailing woody vines
old=M.save
M.save=lambda name:old('slope'+name)
leaves()
