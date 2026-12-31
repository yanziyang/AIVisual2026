"""Generate tileable mineral, bark, noise and ripple maps in work/."""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates,gaussian_filter
rng=np.random.default_rng(346291)
S=1536
UV=np.indices((S,S),dtype='f')/S
def field(freq,uv=UV,stretch=1,order=1):
    h=max(2,round(freq*stretch))
    return map_coordinates(rng.standard_normal((h,freq),dtype='f'),[uv[0]*h,uv[1]*freq],order=order,mode='grid-wrap')
def fb(freq,n=6,decay=.55,uv=UV,stretch=1):
    return sum(field(freq*2**i,uv,stretch,order=3 if i<2 else 1)*decay**i for i in range(n))
def sat(x):return np.clip(x,0,1)
def save(name,*args):
    a=np.stack(args,-1)
    (sat(a)*255+.5).astype('u1').tofile('work/'+name+'.tex')
def material():
    uv=UV+.028*np.stack([fb(5),fb(6)])
    h=fb(5,8,.62,uv)+.39*fb(16,6,.61)
    strata=fb(7,5,.65,uv,5)
    seam=abs(fb(6,5,.52,uv,1.45))
    joints=sat(.84-3.45*seam)**2
    grains=rng.standard_normal(h.shape,dtype='f')
    relief=.64*h+.21*strata-.74*abs(strata*.78+.44*h)-joints*.67+.036*grains
    save("karst",.57+.175*relief,.51+.18*h+.22*strata+.1*grains,.51+.21*fb(21,6,.7,uv)+.14*grains,.58-.51*joints+.112*fb(8))
    dy,dx=np.gradient(relief)
    save("slope",.5+dx*1.65,.5+dy*1.65,.5+np.gradient(h,axis=1)*2.2,.5+np.gradient(h,axis=0)*2.2)
    uv2=UV+.008*np.stack([fb(7),fb(9)])
    b=fb(60,5,.59,uv2,.115)+.42*fb(11,5,.6,uv2,.24)
    save("bark",.5+.14*b,.5+np.gradient(b,axis=1)*1.2,.5+.2*fb(11),.5+.21*fb(64,4))
def wave():
    # Differentiate two periodic wave fields. High frequencies carry less energy.
    h=fb(9,6,.41,stretch=1.35); v=fb(17,6,.41,stretch=.8)
    y,x=np.gradient(gaussian_filter(h,1.6,mode="wrap"))
    yy,xx=np.gradient(gaussian_filter(v,1.8,mode="wrap"))
    save('water',.5+x*.155/x.std(),.5+y*.155/y.std(),.5+xx*.155/xx.std(),.5+yy*.155/yy.std())
    save('field',.5+.162*h,.5+.162*v,.5+.166*fb(12,7,.64),.5+.177*fb(33,5,.59))
    save('random',*[rng.random((512,512),dtype='f') for i in range(4)])
if __name__=='__main__':
    Path('work').mkdir(exist_ok=True)
    wave()
    material()
