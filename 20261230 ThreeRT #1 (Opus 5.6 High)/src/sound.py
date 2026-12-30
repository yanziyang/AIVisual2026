"""Music and sound of the film, made from numbers and a few field recordings.
    python src/sound.py WORKDIR [ENGINE]     writes WORKDIR/sound.wav (48 kHz stereo)
The score (strings, piano, celesta, low swells) is synthesised here; birds, water, wind, crickets, the elk and the loon are
public-domain / CC0 recordings from ENGINE/assets/sounds. 80 beats a minute: one bar is three seconds, and the cuts sit on it."""
import json, os, subprocess, sys, wave
import numpy as np
SR = 48000; here = os.path.dirname(os.path.abspath(__file__)); work = sys.argv[1]; eng = sys.argv[2] if len(sys.argv) > 2 else os.path.join(work, 'engine')
cut = json.load(open(os.path.join(here, 'film', 'cut.json'), encoding='utf8')); start, t = {}, 0.0
for s in cut['order']: start[s['shot']] = t; t += s['seconds']
T = t; N = int((T + 6) * SR); rng = np.random.default_rng(7); time = np.arange(N) / SR
music, room, field = np.zeros((2, N)), np.zeros((2, N)), np.zeros((2, N))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def put(bus, x, at, gain=1.0, pan=0.0, send=0.0):
    """Adds a mono or stereo sound at a time, with its place and its part of the room."""
    i = int(at * SR); x = np.atleast_2d(x)
    if i < 0: x = x[:, -i:]; i = 0
    n = min(x.shape[1], N - i)
    if n <= 0: return
    a = (pan + 1) * np.pi / 4; y = x[:, :n] if x.shape[0] == 2 else np.vstack([x[0, :n] * np.cos(a), x[0, :n] * np.sin(a)]) * 1.2
    bus[:, i:i + n] += y * gain
    if send: room[:, i:i + n] += y * gain * send
def swell(n, a, r):
    e = np.ones(n); k = int(a * SR); q = int(r * SR); k = min(k, n // 2); q = min(q, n - k); e[:k] = np.sin(np.linspace(0, np.pi / 2, k)) ** 2; e[n - q:] *= np.cos(np.linspace(0, np.pi / 2, q)) ** 2; return e
def shape(x, f):
    """Filter by a curve of gain over frequency."""
    n = x.shape[-1]; F = np.fft.rfft(x, axis=-1); return np.fft.irfft(F * f(np.fft.rfftfreq(n, 1 / SR)), n, axis=-1)
def strings(note, dur, bright=1.0, a=.9, r=1.4):
    """A desk of six players: each a little out of tune, with a vibrato of their own; harmonics fall as on a bowed string."""
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(note); out = np.zeros((2, n))
    for k in range(6):
        d = f * 2 ** (rng.normal(0, 5) / 1200); vib = .0035 * np.sin(2 * np.pi * rng.uniform(4.8, 6.0) * t + rng.uniform(0, 6)) * np.clip(t / 1.2, 0, 1); ph = 2 * np.pi * np.cumsum(d * (1 + vib)) / SR + rng.uniform(0, 6); x = np.zeros(n)
        for h in range(1, min(15, int(9000 / f)) + 1): x += np.sin(h * ph + h * k) / h ** 1.15 * np.exp(-(h * f / (2600 * bright)) ** 1.3)
        p = rng.uniform(-.8, .8); out += np.vstack([x * (1 - p), x * (1 + p)]) * .5
    return out * swell(n, a, r) / 6
def piano(note, vel=.6, dur=4.5):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(note); x = np.zeros(n); B = 3.5e-4
    for h in range(1, 14):
        fh = f * h * np.sqrt(1 + B * h * h)
        if fh > 12000: break
        x += np.sin(2 * np.pi * fh * t + h) * np.exp(-t * (.55 + .30 * h) * (f / 260) ** .45) * h ** (-1.5 + .5 * vel) * abs(np.sin(np.pi * h * .13)) * 2.2
    k = np.exp(-t * 90) * rng.normal(0, 1, n) * .05; return (x + shape(k, lambda q: np.exp(-(q / 1800) ** 2))) * np.minimum(1, t / .003) * vel * swell(n, .001, .5)
def bell(note, dur=3.0):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(note); return sum(np.sin(2 * np.pi * f * m * t) * np.exp(-t * d) * g for m, d, g in ((1, 1.6, 1), (2.0, 2.4, .35), (4.02, 5, .28), (6.8, 9, .10))) * np.minimum(1, t / .002)
def low(dur=3.4, f0=62, f1=34):
    n = int(dur * SR); t = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-t * 3.2); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.25) * np.minimum(1, t / .012)
