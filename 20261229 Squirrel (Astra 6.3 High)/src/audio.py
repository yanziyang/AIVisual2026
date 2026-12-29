"""The five source clips are original stereo takes generated for this film with Sound."""
import numpy as np, wave
from pathlib import Path
import os,subprocess
os.chdir(Path(__file__).resolve().parent.parent)
sr=48000
mix=np.zeros((36*sr,2))
def read(stem):
    f=next(Path('src').glob('*'+stem+'.wav'))
    with wave.open(str(f)) as w:
        assert (w.getframerate(),w.getnchannels(),w.getsampwidth())==(sr,2,2)
        return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)/32768.
def save(p,x):
    with wave.open(str(p),'wb') as w:
        w.setparams((2,2,sr,0,'NONE','NONE'));w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes())
score,forest,paws,wind,acorn=[read(k) for k in ['c631509f3301','873a609be39b','0bb501419500','7b235b2a9c04','d3ccb4d81dd1']]
def cue(source,at,begin,end,level,rate=1,fade=(.012,.055),pan=0,soft=None):
    pos=round(at*sr)
    t=np.arange(min(len(mix)-pos,round((end-begin)*sr/rate)))/sr
    if rate==1:x=source[round(begin*sr):round(begin*sr)+len(t)].copy()
    else:
        xp=np.arange(len(source))/sr
        x=np.stack([np.interp(begin+t*rate,xp,a) for a in source.T],1)
    if soft:x=soft*np.tanh(x/soft)
    if isinstance(level,list):level=np.interp(t+at,*zip(*level))[:,None]
    if isinstance(pan,list):pan=np.interp(t+at,*zip(*pan))
    env=np.clip(np.minimum(t/fade[0],(t[-1]-t)/fade[1]),0,1)
    lr=np.sqrt(1+np.stack([-pan,pan],-1))
    if source is paws:level=level-2.45
    mix[pos:pos+len(x)]+=x*(10**(level/20))*lr*env[:,None]
# Dawn, first flight and final quiet
cue(forest,0,0,36,[(0,23),(4,20),(7.4,19),(8.5,23),(18,17),(24,18),(28.5,24),(35,22)],fade=(.34,.56))
cue(score,0,0,36,[(0,18),(4,14),(5,10),(8,10),(10,8.5),(13,6),(16.7,5.5),(18,1),(23,1),(24.7,-1),(26,1),(28.4,1.5),(30,0)],fade=(.31,1.2))
cue(score,30.04,3.98,9.97,11.3,fade=(.32,.54))
# Twig scratches, soft wing flutters
cue(paws,1.13,1.06,1.46,5,1.15,soft=.028)
cue(paws,3.29,2.82,3.4,7,1.26,soft=.03)
cue(paws,5.38,7.5,8.69,11.5,1.45,pan=[(5.4,.1),(6.26,-.94)],soft=.024)
# Canopy run
cue(paws,7.45,0,9.99,[(7.45,17),(10.8,15),(12,12),(15.57,15.5),(17.35,14)],1.035,soft=.052)
cue(paws,11.6,1.4,9.6,[(11.6,6),(15.62,11),(17.4,14)],1.33,pan=-.24,soft=.035)
cue(wind,7.01,.48,3.86,-9.5,2.46,pan=.51)
cue(wind,10.45,.52,3.96,-9.5,1.77,pan=-.42)
cue(wind,14.22,.66,4,-8.6,1.81,pan=.47)
cue(wind,15.86,.49,7.38,-4.3,1.23)
# Leap and touch down
cue(wind,21.8,.13,7.81,-4,.98)
cue(paws,24.60,6.46,8.43,17,1.05,soft=.067)
cue(paws,24.73,.13,2.26,12.8,1.12,soft=.049)
# The catch
cue(acorn,27.70,.02,1.64,18,1.05,soft=.031)
cue(acorn,29.05,1.97,2.44,16,.76,soft=.037)
cue(acorn,31.62,2.37,4.94,19,1.24,soft=.037)
cue(paws,33.91,7.5,9.4,10,1.24,pan=[(33.91,.86),(35.46,.04)],soft=.019)
cue(acorn,35.14,.22,.43,12,1.38,soft=.022)
master=.878*np.tanh(mix*1.74)
save('work/mix.wav',master)
print('Peak, RMS',20*np.log10(abs(master).max()),20*np.log10(master.std()))
