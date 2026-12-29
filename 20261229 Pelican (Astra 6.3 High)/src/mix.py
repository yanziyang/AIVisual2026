"""48 kHz stereo score, foley and sound design for Tailwind."""
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy import signal,ndimage
F=48000
src=Path(__file__).parent
def load(s):
    f,x=wavfile.read(next(src.glob('*'+s+'.wav')))
    assert f==F and x.shape[1]==2
    return x.astype('f8')/32768.
def db(x):return np.power(10.,x/20.)
def shaped(x,hz,btype='highpass'):
    return signal.sosfilt(signal.butter(2,hz,btype,fs=F,output='sos'),x,axis=0)
def env(x,keys):
    a,b=np.array(keys).T
    return x*np.interp(np.arange(len(x))/F,a,b)[:,None]
def slice_(x,a,b):return x[round(a*F):round(b*F)].copy()
def cue(x,start,level,rate=1.,pan=0.,fade=.022,end=.09):
    if rate!=1:
        x=signal.resample_poly(x,100,round(100*rate),axis=0)
    x=env(x,[(0.,0.),(fade,1.),(len(x)/F-end,1.),(len(x)/F,0.)])
    lo=round(start*F);hi=min(lo+len(x),len(mix))
    mix[lo:hi]+=x[:hi-lo]*db(level)*np.sqrt([1.-pan,1.+pan])
score=load('54511daeb2f5')
mix=env(score,[(0,1.),(15.25,1.),(17.2,.966),(23.5,.966),(24.32,.878),(25.2,.94),(26.1,1.),(31.74,1.),(32,0.)])
shore=shaped(load('5112ae74afd5'),72)
wheel=shaped(load('0f574b9216fb'),198)
wind=shaped(load('def1db9146be'),42)
mix+=env(shore,[(0.,0.),(.16,2.),(2.2,1.91),(4.,1.47),(9.,1.3),(14.,1.86),(16.45,3.3),(19.,1.65),(23.44,2.19),(25.,1.23),(28.,1.14),(29.66,1.81),(31.57,1.56),(32,0.)])
# Chain, freewheel, brass ringer. The drivetrain drops away in the air.
chain=slice_(wheel,.71,4.756)
for t,g,r in [(0.,16.1,1.12),(3.398,10.9,1.18),(6.557,9.8,1.15),(9.791,12.3,1.24),(12.854,12.32,1.329),(24.24,11.3,1.24),(27.37,6.,1.17),(30.56,3.5,1.12)]:
    cue(chain,t,g-3.3,r,-.1,.096,.254)
for t,lev,rate in [(2.138,-2.5,1.),(10.047,-5.4,1.056),(30.03,-3.87,1.)]:
    cue(slice_(wheel,10.412,12.222),t,lev,rate,.213)
# Roaring pass-by and shorter wing gusts
swish=slice_(wind,.037,2.039)
air=slice_(wind,3.6,6.1)
for center,g,r,pan in [(2.25,-19,2.5,-.31),(7.135,-19.6,2.83,.35),(10.24,-17.8,2.6,.12),(13.5,-15.,2.32,-.24),(16.493,-8.67,1.24,-.07),(18.66,-12.43,1.58,.12),(20.54,-11.67,1.53,-.19),(22.26,-11.3,1.63,.14),(23.51,-14.,1.85,-.17),(29.258,-14.9,2.347,.09)]:
    cue(swish,center-.787/r,g,r,pan)
for start,g,r in [(9.84,-7.,1.58),(14.3,-8.3,1.07),(16.4,-6.6,.72),(22.6,-4.7,1.),(29.104,-10.7,1.8)]:
    cue(air,start,g,r,.22)
thump=slice_(wind,9.186,10.514)
cue(thump,23.97,-6.1,1.22,.13)
cue(thump,24.283,-4.8,1.,-.15)
cue(slice_(wheel,9.224,10.327),24.377,10.4,1.22)
cue(slice_(wheel,5.7,6.94),16.15,8.9,1.33)
# Gentle stereo-linked peak control
mix=env(mix,[(0,1.),(31.18,1.),(31.95,0.)])*db(3.8)
peak=ndimage.maximum_filter1d(np.max(abs(mix),axis=1),int(.035*F))
gain=np.minimum(1.,.851/np.maximum(peak,.001))
mix*=ndimage.uniform_filter1d(gain,int(.024*F))[:,None]
assert abs(mix).max()<=1.
print('peak',20*np.log10(abs(mix).max()))
wavfile.write('work/mix.wav',F,np.round(mix*32767).astype('int16'))

