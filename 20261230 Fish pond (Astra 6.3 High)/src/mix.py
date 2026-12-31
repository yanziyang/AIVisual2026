"""Stereo mix. The two recordings were generated with Sound for this film.
All discrete bubble and impact sounds are synthesized here from the shot clock."""
from pathlib import Path
import wave, numpy as np
from life import clock
from math import pi
sr=48000
frames=40*sr
times=np.arange(frames)/sr
rng=np.random.default_rng(430)
def stem(name):
    with wave.open(str(next(Path('src').glob('*'+name+'.wav')))) as w:
        assert w.getframerate()==sr and w.getnchannels()==2
        return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)/32768.
def env(points):
    t,v=np.asarray(points).T
    return np.interp(times,t,v)[:,None]
score=stem('3aff52fe584a')
air=stem('79f08193ae2f')
out=score*env([(0,1.52),(11,1.77),(14,5.1),(21,5.2),(22,1.16),(24,1.29),(30,1.22),(32,1.77),(38,2.8)])
out+=air*.56*env([(0,17),(5,21),(10,13),(13,8),(16,11),(18,25),(25,16),(30,16),(34,26),(39,25)])
def sound(at,signal,pan=0,reverb=.24):
    for j in range(8):
        d=0 if j==0 else rng.uniform(.017,.17)
        p=pan if not j else rng.uniform(-.85,.85)
        s=round((at+d)*sr);n=min(len(signal),len(out)-s)
        if n<=0:continue
        amp=1 if not j else reverb*np.exp(-d*8)*rng.uniform(.47,.83)
        out[s:s+n]+=signal[:n,None]*amp*np.sqrt([1-p,1+p])
def bubble(at,hz,level,decay,pan=0,sweep=.45):
    t=np.arange(round(sr*decay*9))/sr
    phi=2*pi*hz*(t+sweep*(t-.9*decay*(1-np.exp(-t/(.9*decay)))))
    attack=1.-np.exp(-t*max(210,1.65*hz))
    sound(at,level*attack*np.exp(-t/decay)*(np.sin(phi)+.17*np.sin(2.02*phi)),pan)
def noiseburst(at,duration,f,spread,level,pan=0):
    n=round(sr*duration)
    a=rng.normal(size=n)
    freqs=np.fft.rfftfreq(n,1/sr)
    a=np.fft.irfft(np.fft.rfft(a)*np.exp(-((freqs-f)/spread)**2),n=n)
    a*=np.sin(np.linspace(0,pi,n))**1.6
    sound(at,a*level/np.std(a),pan)
def splash(at,g,pan):
    base=rng.uniform(740,1080)
    bubble(at,base*.53,g*.049,.017,pan,.12)
    bubble(at+.009,base,g*.076,.010,pan,.257)
    bubble(at+.011,base*2.4,g*.051,.003,pan,.18)
    noiseburst(at,.082,2890,2350,g*.008,pan)
    for i in range(6):
        bubble(at+rng.uniform(.04,.244),rng.uniform(1090,3280),g*rng.uniform(.004,.017),.007,pan+.14*np.cos(i),.11)
# Impact times are exact inverses of the real-time sections of clock().
for a in (1.03,3.17,5.31):
    splash(a,.86,-.124)
for n in range(1,11):
    at=17.5+7.45+n*2.14-clock(17.5)
    splash(at,.63 if at<35 else .89, -.47 if at<35 else -.14)
# A slowed stretch and pinch-off, then a much deeper slowed impact.
noiseburst(9.76,.89,1050,870,.0028,-.04)
bubble(10.442,932,.024,.026,-.02,-.102)
noiseburst(10.67,2.47,224,168,.007)
noiseburst(11.38,1.71,920,665,.004)
bubble(13.,73,.215,.257,0,-.16)
bubble(13.014,343,.081,.072,-.055,.142)
noiseburst(12.993,.62,367,218,.019)
noiseburst(13.021,.94,1833,1547,.008)
for j in range(30):
    a=rng.uniform(13.03,15.16)
    bubble(a,rng.uniform(574,2985),rng.uniform(.007,.018),rng.uniform(.007,.019),rng.uniform(-.65,.65),.098)
bubble(14.86,202,.072,.124,.03,.215)
bubble(15.10,829,.031,.045,-.04,.16)
splash(17.21,.74,-.11)
noiseburst(16.37,1.93,461,327,.008)
noiseburst(23.41,1.98,1380,895,.0028,.29)
noiseburst(26.57,.67,2254,1640,.003,-.21)
splash(27.116,.31,.04)
for a in np.arange(30.73,34.38,.065):
    noiseburst(a,.035,280,215,.00088*(1.2+.68*np.cos(4*a)),.5*np.cos(a*1.2))
out*=env([(0,0),(.19,1),(38.71,1),(40,0)])
# Slip the underwater sequence into the quiet section of the score.
insert=8*sr
cut=round(sr*17.5)
fade=round(sr*.32)
bed=stem('70fab5532061')
long=np.zeros((frames+insert,2))
long[:cut+fade]=out[:cut+fade]
long[cut-fade:cut+fade]*=np.linspace(1,0,2*fade)[:,None]
long[cut+insert-fade:]=out[cut-fade:]
long[cut+insert-fade:cut+insert+fade]*=np.linspace(0,1,2*fade)[:,None]
begin=cut-round(.23*sr)
w=np.arange(len(bed))/sr
level=np.interp(w,[0,.055,.29,1,5.6,7.75,8.68,10],[0,.31,.41,.73,.89,1.12,0,0])
long[begin:begin+len(bed)]+=bed*level[:,None]
# Continue a quiet sustained texture from the existing score under the dive.
piece=score[round(14.15*sr):round(21.85*sr)]
for ch in [0,1]:
    long[cut:cut+insert,ch]+=np.interp(np.linspace(0,len(piece)-1,insert),np.arange(len(piece)),piece[:,ch])*np.sin(np.linspace(0,pi,insert))**.42*6.1
frames+=insert
out=.902*np.tanh(long*2.63)
print('RMS / peak (dBFS)',20*np.log10(np.std(out)),20*np.log10(np.max(abs(out))))
with wave.open('work/mix.wav','wb') as w:
    w.setparams((2,2,sr,frames,'NONE',''))
    w.writeframes(np.round(out*32767).astype('<i2').tobytes())
