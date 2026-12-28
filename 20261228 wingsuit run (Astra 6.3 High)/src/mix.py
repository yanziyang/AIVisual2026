from scipy.io import wavfile
from scipy.signal import butter,sosfilt
import numpy as np
r,m=wavfile.read('music-20s-05608f266346.wav')
_,w=wavfile.read('music-20s-45417c17d0ac.wav')
m=m/32768.;w=w/32768.
n=len(w)
t=np.arange(n)/r
def fade(a,b,x=t):
    k=np.clip((x-a)/(b-a),0.,1.)
    return k*k*(3-2*k)
score=m.copy()
score[round(6.4*r):]=m[:round(13.6*r)]
# Keep the transient on the downbeat, dip just before it
score*=((.84+.1*fade(6.4,8.1))*(1.-.59*fade(6.34,6.399)*fade(6.405,6.4))*(1.-.34*fade(13.6,14.39)))[:,None]
wind=w*(1.15-.88*fade(11.21,12.73)+.95*fade(14.4,15.21))[:,None]
def rush(at,source,length,gain,speed=1.,pan=0):
    i=t-at
    window=fade(0,min(.19,length*.17),i)*fade(length,length*.76,i)
    for k in range(2):
        wind[:,k]+=np.interp(source+i*speed,t,w[:,k])*window*gain*(1+(k*2-1)*pan)
rush(1.39,0,1.3,1.57,.79,-.29)
rush(3.19,7.78,1.81,1.64,1.16,.24)
rush(4.87,0,1.55,1.52,.68,-.19)
rush(6.1,11.75,2.,1.16,1.33,.23)
rush(8.75,11.54,2.79,2.4,.93,-.16)
rush(9.91,0,1.55,1.74,.79,.21)
rush(11.4,4.77,1.76,1.46,1.01)
rush(13.38,1.39,1.7,2.28,-1.13)
rush(14.,0,1.33,1.29,.83)
rush(15.2,11.83,1.41,1.12,1.39,.21)
rush(17.2,7.71,1.9,1.43,.78,-.25)
def low(x,freq):return sosfilt(butter(2,freq,fs=r,output='sos'),x,axis=0)
wind+=low(wind,118)*.52
hush=fade(12.3,12.98)*fade(14.4,13.75)
wind+=hush[:,None]*(low(wind,390)*.78-wind)
final=(score+wind*.77)*fade(19.99,18.91)[:,None]*fade(0,.009)[:,None]
final=.947*np.tanh(final*1.34)
wavfile.write('mix.wav',r,(final*32767).astype('int16'))
