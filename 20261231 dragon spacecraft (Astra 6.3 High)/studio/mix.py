"""48 kHz stereo re-recording. The contact cues are tied to the first mated frame."""
import sys,glob,wave,os
sys.path.insert(0,'lib')
import numpy as np
from scipy.signal import butter,sosfilt
sr=48000
def N(t):return int(round(sr*t))
def wav(p):
 with wave.open(glob.glob(p)[0]) as w:
  assert w.getframerate()==sr and w.getnchannels()==2
  return np.frombuffer(w.readframes(w.getnframes()),'<i2').astype('d').reshape(-1,2)/32768.
def write(p,x):
 with wave.open(p+'.wav','wb') as w:
  w.setparams((2,2,sr,0,'NONE',''))
  w.writeframes((x*32767.).round().astype('<i2').tobytes())
music=wav('music-48s-*.wav')
latch=wav('music-5s-*.wav')
def edit(source,a,z,attack=.012,release=.04):
 x=source[N(a):N(z)].copy()
 x[:N(attack)]*=np.sin(np.linspace(0,np.pi/2,N(attack)))[:,None]**2
 x[-N(release):]*=np.cos(np.linspace(0,np.pi/2,N(release)))[:,None]**2
 return x
def add(dst,x,t,gain=1.):
 dst[N(t):N(t)+len(x)]+=x*gain
def render(name,duration,contact,lock):
 mix=np.zeros((N(duration),2))
 if duration==48:add(mix,edit(music,0,48,.15,.56),0.)
 else:
  add(mix,edit(music,24.56,35.72,.18,.17),0)
  add(mix,edit(music,37.45,40.65,.2,.9),10.8)
 metal=np.zeros_like(mix)
 add(metal,edit(latch,0,1.93,.03,.42),contact-.209,1.24)
 add(metal,edit(latch,1.98,3.43,.04,.23),lock-.146,2.27)
 # Damp the short resonances as though heard through the hull.
 low=sosfilt(butter(3,185,fs=sr,output='sos'),metal,axis=0)
 for delay,weight in [(.036,.25),(.088,.13),(.127,.07)]:add(metal,low[:-N(delay),::-1],delay,weight)
 mix+=metal
 mix=sosfilt(butter(2,26.,'highpass',fs=sr,output='sos'),mix,axis=0)
 mix*=.86/np.max(abs(mix))
 write(name,mix)
 print(name,len(mix)/sr,'rms',20*np.log10(np.sqrt((mix**2).mean())),'peak',20*np.log10(np.max(abs(mix))))
render('feature-mix',48,35.06,36.91)
render('short-mix',14,10.5,11.14)
