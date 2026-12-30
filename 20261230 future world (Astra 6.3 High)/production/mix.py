"""Score retiming, procedural foley, stereo mix. All timings are seconds."""
import numpy as np,subprocess
from scipy import signal
from scipy.io.wavfile import write, read
from pathlib import Path
sr=48000
dur=90
N=sr*dur
r=np.random.default_rng(1179)
music=next(Path('.').glob('music*wav'))
# Preserve pitch and lock the second orchestral attack to the exit.
def stretch(t0,length,tempo,key):
    path=Path(f'cue{key}.wav')
    if not path.exists():
        subprocess.run(['ffmpeg','-v','error','-ss',str(t0),'-t',str(length),'-i',str(music),'-af',f'rubberband=tempo={tempo}:transients=mixed:channels=together','-ar',str(sr),'-c:a','pcm_f32le',str(path)],check=True)
    return read(path)[1]
def samples(seconds):return round(sr*seconds)
def tm(seconds):return np.arange(samples(seconds),dtype=float)/sr
def ramp(x,start,end):
    a=np.clip((x-start)/(end-start),0,1)
    return a*a*(3-2*a)
def noise(n,lo,hi):
    v=signal.sosfilt(signal.butter(2,(lo,hi),'bandpass',fs=sr,output='sos'),r.standard_normal(n))
    return v/v.std()
def osc(f):return np.sin(np.cumsum(f)*(np.pi*2/sr))
def add(start,v,pan=0.):
    i=round(start*sr);j=min(N,i+len(v));a=max(0,-i)
    if j<=max(0,i):return
    v=v*ramp(np.arange(len(v)),0,108)*ramp(np.arange(len(v)),len(v)-1,len(v)-247)
    if np.ndim(pan):pan=pan[a:j-i]
    v=v[a:j-i]
    fx[max(0,i):j,0]+=v*np.sqrt(1-pan)
    fx[max(0,i):j,1]+=v*np.sqrt(1+pan)
score=np.zeros((N,2),'f')
s1=stretch(0,61,.9645,1)
s2=stretch(59.1,25,.714,2)
score[:len(s1)]=s1
i=samples(61.1)
alpha=ramp(tm(28.9),.35,1.34)[:,None]
score[i:]=score[i:]*(1.-alpha)+s2[:N-i]*alpha
fx=np.zeros_like(score)
# Starter relays, brake catch and pressure release
for t,amt in [(.33,.16),(.44,.087),(2.98,.12),(3.094,.098),(5.84,.082),(53.02,.11),(54.57,.131)]:
    x=tm(.74)
    v=noise(len(x),470,7360)*np.exp(-x*57)+noise(len(x),76,355)*np.exp(-x*27)*1.36
    v+=.22*osc(1040+np.sin(13*x)*43)*np.exp(-x*8)
    add(t,v*amt,r.uniform(-.36,.36))
def thud(t,amp,d=.7):
    x=tm(2.3)
    add(t,amp*np.exp(-x*3.2/d)*(.87*osc(36+68*np.exp(-x*19))+.44*noise(len(x),36,144)+.068*noise(len(x),229,1500)))
for t,amt in [(.39,.156),(3,.072),(6,.1),(10,.171),(18,.119),(26,.106),(34,.151),(42,.118),(46,.103),(53,.098),(55.95,.19),(62,.182),(79,.096),(83,.18),(86,.19)]:thud(t,amt)
# Rain striking painted metal, water spray and slipstream
for side in (-.95,.95):
    x=tm(89.97)
    rain=noise(len(x),1880,12760)
    wind=noise(len(x),47,416)
    hiss=noise(len(x),540,4680)
    g=ramp(x,9.51,10.2)*ramp(x,55.8,55)+.41*ramp(x,0,1.2)*ramp(x,11,9)
    env=np.interp(x,[0,3,6,9,10,14,18,22,25,28,32,34,38,41,46,49,53,55,56,61,62,66,72,78,83,85.6,86,90],[0,.12,.24,.6,1,.49,1.1,.91,.81,.32,.2,.97,.73,1,.82,.91,.29,.33,1,1.1,.12,.19,.43,.46,.84,1,.32,0])
    v=rain*g*.006+wind*.019*env+hiss*(.008*env+.016*ramp(x,43,46)*ramp(x,53,51))
    add(0.,v,side)
    del x,rain,wind,hiss,g,env,v
    for t in list(r.uniform(.1,8.,54))+list(r.uniform(10.,44.,83)):
        x=tm(.072);v=noise(len(x),2700,9000)*np.exp(-x*286)
        add(t,v*r.uniform(.012,.051),side)
