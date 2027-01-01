"""Dry synthesis and a stereo approximation of the garage's long decay. No samples."""
from array import array
from math import exp, sin, tau, sqrt, tanh
from pathlib import Path
from random import Random
import wave

rng = Random(613)
rand = rng.random
rate = 48000
N = 22 * rate
left, right = (array('f', [0]) * N for _ in range(2))

def add(i, x, pan):
    if 0 <= i < N:
        left[i] += x * (1 - pan)
        right[i] += x * (1 + pan)

def splash(time, amp, pan):
    # A short, upward-sweeping bubble resonance behind the broadband transient.
    f = 430 + 740 * rand()
    for k in range(7200):
        t = k / rate
        ring = sin(tau * f * t * (1 + 1.5*t))
        value = (2*rand()-1)*exp(-t*192) + ring*exp(-t*43)*(1-exp(-t*390))
        add(int(time*rate)+k, amp*value, pan)
    for _ in range(6):
        start = int((time+rand()*.12)*rate)
        f = 1240+rand()*2380
        for k in range(1100):
            t = k/rate
            add(start+k, amp*.084*sin(tau*f*t*(1+5*t))*exp(-t*180), pan)

def impact(time, amp, decay, pan, freq):
    start = int(time*rate)
    lp = 0
    for k in range(int(rate*decay*5)):
        t = k/rate
        lp += .073*(rand()-.5-lp)
        x = (rand()-.5)*exp(-t*253) + lp*exp(-t/decay)*2
        x += .47*sin(tau*(freq*t+.94*(1-exp(-34*t))))*exp(-t/decay)
        x += .13*sin(2.63*tau*freq*t)*exp(-3*t/decay)
        add(start+k, amp*x, pan)

for j in range(7):
    t = -(j*.719)%2.57
    while t < 22:
        splash(t, .028+.084*rand(), .61*sin(j*7.27))
        t += 2.57
for _ in range(176):
    splash(rand()*22, .004+.014*rand(), rand()-.5)

impact(.32,.19,.58,.0,36)
impact(5.98,.16,.37,-.25,48)
impact(9.98,.14,.41,.18,39)
impact(13.93,.23,.36,-.12,47)
for t,amp in [(15.17,.35),(15.33,.14),(15.54,.21),(15.65,.17),(15.99,.46)]:
    impact(t,amp,.039,.06,239)
    impact(t+.019,amp*.47,.063,-.1,116)
impact(16.02,.58,.62,0,42)
impact(16.99,.28,.47,.09,35)

for ch in (left, right):
    slow = mid = fast = 0.
    for i in range(N):
        t = i/rate
        w = rand()-.5
        fast += .49*(w-fast)
        mid += .062*(w-mid)
        slow += .005*(w-slow)
        swell = .39+.19*sin(t*1.31)+.12*sin(t*3.85)
        rush = sum(exp(-((t-cut)/.39)**2) for cut in (6,10,14,16,17))
        bed = .011*(fast-mid)+.084*mid+.47*slow
        ch[i] += bed*(swell+.82*rush)
        if t>16:
            # A low uneven mechanical idle after the relays close.
            u = t-16
            phase = tau*(27*u+3.4*(1-exp(-u*2.8))+.12*sin(u*5.7))
            ch[i] += (1-exp(-u*16))*(.049*sin(phase*2)+.021*sin(phase*3+.38)+.014*sin(phase*5+.47)+.38*slow)
    wet = array('f',[0])*N
    for delay, gain in [(.047,.79),(.083,.73),(.107,.65),(.151,.54),(.193,.47)]:
        lag = int(rate*(delay+rand()*.004))
        buf = array('f',[0])*lag
        lp = 0.
        for i in range(N):
            j = i%lag
            lp += .39*(buf[j]-lp)
            wet[i] += .214*lp
            buf[j] = ch[i]+gain*lp
    for i in range(N):
        ch[i] += wet[i]

samples = array('h')
for i in range(N):
    env = min(1,i/(rate*.35),(N-i)/(rate*1.03))
    for ch in (left,right):
        samples.append(int(30000*env*tanh(2.72*ch[i])))
Path('frames').mkdir(exist_ok=True)
with wave.open('frames/sound.wav','wb') as dest:
    dest.setparams((2,2,rate,0,'NONE','NONE'))
    dest.writeframes(samples.tobytes())
