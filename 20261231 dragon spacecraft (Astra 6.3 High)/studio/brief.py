"""A second camera rig and time base for the reference-length cut."""
from shots import *
cuts=[0,3,6,9,11.5,14]
approach=PchipInterpolator([0,3,6,9,10.5,11.5,14],[47,23,7.7,1.02,0,-.107,-.107])
def camera(t):
 i=np.searchsorted(cuts,t,side='right')-1;i=max(0,min(4,i))
 u=(t-cuts[i])/(cuts[i+1]-cuts[i]);v=u*.74+smooth(u)*.26
 x=float(approach(t));D=V([x,0.,0.]);light=[-.26,.78,.59]
 def mix(a,b):return V(a)*(1-v)+V(b)*v
 ap=0.
 if i==0:
  pos=D+mix([18.8,5.2,6.49],[21.3,8.1,10.5])
  target=D+mix([-9.,-.72,1.4],[-12.,-.61,-1.25])
  fov=39+6*v;roll=-3-6*v
 elif i==1:
  pos=D+mix([-11.4,2.42,5.2],[-5.7,2.52,7.06])
  target=D+mix([1.47,-.52,0.],[1.75,-.32,0.])
  fov=31+6*v;roll=4+3*v;ap=1.4
 elif i==2:
  pos=mix([15.6,6.38,18.62],[7.46,2.68,9.34])
  target=mix([5.08,.15,0],[1.35,.34,0])
  fov=41-4*v;roll=-6+9*v
 elif i==3:
  pos=mix([.12,.71,5.57],[1.07,1.07,4.65])
  target=mix([.44,-.032,0],[-.04,.06,0])
  fov=28+4*v;roll=-2+5*v;ap=4.
 else:
  pos=mix([9.6,4.84,12.7],[19.9,8.4,19.21])
  target=mix([1.09,.61,0.],[-1.4,1.,.3])
  fov=32+6*v;roll=-4-2*v
 return i,pos,target,fov,roll,x,light,.86,ap,np.linalg.norm(target-pos)