def rise(dur, top=5200):
    """Air that rises into a cut."""
    n = int(dur * SR); x = rng.normal(0, 1, (2, n)); out = np.zeros((2, n)); H = 4096; w = np.hanning(H); q = np.fft.rfftfreq(H, 1 / SR)
    for i in range(0, n - H, H // 4): k = i / n; c = 250 + (top - 250) * k ** 2; out[:, i:i + H] += np.fft.irfft(np.fft.rfft(x[:, i:i + H] * w) * np.exp(-(np.log((q + 1) / c) / .7) ** 2), H) * w * k ** 2.2
    return out
# ---- harmony, one chord a bar (seconds, bass, voices)
BAR = 3.0; chords = [(0, 38, (57, 62, 66)), (3, 38, (57, 62, 64, 69)), (6, 35, (59, 62, 66, 69)), (9, 31, (59, 62, 67, 69)), (12, 38, (62, 66, 69, 74)), (15, 33, (61, 64, 69, 76)), (18, 31, (62, 67, 71, 74)), (19.5, 31, (59, 62, 67, 74)), (22.5, 33, (61, 64, 69, 73)), (24, 35, (62, 66, 71, 78)), (27, 31, (62, 67, 71, 79)), (30, 38, (62, 66, 69, 76)), (33, 31, (59, 62, 66, 71)), (36, 38, (57, 62, 66, 74))]
power = lambda s: float(np.interp(s, [0, 6, 11.9, 12, 18, 19.5, 23, 24, 29, 30, 34, 39], [.32, .42, .55, .95, 1.0, .62, .7, .95, 1.05, .55, .5, .42]))
for i, (s, b, v) in enumerate(chords):
    e = chords[i + 1][0] if i + 1 < len(chords) else T + 1.5; d = e - s + 1.3; p = power(s + .3)
    for m in v: put(music, strings(m, d, .55 + .6 * p, a=.8 if s else 2.2), s - .15 if s else 0, .085 * p, 0, .55)
    put(music, strings(b, d, .5, a=.5), max(0, s - .1), .12 * p, 0, .3); put(music, strings(b + 12, d, .6, a=.5), max(0, s - .1), .08 * p, 0, .3)
# ---- piano figure: broken chords in eighths, thinner in the wood and at night
for i, (s, b, v) in enumerate(chords):
    e = chords[i + 1][0] if i + 1 < len(chords) else T - .6; tones = [b + 12, *v, v[1] + 12, v[0] + 12]; order = [0, 1, 3 % len(v) + 1, 2, len(v) + 1, 2, 3 % len(v) + 1, 1]; p = power(s + .3); step = .375 if 6 <= s < 30 else .75
    for k, q in enumerate(np.arange(s, e - .01, step)): put(music, piano(tones[order[k % 8]], .30 + .25 * p + (.12 if k % 4 == 0 else 0)), q + rng.normal(0, .006), .16 * (.6 + .5 * p), .25 * np.sin(k * 1.7), .5)
# ---- melody: a horn-like line of strings over the open shots, answered by the celesta
for s, m, d, g in [(12, 74, 1.5, 1), (13.5, 78, .75, 1), (14.25, 76, .75, .9), (15, 73, 2.25, .95), (17.25, 74, .75, .9), (18, 71, 1.5, .9), (19.5, 74, 2.25, .55), (21.75, 73, .75, .5), (22.5, 76, 1.5, .6), (24, 78, 1.5, 1), (25.5, 81, .75, 1.05), (26.25, 79, .75, 1), (27, 78, 1.5, 1), (28.5, 74, 1.5, .9), (30, 69, 3, .4), (33, 71, 2.25, .35), (35.25, 69, .75, .3), (36, 66, 3.6, .35)]:
    put(music, strings(m, d + .7, 1.35, a=.16, r=.6), s, .17 * g, .12, .6); put(music, strings(m - 12, d + .7, .9, a=.2, r=.6), s, .11 * g, -.15, .5)
for s, m in [(1.5, 81), (2.25, 86), (4.5, 88), (5.25, 85), (7.5, 90), (8.25, 86), (10.5, 83), (11.25, 86), (20.25, 86), (21, 90), (23.25, 88)] + [(30 + .75 * k, n) for k, n in enumerate((86, 90, 93, 90, 88, 93, 95, 93, 90, 86, 88))] + [(38.25, 98)]: put(music, bell(m), s, .045, .5 * np.sin(s * 3), 1.0)
for k, n in enumerate((98, 95, 93, 90, 88, 86, 83, 81)): put(music, bell(n, 2.4), start['night'] + 5.9 + .095 * k, .052 * (1 - .08 * k), .55 - .16 * k, 1.3)  # the falling star
for s, g in ((0, .35), (6, .4), (12, .95), (19.5, .55), (24, .9), (30, .65)): put(music, low(), s, .55 * g, 0, .12)
for s, d, g in ((12, 2.2, .5), (24, 1.8, .5), (30, 2.4, .5)): put(music, rise(d), s - d, .10 * g, 0, .5)
# ---- field recordings
def rec(name): r = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(eng, 'assets', 'sounds', name + '.ogg'), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout; return np.frombuffer(r, np.float32).reshape(-1, 2).T.astype(float)
def bed(name, keys, off=0.0, gain=1.0):
    x = rec(name); x = x / (np.sqrt((x ** 2).mean()) + 1e-9) * .05; i = int(off * SR); x = np.concatenate([x[:, i:], x], 1); x = np.concatenate([x] * (N // x.shape[1] + 1), 1)[:, :N]; field[:] += x * np.interp(time, *zip(*keys)) * gain
def one(name, at, gain, pan=0, send=.4, a=0, b=None): x = rec(name).mean(0); x = x[int(a * SR):int(b * SR) if b else None]; x = x / (abs(x).max() + 1e-9) * swell(len(x), .02, min(.4, len(x) / SR / 3)); put(field, x, at, gain, pan, send)
bed('birds', [(0, .0), (.8, .9), (6, .8), (12, .45), (19, .35), (24, .2), (26, 0), (60, 0)]); bed('wind', [(0, .25), (6, .2), (11.8, .3), (12.3, .9), (19.5, .7), (24, .7), (27, .4), (39, .35), (60, .3)], 6); bed('stream', [(0, .15), (5.6, .3), (6.1, 1.5), (11.8, 1.3), (12.4, .1), (60, .0)], 4); bed('crickets', [(0, 0), (25.5, 0), (28, .55), (30, .8), (60, .7)])
one('robin', 1.4, .10, -.5); one('robin-2', 5.0, .06, .6); one('solitaire', 8.6, .06, -.6); one('bugle', 20.3, .16, .25, .9, 0, 5.5); one('loon', 31.6, .16, -.35, 1.1, 0, 7)
# ---- the room: a long bright tail made of noise
n = int(3.4 * SR); q = np.arange(n) / SR; ir = rng.normal(0, 1, (2, n)) * np.exp(-q * 1.9) * np.minimum(1, q / .02); ir = shape(ir, lambda f: np.exp(-(f / 5200) ** 1.4) * (1 - np.exp(-(f / 180) ** 2))); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True)); L = 1 << int(np.ceil(np.log2(N + n))); wet = np.fft.irfft(np.fft.rfft(room, L) * np.fft.rfft(ir, L), L)[:, :N]
mix = music + .55 * wet + field; mix = shape(mix, lambda f: 1 - np.exp(-(f / 28) ** 4)); mix *= np.interp(time, [0, .05, T - 1.6, T - .05, T + 9], [0, 1, 1, 0, 0]); mix = mix[:, :int(T * SR)]
# ---- loudness: even out slowly, then keep the peaks round
env = np.sqrt(np.convolve((mix ** 2).mean(0), np.ones(SR // 4) / (SR // 4), 'same') if False else np.maximum(np.cumsum(np.pad((mix ** 2).mean(0), (SR // 8, SR // 8)))[SR // 4:] - np.cumsum(np.pad((mix ** 2).mean(0), (SR // 8, SR // 8)))[:-SR // 4], 0) / (SR // 4))[:mix.shape[1]]
g = (.13 / np.maximum(env, .02)) ** .2 * np.interp(time[:mix.shape[1]], [0, 6, 11.7, 12, 19, 19.8, 23.6, 24, 29.5, 30.5, 34, 39], [.46, .58, .62, 1.15, 1.1, .60, .72, 1.12, 1.15, .62, .55, .5]); mix *= g; mix *= 10 ** (-16.5 / 20) / np.sqrt((mix ** 2).mean()); mix = np.tanh(mix * 1.05) * .92; mix = mix / max(1, abs(mix).max() / .93)
print('peak %.2f  rms %.1f dB  %.2f s' % (abs(mix).max(), 20 * np.log10(np.sqrt((mix ** 2).mean())), mix.shape[1] / SR))
with wave.open(os.path.join(work, 'sound.wav'), 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32767 + rng.uniform(-.5, .5, mix.shape)).astype('<i2').T.tobytes())
