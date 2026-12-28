import numpy as np
from pathlib import Path
import wave,os
os.chdir(Path(__file__).parent)
rate=48000
def read(seconds):
    with wave.open(str(next(Path('.').glob(f'music-{seconds}s*.wav')))) as w:
        assert w.getframerate()==rate and w.getnchannels()==2
        return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)/32768.
music,blast,jet=map(read,(24,18,9))
sound=np.zeros((24*rate,2))
def clip(src,time,start,end,gain,fade=.01,tail=.15,speed=1,pan=(0,0)):
    length=int((end-start)*rate/speed)
    pos=np.arange(length)/rate
    index=np.minimum(len(src)-1,((start+pos*speed)*rate).astype(int))
    levels=np.clip(np.minimum(pos/fade,(length/rate-pos)/tail),0,1)*gain
    balance=np.linspace(*pan,length)
    piece=src[index]*levels[:,None]*np.sqrt(1.+balance[:,None]*[-1.,1.])
    offset=int(time*rate)
    sound[max(0,offset):min(len(sound),offset+length)]+=piece[max(0,-offset):min(length,len(sound)-offset)]
# repeat four measures under the change to a rear camera
clip(music,0,0,6.4,.81,.03,.082)
clip(music,6.36,0,17.64,.84,.043,.54)
def fly(at,speed,gain,direction):
    clip(jet,at-7.8/speed,0,9,gain,.15,.55,speed,(-direction,direction*.42))
    clip(jet[::-1],at-.33/speed,1.,7.25,gain*.76,.42,1.,speed*.84,(direction*.23,direction))
fly(3.18,1.07,.7,.76)
fly(5.06,1.5,.36,-.85)
clip(jet,5.4,2.,7.1,.51,.32,.37,1.35)
clip(blast,8.675,0,1.4,.31,.006,.28,2.15)
clip(blast,9.59,0,3.99,.83,.01,.83,1.66,(-.3,.38))
fly(10.14,2.13,.59,.6)
clip(jet,10.85,4.2,8.95,.43,.28,.43,1.79)
for i in range(6):
    clip(blast,13.11+i*.268,0,.87,.18,.006,.15,3.3+i*.17,(-.58 if i%2 else .58,0))
fly(15.71,1.63,.55,-.7)
clip(blast,15.89,0,7.1,1.16,.01,1.16,.9)
clip(blast,16.054,0,4.75,.64,.01,1.17,.69,(-.41,.49))
fly(21.97,1.25,.79,.65)
clip(music,20.19,12.78,16.59,.55,.11,1.12)
sound*=np.minimum(1,np.arange(len(sound))[::-1,None]/(rate*.71))
sound=.935*np.tanh(sound*1.32)
with wave.open('mix.wav','wb') as w:
    w.setparams((2,2,rate,0,'NONE','NONE'))
    w.writeframes((sound*32767).astype('<i2').tobytes())
print('Peak / RMS',20*np.log10(abs(sound).max()),10*np.log10((sound**2).mean()))
