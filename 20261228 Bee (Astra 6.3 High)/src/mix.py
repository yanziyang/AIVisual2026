"""Edit the four original Sound takes into a 48 kHz stereo master."""
import numpy as np, wave, subprocess as sp
from pathlib import Path
from os import chdir
chdir(Path(__file__).resolve().parent.parent)
sr=48000
def take(pattern,fx='anull'):
    path=next(Path('src').glob(pattern+'.wav'))
    data=sp.check_output(['ffmpeg','-v','error','-i',str(path),'-af',fx,'-f','f32le','-ar','48000','-ac','2','-'])
    return np.frombuffer(data,'<f4').reshape(-1,2)
def cue(audio,start,knots,pans=None):
    t=np.arange(len(audio))/sr
    amp=10**(np.interp(t,*zip(*knots))/20)
    loc=np.interp(t,*zip(*pans)) if pans else np.zeros_like(t)
    sound=audio*amp[:,None]*np.sqrt(np.stack([1-loc,1+loc],-1))
    k=int(round(start*sr));a=max(0,-k);b=min(len(audio),len(mix)-k)
    mix[k+a:k+b]+=sound[a:b]
mix=np.zeros((36*sr,2))
music=take('*41c698706754','atempo=0.856')
cue(music,0,[(0,8),(9,8),(12,6),(13.9,0),(18.8,0),(19.88,-6),(21.5,-5),(23.82,0),(30,0),(32,2),(35,1)])
air=take('*89b1038c7e90')
cue(air,-.18,[(0,-25),(1,10),(4,9),(5.88,-2),(7.5,-3),(10,0),(11.88,-40)],[(0,-.25),(5.9,-.42),(6.62,.52),(10,.1)])
rush=take('*89b1038c7e90','asetrate=73500,aresample=48000')
for t,pan,g in [(7.53,.43,-10),(11.45,-.5,-4),(15.51,.5,-4),(24.03,-.52,-3),(27.4,.44,-6)]:
    cue(rush,t-4.02,[(0,-80),(2.9,-16),(3.89,g),(4.4,g),(5.6,-31),(6.1,-80)],[(2,pan),(3.9,pan),(4.43,-pan)])
wild=take('*5b5a3526c63d','highpass=f=100')
buzz=wild[12*sr:int(19.95*sr)]
cue(buzz,-.56,[(0,-30),(.5,8),(1.1,15),(2.6,15),(4.4,9),(6.3,11),(7.9,-58)],[(0,-.25),(2,.11),(4.6,.44),(6,-.27)])
cue(buzz,5.67,[(0,-60),(1.73,10),(3.7,16),(4.44,13),(7.85,-58)],[(0,.34),(3.6,-.28),(5.5,.12)])
cue(buzz,11.52,[(0,-42),(.6,15),(3.74,17),(5.7,18),(7.41,15),(7.93,-60)])
cue(wild[22*sr:],11.22,[(0,-18),(1,26),(9,31),(13.7,3)])
cue(buzz,23.7,[(0,-55),(.71,9),(2.6,15),(4.91,16),(7.11,14),(7.9,-40)])
cue(wild[15*sr:int(19.98*sr)],28.05,[(0,-65),(2.7,10),(3.5,18),(4.32,14),(4.8,-62)])
cue(wild[:9*sr],27,[(0,-15),(2,29),(5,33),(7.91,35),(8.98,-63)])
drop=take('*8e2d1af47657','asetrate=36960,aresample=48000')
cue(drop,19.32,[(0,-24),(.31,4),(.62,5),(1.53,8),(3.5,10),(5,7),(6.5,-37)],[(0,.32),(1,.2),(3,-.48),(5,-.6)])
# Preserve transient headroom with a soft knee before conversion.
mix*=np.interp(np.arange(len(mix))/sr,[0,.055,35.34,35.98,36],[0,1,1,0,0])[:,None]
mix=.925*np.tanh(mix*1.35)
print('per-second RMS (dBFS)',np.round(10*np.log10((mix.reshape(36,-1)**2).mean(1)),1))
with wave.open('work/mix.wav','wb') as w:
    w.setparams((2,2,sr,len(mix),'NONE','none'))
    w.writeframes(np.round(mix*32767).astype('<i2').tobytes())
