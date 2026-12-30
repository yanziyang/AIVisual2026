"""PIP 07 sound edit. Run with the saved Sound score in this folder."""
from pathlib import Path
from flight import clock,train,plan,run
import numpy as np
import wave
rng=np.random.default_rng(71)
sr=48000;n=24*sr;t=np.arange(n)/sr;pi=np.pi
def save(name,a):
    with wave.open(name+'.wav','wb') as f:
        f.setparams((2,2,sr,0,'NONE','NONE'))
        f.writeframes(np.int16(np.clip(a,-1,1)*32766).tobytes())
def load(path):
    with wave.open(str(path)) as f:
        assert (f.getnchannels(),f.getframerate(),f.getsampwidth())==(2,sr,2)
        return np.frombuffer(f.readframes(n),np.int16).reshape(-1,2)/32768.
def noise(lo,hi,count=n):
    # Pink energy taper between smooth frequency shoulders
    a=np.fft.rfft(rng.standard_normal(count));freq=np.maximum(.01,np.fft.rfftfreq(count,1/sr))
    a*=1/np.sqrt((1+(lo/freq)**6)*(1+(freq/hi)**6)*freq)
    b=np.fft.irfft(a,count)
    return b/np.std(b)
def sm(a,b,x=t):
    u=np.clip((x-a)/(b-a),0,1)
    return u*u*(3-2*u)
def bell(start,width):return np.exp(-((t-start)/width)**2)
def tone(freq):
    return np.sin(2*pi/sr*np.cumsum(freq))
def delay(a,dt):
    q=int(sr*dt)
    return np.pad(a,(q,0))[:len(a)]
def event(x,at,pan=0,level=1):
    i=int(sr*at)
    if i>=n:return
    size=min(len(x),n-i)
    p=np.clip(pan,-.94,.94)
    out[i:i+size]+=x[:size,None]*np.sqrt([1-p,1+p])*level
def track(x,pan=0):
    out[:,0]+=x*np.sqrt(1-pan);out[:,1]+=x*np.sqrt(1+pan)
def moving(x,env,pan=0):
    track(x*env,pan)
def stereo(lo,hi,vol):
    for j in range(2):out[:,j]+=noise(lo,hi)*vol
def transient(at,length,lo,hi,amp,decay,pan=0):
    u=np.arange(int(sr*length))/sr
    event(noise(lo,hi,len(u))*(1-np.exp(-u*4000))*np.exp(-u*decay),at,pan,amp)
def impact(at,pitch,level,pan):
    u=np.arange(int(.9*sr))/sr
    event((1-np.exp(-u*550))*np.exp(-u*6.25)*tone(pitch+97*np.exp(-u*39)),at,pan,level)
    transient(at,.72,34,135,level*.44,10,pan)
def chirp(at,duration,points,amp,pan=0):
    u=np.arange(int(duration*sr))/sr
    freq=np.interp(u/duration,np.linspace(0,1,len(points)),points)
    phi=2*pi/sr*np.cumsum(freq)
    e=np.sin(pi*u/duration)**.66
    event((np.sin(phi)+.18*np.sin(2*phi)+.06*np.sin(3*phi))*e,at,pan,amp)
out=np.zeros((n,2))
key=np.arange(24*120+1)/120
def sample(f):return np.interp(t,key,[f(s) for s in key])
s=sample(clock);y=sample(run)
speed=sample(lambda t:(run(t+.005)-run(t-.005))/.01)
# Covered gallery ambience and rail wind
stereo(75,257,.009+speed*.00049)
stereo(850,7200,.0019+speed*.00022)
stereo(105,2350,.0036+.012*sm(14.75,16.05)*(1-sm(17,20)))
track(noise(31,91)*(.006+.012*speed/22))
track(tone(54+np.sin(2*t)*.07)*.0034)
for i in range(1,31):
    moment=np.interp(i*10,y,t)
    amp=.0055+.006*min(1,abs(9.8-moment)/2)
    moving(noise(210,1790),amp*bell(moment,.083),.34*(-1)**i)
# Motor revs respond to acceleration, attitude and the shot's time ramp
bodypan=sample(lambda t:.6*np.clip(-plan(t)[0][0,2],-.8,.8))
drive=(1-sm(21.28,22.67))*(1-.56*sm(6.82,8.9)+.56*sm(11.7,13.65))
whine=(.0115+.006*bell(2.3,.8)+.01*bell(17.8,1.2)+.014*sm(18.6,20))*np.sqrt(drive)
for j in [-1,1]:
    rpm=drive*(157+10*np.sin(4.73*s+j*.3)+4*np.sin(12*s)+17*bell(2.8,.5)+47*bell(4.84,.41)+42*bell(6.12,.6)+57*bell(15.89,.62)+68*bell(17.63,.88)+37*bell(19.97,.68)+2*j+1.17*noise(.7,15))
    phi=np.cumsum(rpm)*2*pi/sr
    blades=np.sin(phi)+.48*np.sin(2*phi)+.19*np.sin(3*phi)+.16*np.sin(6*phi)+.085*np.sin(9*phi)
    motor=noise(178,1800)*(.56+.19*np.cos(phi*.251))
    moving(blades+motor,whine*(.88+.1*np.sin(37*s+j)),bodypan+.35*j)
