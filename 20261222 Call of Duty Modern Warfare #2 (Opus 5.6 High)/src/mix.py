# Final mix: ducking, hearing loss after the blasts, limiter. Reads WORKDIR/stems.npy from sound.py, writes WORKDIR/sound.wav.
import numpy as np, sys, os, wave
from numpy.fft import rfft, irfft, rfftfreq
F = np.float32; SR = 48000; WORK = sys.argv[1]; S = np.load(os.path.join(WORK, 'stems.npy')); fx, mb, vo, VO = S[0:2], S[2:4], S[4:6], S[6]; N = S.shape[1]; DUR = N / SR; rng = np.random.default_rng(3)
EXPL, HELI, HIT, AFTER = 96.6, 100.9, 128.4, 132.7
FX, MUSIC, VOICE, GAIN, CEIL = 1.0, 1.1, 1.25, 1.25, .80      # balance
# scene levels in dB: [seconds, effects, music]; the quiet scenes are quiet so that the fight and the fall are not
SC = [(0, -3, -2), (15, -2, -1), (23.4, -3, -2), (24.6, -1, 1), (30, -4, -4), (36, -5, -3), (42.4, -5, -2), (50.4, -5, -4), (57.5, -5, -5), (63.5, -4, -3), (72, -4, -3), (78.0, -3, -2), (83, -8, -3), (88.5, -8, -3), (91.7, -8, -3), (96.5, -7, -3), (96.62, 1, -2), (100.8, 0, -1), (102, 0, -3), (105.9, -7, -4), (111.4, -6, -4), (116, -6, -3), (121.2, -4, -1), (124.2, -5, 0), (128.3, -4, 0), (128.42, 2, 0), (132.7, 0, -2), (140, -3, -1), (148.2, -4, -3), (159.7, -4, 1), (178.2, -4, 0)]
def lp(x, fc, o=4): X = rfft(x, 8640000); f = np.maximum(rfftfreq(8640000, 1 / SR), 1); return irfft(X / np.sqrt(1 + (f / fc) ** (2 * o)), 8640000)[:N].astype(F)
def hp(x, fc, o=4): X = rfft(x, 8640000); f = np.maximum(rfftfreq(8640000, 1 / SR), 1); return irfft(X / np.sqrt(1 + (fc / f) ** (2 * o)), 8640000)[:N].astype(F)
def bright(x, g=.55): X = rfft(x, 8640000); f = rfftfreq(8640000, 1 / SR); return irfft(X * (1 + g * (f / 3200) ** 2 / (1 + (f / 3200) ** 2)), 8640000)[:N].astype(F)
def curve(pts): p = np.array(pts, float); return np.interp(np.arange(N) / SR, p[:, 0], p[:, 1]).astype(F)
def follower(x, rel):
    k = 480; m = np.abs(x).max(0) if x.ndim == 2 else np.abs(x); m = m[:len(m) // k * k].reshape(-1, k).max(1); o = np.zeros(len(m)); v = 0.; c = np.exp(-k / SR / rel)
    for i, q in enumerate(m): v = max(q, v * c); o[i] = v
    return np.interp(np.arange(x.shape[-1]), np.arange(len(o)) * k, o).astype(F)
sc = np.array(SC, float); lev = lambda j: (10 ** (np.interp(np.arange(N) / SR, sc[:, 0], sc[:, j]) / 20)).astype(F); fx = np.stack([bright(q) for q in fx]) * lev(1); mb = mb * lev(2)
ve = lp(follower(VO, .35), 6, 1).clip(0, 1); fe = follower(fx, .30)
mus = mb * (1 - .58 * ve) / (1 + .45 * np.maximum(0, fe - .35)); fx = fx * (1 - .62 * ve) / (1 + .5 * np.maximum(0, fe - .7))
slow = curve([(0, 1), (EXPL + .35, 1), (EXPL + .7, .0), (HELI - .5, .0), (HELI + .05, 1), (HIT + 1.0, 1), (HIT + 2.6, .25), (AFTER, .15), (AFTER + 4.5, 1), (DUR, 1)])   # hearing goes after the blasts
for c in (0, 1): fx[c] = fx[c] * slow + lp(fx[c], 330, 2) * (1 - slow)
mix = fx * FX + mus * MUSIC + vo * VOICE; mix = np.stack([hp(mix[c], 24, 2) for c in (0, 1)])
mix *= GAIN; k = 96; mix = np.stack([lp(q, 17000, 8) for q in mix]); pk = np.abs(mix).max(0)
for h in (.25, .5, .75):      # peaks between the samples count too
    for q in mix: X = rfft(q, 8640000); pk = np.maximum(pk, np.abs(irfft(X * np.exp(2j * np.pi * h * np.arange(len(X)) / 8640000), 8640000)[:N]).astype(F))
pk = np.concatenate([pk, np.zeros((-len(pk)) % k, F)]).reshape(-1, k).max(1); need = np.minimum(1, CEIL / np.maximum(pk, 1e-6)); L = 6; look = np.min(np.stack([np.roll(need, s) for s in range(-L, L + 1)]), 0); g = np.empty_like(look); v = 1.; c = np.exp(-k / SR / .18)
for i, q in enumerate(look): v = min(q, 1 - (1 - v) * c); g[i] = v
g = np.convolve(np.pad(g, L, mode='edge'), np.ones(2 * L + 1) / (2 * L + 1), 'same')[L:-L]; mix *= np.interp(np.arange(N), np.arange(len(g)) * k + k / 2, g).astype(F)
mix *= curve([(0, 0), (.3, 1), (DUR - 1.2, 1), (DUR - .03, 0), (DUR, 0)]); mix = np.clip(mix, -.95, .95)
with wave.open(os.path.join(WORK, 'sound.wav'), 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.round(mix.T * 32767 + rng.uniform(-.5, .5, (N, 2))).astype('<i2').tobytes())
print('sound.wav', round(DUR, 2), 's')
