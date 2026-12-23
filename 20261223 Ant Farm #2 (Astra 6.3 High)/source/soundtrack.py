"""Twenty-one second original score and foley. No sampled recordings."""
import numpy as np, wave
rng = np.random.default_rng(1234)
rate=48000
N=21*rate
t=np.arange(N)/rate
tau=2*np.pi
mix=np.zeros((N,2))
def add(start,s,pan=0):
    i=int(start*rate)
    n=min(len(s),N-i)
    if n>0:
        mix[i:i+n]+=s[:n,None]*np.sqrt([.5-.5*pan,.5+.5*pan])
def time(n):return np.arange(int(n*rate))/rate
def hz(n):return 440*2**((n-69)/12)
def band(n,low,hi):
    x=rng.normal(size=n)
    f=np.fft.rfftfreq(n,1/rate)
    x=np.fft.irfft(np.fft.rfft(x)*np.minimum(1,(f/low)**2)/(1+(f/hi)**4),n)
    return x/np.std(x)
for start,dur,notes in [(0,6.4,[38,45,52,57,65,76]),(4.65,7,[34,41,50,57,60,65]),(9.8,7.1,[36,43,52,55,62,69]),(15.35,6.1,[38,45,50,57,64,69,77])]:
    x=time(dur)
    for j,n in enumerate(notes):
        for side in [-1,1]:
            vib=.19*np.sin(tau*(.34+j*.037)*x+j*1.63)+.013*np.sin(tau*4.51*x)
            ph=tau*hz(n)*(1+side*.0017)*x+vib+rng.random()*tau
            s=sum((.39**(k-1))*np.sin(k*ph+.17*k) for k in range(1,6))
            env=np.minimum(1,x/(.84+.11*j))**2*np.minimum(1,(dur-x)/1.72)**2
            add(start,s*env*(.060/(1+.4*j))*(.78+.22*np.sin(2*x+j)),side*(.1+.10*j))
# pitched wooden attacks with an inharmonic shimmer
for start,n in [(0.55,74),(1.21,81),(2.5,76),(3.8,69),(5.46,50),(6.12,62),(6.75,69),(7.37,72),(8.01,77),(9.27,69),(10.51,64),(11.21,67),(12.53,74),(13.86,76),(14.59,81),(15.13,79),(16.5,62),(17.06,69),(17.68,76),(18.35,74)]:
    x=time(4.2)
    ph=tau*hz(n)*x
    s=sum(vol*np.exp(-x*loss)*np.sin(ph*ratio) for ratio,vol,loss in [(1,1,1.53),(2,.26,2.8),(3.006,.145,4),(4.12,.10,7),(6.8,.085,10)])
    add(start,s*(1-np.exp(-x*130))*.072,rng.uniform(-.63,.63))
for start in [5.46,10.48,16.46]:
    x=time(3.0)
    add(start,.22*np.sin(tau*(36.7*x+2.8*(1-np.exp(-x*10))))*np.exp(-x*1.85)*(1-np.exp(-x*57)))
    add(start-1.0,.024*band(len(x),65,320)*np.exp(-abs(x-1)*3.6))
# Stereo room response
for i in range(2):
    x=time(3.2)
    impulse=band(len(x),150,3200)*np.exp(-x*2.25)*(x>.037)
    impulse*=.30/np.linalg.norm(impulse)
    k=2**21
    tail=np.fft.irfft(np.fft.rfft(impulse,k)*np.fft.rfft(mix[:,i],k),k)
    mix[:,i]+=tail[:N]
# Air, distant canopy calls, irregular soil ticks
for side in [-1,1]:
    air=band(N,360,2200)*(.7+.25*np.sin(t*1.81+side))
    add(0,.013*air*(.18+.82*np.clip(5.76-t,0,1)),side)
    add(0,.008*band(N,42,230),side)
for start,freq in [(.81,2800),(1.09,2250),(3.17,2260),(3.39,2730),(4.4,3150)]:
    x=time(.165)
    add(start,.013*np.sin(tau*(freq*x+1900*x*x+1.5*np.sin(x*31)))*np.sin(x*np.pi/.165)**2,rng.uniform(-1,1))
for start in list(rng.uniform(0,20.5,485))+[14.49,14.51,14.59]:
    x=time(.06)
    amp=.046 if abs(start-14.53)<.08 else rng.uniform(.003,.019)
    s=band(len(x),1100,5300)*np.exp(-x*rng.uniform(90,260))
    add(start,amp*s,rng.uniform(-.91,.91))
mix*=np.minimum(np.clip(t/.46,0,1),np.clip((21-t)/1.58,0,1))[:,None]
mix=.82*np.tanh(1.68*mix)
print('peak, rms',np.max(abs(mix)),np.mean(mix**2)**.5)
with wave.open('work/Score.wav','wb') as out:
    out.setparams((2,2,rate,N,'NONE','NONE'))
    out.writeframes((32767*mix).astype('<i2').tobytes())