# Screen pan changes sides as the camera overtakes the courier
left=sample(lambda t:train(t,-1));right=sample(lambda t:train(t,1))
for j,leading,length,nose,tail in [(1,right,360,4.35,13.9),(-1,left,100,7.5,15.64)]:
    p=(y-leading)*j
    speedrel=np.gradient(p)*sr
    inside=sm(-4,1,p)*(1-sm(length-1,length+8,p))
    direction=.64*(1-2*sm(4.8,6.03)) if j>0 else .61
    dist=np.hypot(p,2.45)
    incoming=2.45/dist
    rush=inside*(.39+.61*np.minimum(1,speedrel/52))
    moving(noise(45,160),rush*.032,direction*.37)
    moving(noise(256,2350),rush*.017,direction)
    moving(noise(860,7800),.048*incoming,direction)
    moving(noise(60,460),.071*incoming,direction*.64)
    # Harmonic traction whine, continuously dropping frequency during the pass
    freq=(225-42*np.tanh(p/5))*(1-.34*sm(6.72,9.)+.34*sm(11.5,13.55))
    moving(tone(freq)+.47*tone(freq*1.497)+.26*tone(freq*3.02),.039*(2.45/dist)**.76,direction)
    clicks=np.exp(-(np.sin(pi*p/20)/.22)**2)
    moving(noise(94,576),.023*clicks*rush,direction)
    moving(noise(30,145),.042*np.exp(-((p-length)/9)**2),direction)
    impact(nose-.046,43,.17,.25)
    impact(np.interp(length,p,t),58,.086,.18*j)
# Wheel and rail flash. A small number of close, sharp pings over the granular spray.
for a,b,pan in [(4.3,4.92,.63),(7.55,8.05,.61),(8.41,11.7,-.67),(11.86,12.88,.68)]:
    for i in range(int(88*(b-a))):
        x=rng.uniform(a,b)
        transient(x,.066,1650,10800,rng.uniform(.003,.031),rng.uniform(92,471),np.clip(pan+rng.normal(0,.27),-.9,.9))
    for i in range(int(6*(b-a))):
        x=rng.uniform(a,b)
        f=rng.uniform(1300,4800);u=np.arange(9600)/sr
        event(np.sin(2*pi*f*u)*np.exp(-u*44),x,pan,.007)
    moving(noise(830,10300),.009*sm(a,a+.12)*(1-sm(b,b+.18)),pan)
moving(tone(710+410*np.sin(t*.64)+20*np.sin(t*17)),.007*bell(9.85,1.43),-.62)
# Pressure bloom through the turn and release
impact(8.43,39,.121,-.12)
moving(noise(155,2170),.034*bell(12.77,.52),.46*np.sin(4*t))
impact(13.32,42,.13,.09)
moving(noise(80,670),.037*bell(15.35,.35),-.52)
# Landing servo, docking springs, pad acknowledgment and PIP's response
for a,b in [(18.9,19.58),(20.29,21.05),(22.17,22.57),(22.76,23.16)]:
    env=sm(a,a+.045)*(1-sm(b-.07,b))
    moving(noise(510,2540)+.51*tone(381+239*env),.006*env)
for i,start in enumerate([21.288,21.358,21.507]):
    k=[1.,.57,.29][i]
    impact(start,89,.153*k,0)
    transient(start,.198,420,5260,.084*k,59,.23*(-1)**i)
    transient(start+.02,.216,100,1190,.065*k,22)
chirp(21.59,.103,[820,840,829],.027,-.23)
chirp(21.713,.163,[1270,1251,1240],.025,.23)
chirp(22.286,.134,[516,789,1105,1052],.044,-.08)
chirp(22.47,.298,[790,1150,1350,1280,1160],.037,.06)
chirp(22.884,.14,[680,860,827],.02,.06)
# Early reflections and diffuse station tail
send=out.copy()
for j in range(2):
    for delta,level in [(.023,.17),(.051,.094),(.079,.084),(.153,.063),(.22,.046),(.37,.028)]:
        out[:,j]+=level*delay(send[:,1-j],delta*(1+.113*j))
    impulse=noise(131,3800,sr*2)*np.exp(-np.arange(sr*2)/sr*4.61)
    impulse*=.19/np.linalg.norm(impulse)
    out[:,j]+=np.fft.irfft(np.fft.rfft(send[:,j],2*n)*np.fft.rfft(impulse,2*n),2*n)[:n]
score=load(next(Path().glob('music*.wav')))
score*=np.interp(t,[0,4.1,5.8,7.1,12.9,13.65,17],[1.47,1.1,1.16,.96,.93,.72,.84])[:,None]
fx=out.copy()
out=score+fx
out*=sm(0,.118)[:,None]*(1-sm(23.19,23.99))[:,None]
out=.918*np.tanh(1.25*out)
print('peak',np.max(abs(out)),'RMS',20*np.log10(np.std(out)))
save('fx',fx);save('mix',out)
