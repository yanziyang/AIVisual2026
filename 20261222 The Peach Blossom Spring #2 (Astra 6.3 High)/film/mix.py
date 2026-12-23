"""Mix only the supplied Sound recordings. No synthesized audio."""
import wave,subprocess,json
from pathlib import Path
import numpy as np
from math import log10
from contextlib import closing
R=48000
Path('work').mkdir(exist_ok=True)
out=np.zeros((96*R,2),dtype=np.float32)
def layer(name,at,levels):
    with wave.open('assets/'+name+'.wav','rb') as w:
        assert w.getframerate()==R and w.getnchannels()==2 and w.getsampwidth()==2
        buf=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).astype('f')/32768.
    size=min(len(buf),len(out)-round(at*R))
    times,db=zip(*levels)
    gain=10.**(np.interp(np.arange(size)/R,times,db)*.05)
    layer=buf[:size,:]*gain[:,None]
    print(name,'dB peak, RMS',round(20*log10(abs(layer).max()),1),round(10*log10((layer**2).mean()),1))
    out[round(at*R):round(at*R)+size]+=layer
layer('score',0,[(0,-48),(.5,2),(7,1),(8,1),(29,1.4),(33,5),(39,7),(54,7),(56,1),(57,-.5),(64,-1),(80,-1),(86,0),(94,1),(96,-90)])
layer('creek',0,[(0,-60),(.75,9),(3.85,9),(5,17),(26,18),(32,21),(37,24),(40,16),(43,-60)])
layer('hollow',36.45,[(0,-60),(1.2,14),(4.9,17),(7,22),(15,22),(17,17),(20,16),(21,12),(24,-65)])
layer('fields',55,[(0,-60),(2,17),(5,24),(11,25),(29,25),(34,29),(38.5,29),(41,-67)])
# Smooth peak control, maintain stereo balance.
out=.9*np.tanh(out*1.35)
with wave.open('work/mix.wav','wb') as w:
    w.setparams((2,2,R,0,'NONE',''))
    w.writeframes((out*32767).round().astype('<i2').tobytes())
print('mixed dB peak, RMS',round(20*log10(abs(out).max()),1),round(10*log10((out**2).mean()),1))
print('one second dB RMS',np.round(10*np.log10(np.mean(out.reshape(96,-1)**2,axis=1))))

