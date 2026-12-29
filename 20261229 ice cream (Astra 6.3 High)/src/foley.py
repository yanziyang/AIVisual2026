"""Procedural stereo foley. The only inputs are the paddle and deposition curves."""
import numpy as np
from scipy import signal
from scipy.io.wavfile import write
from scipy.ndimage import gaussian_filter1d
from pour import track,tool,root,Path,ramp,pi,sin,exp
RATE=48000
def sound():
    Path('work').mkdir(exist_ok=True)
    rng=np.random.default_rng(2011)
    length=16*RATE
    t=np.arange(length)/RATE
    result=np.zeros((length,2))
    def noise(n,lo,hi):
        s=signal.butter(2,[lo,hi],fs=RATE,btype='band',output='sos')
        y=signal.sosfilt(s,rng.normal(size=n))
        return y/np.std(y)
    def add(x,start,p):
        off=int(start*RATE)
        lo=max(0,off); hi=min(length,off+len(x))
        angle=pi/4*(1+np.clip(p,-1,1))
        part=np.stack([x*np.cos(angle),x*np.sin(angle)],axis=1)
        result[lo:hi]+=part[lo-off:hi-off]
    # Compressor in the adjoining room and distant reflections.
    hum=sin(2*pi*99.7*t+.7*sin(t*2.7))*.28+sin(2*pi*49.83*t+.16*sin(t*4))*.17
    air=.35*noise(length,80,230)+.21*noise(length,210,640)+.05*noise(length,1300,6000)
    add(.016*(hum+air)*(1+.038*sin(t*1.45)),0,-.25)
    for pan in [-.85,.85]:
        add(.0037*(noise(length,100,480)+.51*noise(length,1000,3600)),0,pan)
    # Liquid friction. The envelope depends on wet thickness and sweep speed.
    path=np.interp(t,track[:,0],track[:,1])
    thick=np.interp(t,track[:,0],track[:,3])
    flow=(np.clip(thick/.29,.055,1.4))**1.19
    vel=np.sqrt(np.abs(np.gradient(path))*RATE)
    level=gaussian_filter1d((flow*(.71+.082*vel))[::48],49)
    level=np.interp(t,t[::48],level)
    flutter=np.maximum(.015,1+.20*noise(length,3,14)+.065*noise(length,29,71))
    bed=.41*noise(length,115,370)+.49*noise(length,470,1100)+.13*noise(length,2100,4400)+.064*noise(length,4200,8450)
    add(bed*level*flutter*.010,0,.048*path)
    # Tiny air pockets under an irregular stream.
    for start in rng.uniform(0,16,990):
        idx=int(RATE*start)
        if rng.random()>level[idx]*.86:continue
        dur=rng.uniform(.003,.016)
        dt=np.arange(int(4*dur*RATE))/RATE
        f=np.exp(rng.uniform(np.log(315),np.log(2250)))
        env=(1-exp(-dt/.00092))*exp(-dt/dur)
        tiny=sin(2*pi*f*(dt+.14*dt*dt/dur)+1.2)*.54+noise(len(dt),f*.52,f*1.55)*.61
        add(tiny*env*rng.uniform(.008,.036)*min(1.15,level[idx]),start,path[idx]*.05+rng.uniform(-.13,.13))
    # A small air cavity collapses at a few of the thicker contacts.
    for start in [.62,1.231,2.36,3.149,3.228,3.663,6.981,7.144,8.25,8.465,9.17,9.369,10.54,11.733,13.31,13.426,14.239,14.571]:
        dt=np.arange(int(.087*RATE))/RATE
        f=rng.uniform(210,535)
        osc=sin(2*pi*f*dt*(1+dt*8.8))
        env=(1-exp(-dt/.0017))*exp(-dt/.012)
        add((osc+.46*noise(len(dt),510,1640))*env*rng.uniform(.021,.046),start,path[int(start*RATE)]*.051)
    # Soft viscous folds and slight handling at the changes of direction.
    for start,amt in [(.49,.4),(1.25,.31),(2.17,.49),(3.065,1.),(3.33,.53),(3.71,.36),(5.48,.23),
            (6.97,.74),(7.29,.37),(8.35,.76),(8.98,.7),(9.24,.62),(10.51,.4),(11.63,.58),
            (12.4,.33),(13.19,.69),(13.32,.67),(13.49,.53),(14.09,.64),(14.59,.48),(15.39,.27)]:
        dt=np.arange(int(.48*RATE))/RATE
        d=rng.uniform(.038,.098)
        env=(1-exp(-dt/.011))*exp(-dt/d)
        b=noise(len(dt),87,315)*.68+noise(len(dt),320,780)*.36+noise(len(dt),1100,2700)*.2
        add(b*amt*env*.044,start,path[int(start*RATE)]*.057)
    # Off-camera utensil contact on a nearby stainless work surface.
    for s,amp,p in [(.096,.071,-.63),(.205,.039,-.74),(2.414,.036,.66),(5.66,.054,-.68),(5.751,.036,-.64),
                    (7.81,.026,.64),(10.152,.031,.66),(12.047,.05,-.75),(15.468,.051,.45),(15.601,.033,.64)]:
        dt=np.arange(int(.65*RATE))/RATE
        x=noise(len(dt),680,5900)*exp(-dt/.006)
        ratio=rng.uniform(.97,1.04)
        for freq,ring,a in [(388,.063,.35),(819,.047,.47),(1638,.088,.32),(2510,.046,.31),(4672,.036,.22),(6581,.019,.09)]:
            x+=a*sin(2*pi*ratio*freq*dt)*exp(-dt/ring)
        add(x*amp*.37,s,p)
    for s,amp,pan in [(0,.51,-.25),(1.38,.34,.2),(2.62,.67,-.18),(4.92,.23,-.64),(6.31,.39,.35),
                      (8.49,.58,.43),(9.87,.51,-.4),(11.83,.42,-.61),(14.99,.41,.21)]:
        dt=np.arange(int(1.07*RATE))/RATE
        x=noise(len(dt),220,605)*.72+noise(len(dt),1000,3922)*.45+noise(len(dt),4000,7800)*.17
        x*=exp(-((dt-.35)/.224)**2)*(1+.27*noise(len(dt),5,24))
        add(x*amp*.018,s,pan)
    # Tiled-room reflections and an unobtrusive edge fade.
    y=result.copy()
    for j in range(2):
        dt=np.arange(int(.66*RATE))/RATE
        ir=rng.normal(size=len(dt))*exp(-dt/.089)*ramp((dt-.009)/.016)
        ir/=(ir@ir)**.5
        y[:,j]+=.204*signal.fftconvolve(result[:,j]+.32*result[:,1-j],ir)[:length]
    y*=ramp(t/.054)[:,None]*ramp((16-t)/.29)[:,None]
    y=np.tanh(y*4.55)
    write('work/mix.wav',RATE,np.int16(y*32764))
    print('Audio peak, RMS in dBFS',20*np.log10([np.max(abs(y)),np.mean(y*y)**.5]))
if __name__=='__main__':sound()
