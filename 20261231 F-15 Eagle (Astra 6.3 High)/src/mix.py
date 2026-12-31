"""Break North. Mix and spatialise two original Sound recordings at 48 kHz.

The 32 s reel is a flyby, the hot end of an engine, air in a helmet and a
rocket impact. All effects times refer to the 24 fps picture edit in 13-north.
Run with numpy, e.g. python src/mix.py work
"""
from pathlib import Path
import sys
import wave
import numpy as np

ROOT = Path(__file__).resolve().parent
WORK = Path(sys.argv[1] if len(sys.argv)>1 else "work")
WORK.mkdir(parents=True, exist_ok=True)
RATE = 48000
def read(name):
    with wave.open(str(ROOT/name), "rb") as inp:
        assert (inp.getframerate(),inp.getnchannels(),inp.getsampwidth()) == (RATE,2,2)
        return np.frombuffer(inp.readframes(inp.getnframes()),'<i2').reshape(-1,2).astype('f')/32768

score = read("music-96s-2d63802ff863.wav")
reel = read("music-32s-ef6de98e6e85.wav")
bus = np.zeros_like(score)
samp = lambda s: round(s*RATE)
gain = lambda db: 10**(db/20)
def ramp(t,w):
    u=np.clip(t/max(w,.00001),0,1)
    return u*u*(3-2*u)

def add(t, signal, db=0, rise=.02, tail=.06, pan=0):
    # Constant power panning with a 0.48 ms interaural delay at the endpoints.
    n=len(signal)
    u=np.arange(n,dtype='f')/RATE
    p=np.interp(u,[0,u[-1]],pan) if isinstance(pan,tuple) else np.full(n,pan,dtype='f')
    env=ramp(u,rise)*ramp(u[-1]-u,tail)*gain(db)
    i=samp(t)
    left=max(0,-i)
    right=min(n,len(bus)-i)
    if left>=right:return
    for ch,side in enumerate((-1,1)):
        a=signal if signal.ndim==1 else signal[:,ch]
        if np.any(p):
            a=np.interp(u-np.maximum(0,-p*side)*.00048,u,a)
        v=a*env*np.sqrt(1+side*p)
        bus[i+left:i+right,ch]+=v[left:right]

def eq(a,low,high):
    n=len(a)
    f=np.fft.rfftfreq(n,1/RATE)
    filt=(1+(f/high)**6)**-.5*(1+(low/(f+1e-4))**4)**-.5
    return np.fft.irfft(np.fft.rfft(a,axis=0)*filt[:,None],n,axis=0).astype('f')

def clip(t,src,d,db,speed=1.,pan=0,fade=(.08,.16),band=None):
    n=samp(d)
    u=src*RATE+speed*np.arange(n)
    ix=np.clip(np.floor(u).astype(int),0,len(reel)-2)
    v=reel[ix]+(reel[ix+1]-reel[ix])*(u%1)[:,None]
    if band:v=eq(v,*band)
    add(t,v,db,*fade,pan)

def passby(t,speed,db,side):
    # The transient on the recording starts at 3.31 s.
    clip(t-2.54/speed,.77,6.75/speed,db,speed,(-side,side),(.6,.92))
    clip(t+.11,3.34,2.7,db-10,.63,side*.46,(.12,.93),(30,750))

def wake(a,b,db,rate=1,pan=0,band=(27,11600)):
    clip(a,8.32,min(b-a,5.83/rate),db,rate,pan,(.25,.44),band)

def whoosh(t,db,p=0,speed=1):
    clip(t-1.35/speed,24.56,1.46/speed,db,speed,(-p,p),(.36,.09))

def helmet(t,d):
    # Muffled turbine through a canopy, a close inhale and two regulator breaths.
    wake(t-.16,t+d+.2,-11,.86,0,(43,640))
    clip(t-.08,17,d+.21,11,.88,0,(220,5600))
    for j in range(2):
        st=t+.18+1.65*j
        if st>t+d-.34:break
        clip(st,18.2,.68,13.5,1.52,-.14,(.21,.30),(610,4200))
        clip(st+.64,16.56,.78,6,.84,.08,(.15,.39),(280,3400))

def alert(t,d,rate,db):
    u=np.arange(samp(d))/RATE
    a=2*np.pi*rate*u
    add(t,np.sin(a)+.24*np.sin(2*a),db,.007,.012,-.06)

def impact(t,db,p=0):
    clip(t-.085,26.035,4.2,db,.9,p,(.04,1.36))
    clip(t+.014,26.105,3.4,db-3,.52,p*.4,(.03,1.1),(28,225))