# The drive runs up in the close-up, then winds down at the cloud break.
for t,d,lo,hi,vol in [(2.73,7.31,32,114,.047),(9.38,8.91,62,113,.027),(18,8.55,78,132,.024),(33.57,8.77,51,95,.025),(42,11.12,73,105,.024),(52.96,3.24,54,184,.054),(55.9,6.32,97,155,.038),(78.9,7.23,69,137,.031)]:
    x=tm(d)
    f=lo+(hi-lo)*(x/d)**1.7+4.21*np.sin(x*2.7)+.46*np.sin(x*19.)
    source=.62*osc(f)+.24*osc(f*2.031)+.1*osc(f*4.898)+.047*osc(f*9.47)
    source+=.46*noise(len(x),55,259)+.13*noise(len(x),980,2800)*(1+.37*osc(f*.36))
    add(t,source*vol*ramp(x,0,.41)*ramp(x,d,d-.42))
# Doppler passes with a moving stereo center
def passby(t,span,amp,pan):
    x=tm(4*span)-2*span
    q=x/span
    env=np.exp(-np.abs(q)*2.97)
    f=136.-42*np.tanh(q*4.8)
    v=noise(len(x),89,677)*.52+noise(len(x),34,178)*.8+noise(len(x),789,4600)*.26
    v+=.32*osc(f)+.101*osc(4.72*f)
    add(t-2*span,env*v*amp,pan*np.tanh(q*2.74))
for j,(t,width,gain) in enumerate([(6,1.24,.042),(9.93,.91,.096),(12.5,.45,.044),(14,.67,.068),(16.8,.71,.04),(17.97,.91,.083),(19.5,.47,.054),(21.86,.42,.058),(23.5,.38,.04),(25.83,.92,.047),(29.93,.9,.04),(34,1.2,.085),(35.63,.54,.061),(37.9,.63,.068),(41.96,.72,.06),(45.71,1.17,.09),(49.96,.77,.069),(53,.55,.05),(56,1.5,.092),(61.91,1.68,.095),(65.95,1.1,.046),(70.1,.76,.041),(74.99,.67,.062),(78.97,.88,.06),(82.8,1.07,.073),(85.86,1.55,.11),(87.94,1.14,.046)]):
    passby(t,width,gain,.8 if j%2 else -.8)
for k,(start,stop,rate) in enumerate([(56,61.8,.172),(82.9,85.91,.158)]):
    for j,t in enumerate(np.arange(start,stop,rate)):passby(t,.081,.027,.5*(-1)**j)
# Early reflections in the parking bay and both tunnels
for delta,amp in [(.041,.121),(.089,.087),(.154,.069),(.276,.061),(.441,.041)]:
    n=samples(delta);fx[n:]+=fx[:-n,::-1]*amp
def save(name,m):
    print(name,len(m)/sr,np.max(np.abs(m)),np.std(m),flush=True)
    write(name,sr,np.int16(np.clip(m,-1.,1.)*32767))
save('effects.wav',fx)
m=score*1.14+fx
m=.938*np.tanh(1.17*m)
m[-sr:]*=ramp(tm(1),1,.15)[:,None]
save('mix.wav',m)
