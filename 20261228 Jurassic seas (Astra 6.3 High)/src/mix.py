import wave,numpy as np
from scipy.signal import butter,sosfilt,resample_poly
rate=48000
def read(name):
    with wave.open(name+'.wav') as f:
        assert f.getframerate()==rate and f.getnchannels()==2
        return np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').reshape(-1,2)/32768.
score=read('music-36s-43f126142073')
fx=read('music-36s-c3e47b77d668')
clock=np.arange(len(fx))/rate
bus=score*1.08+fx*np.interp(clock,[0,2,8,9,12,16,20,27,31,36],[1.25,.86,1.04,1.23,1.1,1.65,2.2,1.43,1,1])[:,None]
# Recut the same water rush and pressure rumble around each pass.
def passby(at,source,duration,speed,mix,pan=0,reverse=False):
    global bus
    a=fx[round(rate*source):round(rate*(source+duration))]
    a=resample_poly(a,100,int(speed*100),axis=0)
    if reverse:a=a[::-1]
    u=np.linspace(0,1,len(a))
    a*=np.sin(np.pi*u[:,None])**.76
    a*=1+pan*np.stack([2*u-1,1-2*u],1)
    j=round(rate*at)
    bus[j:j+len(a)]+=mix*a
for p in [(2.8,.01,1.27,.74,.55,-.83,True),(5.6,1.2,2.1,1.24,.8,-.67),(6.9,0,1.7,1.2,1.13,.88,True),(8.26,.02,1.22,.9,.79,.8),(12.6,.0,1.4,.74,.84,.3),(13,8.5,4.6,.85,.66,.58),(16.86,.15,2.33,1.14,1.12,.7,True),(18.85,0,1.9,1.43,.9,.86),(19.3,8.8,3.7,1.36,.86,.9),(21.4,.0,1.81,.81,.83,.81,True),(23.51,.02,1.64,1.5,1.08,.77),(25.6,8.68,3.8,1.12,.86,.45),(28.21,.08,2.18,1.3,1.32,.7),(29.5,9.3,2.4,1.08,1.05),(30.46,0,1.12,1.12,1.28,0,True),(31.34,0,1.83,.67,1.65)]:
    passby(*p)
bus=sosfilt(butter(2,27,fs=rate,btype='highpass',output='sos'),bus,axis=0)
bus=.89*np.tanh(bus*1.31)
bus*=np.interp(clock,[0,.012,35.4,36],[0,1,1,0])[:,None]
print('Peak and RMS',abs(bus).max(),np.mean(bus*bus)**.5)
with wave.open('mix.wav','w') as f:
    f.setparams((2,2,rate,len(bus),'NONE','not compressed'))
    f.writeframes((bus*32767).astype('<i2').tobytes())
