"""Stereo perspective mix of the three original field-style sound effects."""
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter,sosfilt,resample_poly
from pathlib import Path
S=48000
N=S*24
t=np.arange(N)[:,None]/S
def fader(x,y):
    q=np.clip((t-x)/(y-x),0.,1.)
    return q*q*(3.-2.*q)
def filter_audio(a,hz,kind='lowpass',n=3):
    return sosfilt(butter(n,hz,kind,fs=S,output='sos'),a,axis=0)
def load(name):
    rate,a=wavfile.read('sound/'+name+'.wav')
    assert rate==S
    return a/32768.
def cue(a,start):
    first=int(start*S)
    v=np.zeros((N,2))
    length=min(len(a),N-first)
    v[first:first+length]=a[:length]
    return v
def build():
    roar=load('Falls')
    birds=load('Forest')
    plunge=load('Plunge')
    wet=fader(5.35,5.59)*(1-fader(12.89,13.19))
    near=fader(13.08,23.86)
    # Bring the answering call into the first stretch of open air.
    distant=cue(birds[S*13:S*18],.22)
    chirps=filter_audio(distant,2700,'highpass')*fader(.22,1.4)*(1-fader(3.33,5.2))
    land=birds*(3.22-1.84*near)+chirps*2.16
    fall=roar*(.63+.6*fader(.0,12.9)+1.52*near)
    fall+=filter_audio(roar,189)*(.51+near*.51)
    deep=filter_audio(roar,277)*1.83+filter_audio(birds,530)*.53
    stream=(land+fall)*(1.-wet)+wet*deep
    # Offset the impact transient to match the front of the lens.
    entrance=cue(plunge,4.39)
    early=1.-fader(5.41,6.18)
    gurgle=entrance*early+filter_audio(entrance,1230)*(1.-early)
    gurgle*=.81+.65*fader(5.89,6.9)
    gurgle*=1.-fader(12.83,14.28)
    # Short, decaying stereo reflections from the stone walls.
    for dt,gain in [(.041,.23),(.119,.14),(.226,.085),(.357,.047)]:
        for k,pan in enumerate([.94,1.05]):
            j=round(dt*pan*S)
            gurgle[j:,k]+=gain*gurgle[:-j,k]
    rise=cue(resample_poly(plunge[int(1.57*S):int(3.99*S)],6,5,axis=0),12.42)
    rise*=fader(12.42,12.99)*(1.-fader(13.14,14.81))
    a=filter_audio(stream+gurgle+rise*1.74,26,'highpass')
    a*=fader(0.,.34)*(1.-fader(23.12,24.))
    a=np.tanh(a*1.23)*.927
    print('RMS by second, dB',np.round(20*np.log10(np.std(a.reshape(24,-1),axis=1)),1))
    wavfile.write('work/river.wav',S,np.int16(a*32767))
if __name__=='__main__':
    Path('work').mkdir(exist_ok=True)
    build()
