# Balances the stems made by sound.py:   python src/mix.py WORKDIR
import numpy as np, sys, os, wave
SR = 48000; WORK = sys.argv[1]; m, a, n, amb = np.load(os.path.join(WORK, 'stems.npy')); N = m.shape[1]
SH = [('01', 11), ('02', 9), ('03', 10), ('04', 9.5), ('05', 8), ('06', 9), ('07', 8.5), ('08', 8.5), ('09', 8), ('10', 14.5), ('11', 8.5), ('12', 9.5), ('13', 7.5), ('14', 9), ('15', 9), ('16', 11), ('17', 21)]
T = {}; t = 0.
for k, d in SH: T[k] = t; t += d
TRIM = {'08': .5, '11': .42, '13': .5, '14': .55, '16': 1.2, '04': 1.5, '05': 1.4}; tr = np.concatenate([np.full(int(round(d * SR)), TRIM.get(s, 1.), np.float32) for s, d in SH]); tr = np.convolve(np.pad(tr, 1200, 'edge')[::48], np.ones(50) / 50, 'same')      # shots with many feet are held back
fx = (a + n) * 1.75 * np.interp(np.arange(N) + 1200, np.arange(len(tr)) * 48, tr).astype(np.float32)
# the music gives way a little to the close sounds, and comes back within half a second
e = np.abs(fx).max(0)[:N // 480 * 480].reshape(-1, 480).max(1); g = 1.; duck = []
for v in e: w = 1 - .35 * min(1., v * 7); g += (w - g) * (.35 if w < g else .025); duck.append(g)
duck = np.interp(np.arange(N), np.arange(len(duck)) * 480 + 240, duck).astype(np.float32)
G = {'score': m * duck * .60, 'effects': fx, 'ambience': amb * 1.0}; end = np.clip((N / SR - .05 - np.arange(N) / SR) / 1.6, 0, 1).astype(np.float32); mix = sum(G.values()) * end; mix -= mix.mean(1, keepdims=True)
for k, x in G.items(): print(f'{k:9s} rms by shot (dB):', ' '.join(f'{s}:{20 * np.log10(np.sqrt((x[:, int(T[s] * SR):int((T[s] + d) * SR)] ** 2).mean()) + 1e-9):.0f}' for s, d in SH)); print(f'{"":9s} peak by shot    :', ' '.join(f'{s}:{20 * np.log10(np.abs(x[:, int(T[s] * SR):int((T[s] + d) * SR)]).max() + 1e-9):.0f}' for s, d in SH))
gain = float(sys.argv[2]) if len(sys.argv) > 2 else 3.4; mix = mix * gain; k = np.abs(mix) > .5; print('samples in the soft limiter: %.4f %%' % (100 * k.mean())); mix[k] = np.sign(mix[k]) * (.5 + .24 * np.tanh((np.abs(mix[k]) - .5) / .24)); print('peak %.3f  length %.3f s' % (np.abs(mix).max(), N / SR))
q = (np.clip(mix.T, -1, 1) * 8388607).astype('<i4').reshape(-1); b = q.view(np.uint8).reshape(-1, 4)[:, :3].tobytes()
with wave.open(os.path.join(WORK, 'sound.wav'), 'wb') as f: f.setnchannels(2); f.setsampwidth(3); f.setframerate(SR); f.writeframes(b)