# The Narrows
clip(0,1.25,3.62,1,.81,(-.54,.08),(.65,1.07))
wake(.56,4.68,-3,.91,(.31,-.12))
helmet(4.5,3)
passby(7.61,1.19,-1,.65)
wake(8.34,12.18,-4,1.25,(-.18,.45))
helmet(12,2.5)
for i in range(6):alert(13.02+.212*i,.089,1180,-26)
wake(14.33,19.5,-1,.80,(.12,-.21))
impact(15.045,-6)
wake(17.28,20.7,-5,1.19,.32)
whoosh(21.22,1,.6,1.26)
clip(21.12,26.081,1.02,-4,1.37,.23,(.01,.51))
passby(23.54,.97,1.1,-.82)
whoosh(24.11,-1,.75,1.63)
wake(24.46,27.16,-3,1.31,-.26)
for i in range(7):
    t=[26.63,26.92,27.22,27.87,28.83,30.07,30.37][i]
    clip(t,26.13,.27,-10,1.87-i*.135,(-.51,.58)[i%2],(.004,.21),(220,13300))
wake(27.07,31.3,-5,.64,(-.40,.28),(32,2300))
whoosh(29.18,1.6,.94,.86)
passby(30.94,1.22,-4,.56)
wake(31.01,33.98,-3,1.17)
# White air. Keep some room around the horn entrance.
clip(33.06,16.6,4.93,8,.56,0,(.66,1.2))
wake(34.22,39.67,-8,.68,.16,(39,3400))
wake(39.66,43.37,-7,1.0,-.16)
passby(42.82,1.2,.45,.83)
wake(43.05,46.21,-4,.96,.32)
helmet(46.05,3)
wake(48.86,52.32,-3,1.28,-.15)
passby(52.3,1.13,-4,-.73)
wake(52.28,56.1,-3,.95,(.25,-.43))
helmet(56,3)
for i in range(6):alert(56.22+i*.192,.076,846,-25)
alert(57.45,1.36,907,-27.5)
# Rail, interception and breakup
wake(58.91,62.29,-6,.96,.33)
whoosh(60.04,0,.6,1.31)
clip(59.856,26.12,1.94,-2,1.12,.26,(.008,.87))
clip(60.82,24.7,2.52,2,.50,(.35,-.24),(.52,.19))
wake(62.02,65.08,-6,1.57,.12,(225,11500))
whoosh(64.76,-3,.69,1.15)
wake(65.09,67,-5,1.06,(-.12,.39))
whoosh(66.98,3,-.66,1.11)
impact(67.012,1.25,-.11)
for st,p,k in [(67.34,-.64,1.27),(68.18,.69,.71),(69.40,-.2,1.1)]:
    clip(st,26.1,1.02,-4.5,k,p,(.012,.53))
passby(71.52,.94,-2,.84)
wake(70.17,73.08,-4,.63,-.14)
# View through the falling smoke. Hard cut to the water at 75:10.
bus[samp(72.76):samp(75.29)]*=np.interp(np.arange(samp(2.53))/RATE,[0,.33,2.1,2.53],[1,.02,.035,.90])[:,None]
clip(73.31,19,2.0,6,.75,-.22,(.31,.36))
whoosh(75.4,-6,.42,1.56)
impact(75.44,-.3)
clip(75.43,16.1,4.4,17,1.43,.15,(.07,1.6),(250,15900))
clip(75.5,8.38,3.42,-7,1.58,(-.42,.52),(.16,1.11),(600,11900))
wake(77.88,81.15,-3,.84,.11)
passby(79.39,1.74,-5,.53)
helmet(81,4)
wake(84.94,90.8,-8,.75,(-.26,.12))
passby(91.055,1.3,-7,.70)
# Ride the score under the close effects. The limiter links both channels.
def envelope(keys):
    times,values=zip(*keys)
    return gain(np.interp(np.arange(len(bus))/RATE,times,values)/1.).astype('f')[:,None]
music_fader=envelope([(0,-1),(9,0),(14,-2),(29,-2),(34,-3),(47,-4),(56,-5),(64,-4),(66.9,-5),(67,-9),(69,-6),(72.8,-4),(74,-3),(80,-1),(84,-2),(96,-1)])
mix=bus*.82+score*music_fader
mix=eq(mix,24,19800)
mix*=1.33
peak=np.max(np.abs(mix.reshape(-1,240,2)),axis=(1,2))
env=np.ones_like(peak)
for i,p in enumerate(peak):
    env[i]=min(.87/max(p,.0001),1,env[i-1]+.013)
for i in range(len(env)-2,-1,-1):env[i]=min(env[i],env[i+1]+.089)
mix*=np.interp(np.arange(len(mix))/240,np.arange(len(env)),np.minimum(env,np.roll(env,1)))[:,None]
mix[-RATE:]*=np.linspace(1,0,RATE)[:,None]
print('stereo seconds',len(mix)/RATE,'peak',np.max(np.abs(mix)),'rms',np.mean(mix**2)**.5)
with wave.open(str(WORK/'sound.wav'),'wb') as out:
    out.setparams((2,2,RATE,len(mix),'NONE','PCM'))
    out.writeframes((np.clip(mix,-1,1)*32767).astype('<i2').tobytes())
