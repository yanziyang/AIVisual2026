from math import *
import sys
sys.path.insert(0,'lib')
import numpy as np
from scipy.interpolate import PchipInterpolator
V=np.array
curve=PchipInterpolator([0,8,14,19,24,28,32.8,35.06,35.4,38.1,48],[119,46,24,11.5,4.82,2.31,.512,0,-.027,-.107,-.107])
def smooth(u):
 u=max(0,min(1,u));return u*u*(3-2*u)
cuts=[0,8,14,19,24,28,32.8,38.1,48]
def camera(t):
 i=np.searchsorted(cuts,t,side='right')-1;i=max(0,min(7,i))
 u=(t-cuts[i])/(cuts[i+1]-cuts[i]);v=u*.58+smooth(u)*.42
 x=float(curve(t));D=V([x,0.,0.]);light=[-.38,.72,.61]
 def mix(a,b):return V(a)*(1-v)+V(b)*v
 light=[-.55,.39,.77] if i==0 else [-.33,.72,.58]
 focus=None;aperture=0.;exp=.92
 if i==0:
  target=D+mix([4.1,.28,0],[3.25,.44,0])
  pos=D+mix([15.9,-10.45,-15.],[.46,3.95,-11.4])
  fov=32-4*v;roll=-27+19*v
 elif i==1:
  pos=D+mix([12.4,1.75,4.57],[18.6,7.6,12.8])
  target=D+mix([-4.,.44,1.1],[-15,.05,-1.5])
  fov=38+8*v;roll=8-16*v
 elif i==2:
  pos=D+mix([-5.,3.8,6.6],[4.1,2.56,6.8])
  target=D+mix([1.25,.19,0],[2.37,.04,0])
  fov=30+6*v;roll=-16+28*v;aperture=2.
 elif i==3:
  pos=mix([9.9,8.8,18.8],[3.39,5.43,14.1])
  target=D*.54+mix([.86,-.33,0],[.42,.25,0])
  fov=39-6*v;roll=12-17*v
 elif i==4:
  pos=mix([.2,.51,1.24],[.44,.81,2.09])
  target=D+mix([1.,.11,.12],[.76,.21,.23])
  fov=43+9*v;roll=-9+12*v;aperture=3.5
 elif i==5:
  pos=mix([4.3,3.4,9.28],[.61,2.07,5.71])
  target=mix([2.7,.19,0],[.38,.12,0])
  fov=33-5*v;roll=9-14*v;aperture=2.
 elif i==6:
  pos=mix([-.225,.98,2.32],[.38,.42,2.18])
  target=mix([.234,.34,.69],[.045,.05,.73])
  fov=29+5*v;roll=-12+20*v;aperture=13.;exp=1.18
  focus=np.linalg.norm(target-pos)
 else:
  v=(np.exp(1.75*u)-1)/(np.exp(1.75)-1)
  pos=mix([7.1,4.11,10.22],[95.,59.,96.])
  target=mix([1.27,.39,0],[-14.5,2.,0])
  fov=34+8*v;roll=-8+21*v
 return i,pos,target,fov,roll,x,light,exp,aperture,focus or np.linalg.norm(target-pos)
