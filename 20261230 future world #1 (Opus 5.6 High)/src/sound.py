"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/shots.json (written by node src/render.mjs film), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   120 beats a minute, the grid the picture is cut to: one beat = 12 frames, one bar = 2 seconds. D minor in the rain, D major above the clouds.
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; FS = 48000; FPS = 24; L = json.load(open(os.path.join(work, 'shots.json'))); S = {}; T = 0
for i, n in L: S[i] = T / FPS; T += n
T /= FPS; N = int(T * FS); B = .5; BAR = 2.
sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1)); U = lambda sec: np.arange(int(sec * FS)) / FS; hz = lambda m: 440 * 2 ** ((m - 69) / 12)
BUS = {}; KICKS = []
def put(bus, x, when, pan=0., g=1.):
    b = BUS.setdefault(bus, np.zeros((2, N + 6 * FS), 'f4')); i = int(round(when * FS)); x = np.atleast_2d(x); x = np.vstack([x, x]) if len(x) == 1 else x; j = max(0, -i); n = min(x.shape[1], b.shape[1] - i); a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    if n > j: b[0, i + j:i + n] += x[0, j:n] * g * np.cos(a) * 1.414; b[1, i + j:i + n] += x[1, j:n] * g * np.sin(a) * 1.414
SIZES = np.array(sorted(2 ** a * 3 ** b * 5 ** c for a in range(4, 24) for b in range(4) for c in range(4) if 2 ** a * 3 ** b * 5 ** c < 2 ** 24)); quick = lambda n: int(SIZES[np.searchsorted(SIZES, n)])      # sizes the Fourier transform is fast at
def filt(x, g): n = quick(len(x) + 4096); return np.fft.irfft(np.fft.rfft(x, n) * g(np.fft.rfftfreq(n, 1 / FS)), n)[:len(x)]
low = lambda c, p=2: (lambda f: 1 / np.sqrt(1 + (f / c) ** (2 * p))); high = lambda c, p=2: (lambda f: 1 / np.sqrt(1 + (c / np.maximum(f, .1)) ** (2 * p))); band = lambda f, c, w: np.exp(-(np.log2(np.maximum(f, 1) / c) / w) ** 2)
def noise(n, seed): return np.random.default_rng(seed).standard_normal(n)
def shaped(seed, shape, n, size=2048):                        # noise whose colour moves: shape(frequency, second)
    hop = size // 4; w = np.hanning(size + 1)[:-1]; x = noise(n + size * 2, seed); out = np.zeros(n + size * 3); f = np.fft.rfftfreq(size, 1 / FS); m = (n + size) // hop
    for a in range(0, m, 512):
        k = np.arange(a, min(a + 512, m)); Y = np.fft.irfft(np.fft.rfft(x[(k[:, None] * hop + np.arange(size))] * w, axis=1) * shape(f[None], (k * hop / FS)[:, None]), size, axis=1) * w
        for p in range(min(4, len(k))): Z = Y[p::4]; i = k[p] * hop; out[i:i + Z.size] += Z.ravel()       # every fourth block lies end to end
    return out[size // 2:size // 2 + n] / 1.5
def slowly(rate, seed, lo, hi, x): k = np.random.default_rng(seed).random(int(x[-1] * rate) + 4); y = x * rate; i = y.astype(int); f = y - i; f = f * f * (3 - 2 * f); return lo + (hi - lo) * (k[i] * (1 - f) + k[i + 1] * f)
fade = lambda n, a, r: np.minimum(np.minimum(np.arange(n) / max(a * FS, 1), 1), np.minimum((n - np.arange(n)) / max(r * FS, 1), 1))

# ---------------- instruments ----------------
memo = {}
def saw(f, u, seed, det): r = np.random.default_rng(seed); return sum(((f * 2 ** (d / 12) * u + r.random() + .0012 * np.sin(2 * np.pi * (4.6 + r.random()) * u + r.random() * 6)) % 1) * 2 - 1 for d in det) / len(det)
def section(m, sec, bright=2200, atk=.12, rel=.35, seed=0, det=(-.13, -.07, -.02, .03, .08, .14), body=1.):   # string section, stereo
    key = ('s', m, round(sec, 3), bright, atk, rel, len(det))
    if key not in memo:
        u = U(sec + rel); f = hz(m); e = np.minimum(u / atk, 1) ** 1.4 * np.clip((sec + rel - u) / rel, 0, 1) ** 1.5; memo[key] = np.vstack([filt(saw(f, u, seed + c * 7 + m, det), lambda q: low(bright, 2)(q) * high(f * .7, 2)(q) * (1 + .7 * band(q, 480, .5) + .5 * band(q, 1300, .5))) * e for c in (0, 1)]) * .55 * body
    return memo[key]
def spic(m, bright=2600, sec=.17):                                                    # short bowed note
    key = ('p', m, bright, sec)
    if key not in memo: u = U(sec + .12); f = hz(m); e = np.minimum(u / .006, 1) * np.exp(-u / (sec * .42)); memo[key] = filt(saw(f, u, m, (-.09, -.03, .04, .10)) + .25 * noise(len(u), m) * np.exp(-u / .012), lambda q: low(bright, 2)(q) * high(f * .7, 2)(q) * (1 + .8 * band(q, 600, .6))) * e * .8
    return memo[key]
def brass(m, sec, power=1., rel=.3):                                                      # horns to full brass: louder is brighter
    key = ('b', m, round(sec, 3), power, rel)
    if key not in memo:
        u = U(sec + rel); f = hz(m); e = np.minimum(u / .07, 1) ** 1.2 * (.78 + .22 * np.exp(-u / .25)) * np.clip((sec + rel - u) / rel, 0, 1) ** 1.4; x = np.zeros(len(u)); r = np.random.default_rng(m)
        for d in (-.05, .0, .06): 
            ph = 2 * np.pi * f * 2 ** (d / 12) * (u + .0009 * np.sin(2 * np.pi * 5.1 * u + d * 40) * np.clip(u - .3, 0, 1)) + r.random() * 6
            for h in range(1, 26):
                if f * h > 9000: break
                x += np.sin(h * ph) / h ** .8 * np.exp(-h * f / (500 + 2300 * power * e)) * (e if h > 2 else np.sqrt(e))
        memo[key] = np.tanh(x * .5) * .8
    return memo[key]
def choir(m, sec, atk=.7, rel=1.2, bright=1.):
    key = ('c', m, round(sec, 3), atk, bright)
    if key not in memo:
        u = U(sec + rel); f = hz(m); e = sm(0, atk, u) * np.clip((sec + rel - u) / rel, 0, 1) ** 1.6
        memo[key] = np.vstack([filt(saw(f, u, 50 + m + c * 11, (-.16, -.09, -.04, .02, .07, .13, .18)) + .05 * noise(len(u), m + c), lambda q: (1.0 * band(q, 640, .38) + .62 * bright * band(q, 1080, .30) + .22 * bright * band(q, 2700, .30) + .6 * band(q, f, .4))) * e for c in (0, 1)]) * 1.1
    return memo[key]
def harp(m, sec=1.6): u = U(sec); f = hz(m); return sum(np.sin(2 * np.pi * f * h * (1 + .0002 * h * h) * u) * np.exp(-u * (2.4 + 1.6 * h) * (f / 440) ** .4) / h ** 1.25 for h in range(1, 9)) * np.minimum(u / .002, 1) * .5
def glass(m, sec=3.5): u = U(sec); f = hz(m); return (np.sin(2 * np.pi * f * u + .3 * np.sin(2 * np.pi * 4.2 * u)) + .35 * np.sin(2 * np.pi * f * 2.76 * u) * np.exp(-u * 3) + .2 * np.sin(2 * np.pi * f * 5.4 * u) * np.exp(-u * 6)) * np.exp(-u * 1.3) * np.minimum(u / .01, 1) * .5
def drum(f0=62, sec=1.1, hard=1., seed=1): u = U(sec); p = 2 * np.pi * (f0 * u + f0 * .055 * (1 - np.exp(-u / .035)) * 1.4); return np.tanh(1.7 * np.sin(p) * np.exp(-u / (sec * .23))) * .9 + filt(noise(len(u), seed), lambda f: band(f, 900, 1.1) + .4 * band(f, 180, .8)) * np.exp(-u / .028) * .9 * hard + np.sin(p * 1.59) * np.exp(-u / .09) * .25
def tick(seed, f=3200): u = U(.09); return filt(noise(len(u), seed), lambda q: band(q, f, .7)) * np.exp(-u / .018)
def sub(f0=44, sec=3., drop=1.5): u = U(sec); return np.tanh(1.6 * np.sin(2 * np.pi * (f0 * .72 * u + f0 * .28 * drop * .5 * (1 - np.exp(-u / .5)))) * np.exp(-u / (sec * .30))) * np.minimum(u / .003, 1)
def whoosh(sec, c0, c1, seed, w=.9, peak=.45): n = int(sec * FS); u = np.arange(n) / n; e = np.where(u < peak, (u / peak) ** 2.4, ((1 - u) / (1 - peak)) ** 2.); return e * shaped(seed, lambda f, k: band(f, c0 * (c1 / c0) ** np.clip(k * FS / n, 0, 1), w), n)
def organ(m, sec, full=1., atk=.05, rel=.5):              # pipe organ: ranks of pipes at octaves and fifths, each a little out of tune, with a breath of wind
    key = ('o', m, round(sec, 3), full, atk, rel)
    if key not in memo:
        u = U(sec + rel); f = hz(m); e = np.minimum(u / atk, 1) ** .8 * np.clip((sec + rel - u) / rel, 0, 1) ** 1.6; out = []
        for c in (0, 1):
            r = np.random.default_rng(m * 7 + c); x = np.zeros(len(u))
            for h, a in STOPS:
                if f * h > 9000: break
                a = a * (full if h > 2 else 1); d = 1 + .0011 * (r.random() - .5); p = 2 * np.pi * f * h * d * u + r.random() * 6; x += a * (np.sin(p) + .18 * full * np.sin(2 * p) + .10 * full * np.sin(3 * p)) * (1 + .03 * np.sin(2 * np.pi * (.7 + r.random()) * u))
            out.append(x * e + .02 * filt(r.standard_normal(len(u)), lambda q: band(q, f * 2, .5)) * e)
        memo[key] = np.vstack(out) * .20
    return memo[key]
def pulse(m, sec, bright): u = U(sec + .12); f = hz(m); return np.vstack([filt(saw(f, u, m + c * 5, (-.09, 0, .10)), low(bright, 2)) for c in (0, 1)]) * np.minimum(u / .003, 1) * np.exp(-u / (sec * .8)) * .8
def bow(m, sec, bright): return spic(m, bright)
def heart(g=1.): u = U(.9); a = np.sin(2 * np.pi * (46 * u + 1.0 * (1 - np.exp(-u / .03)))) * np.exp(-u / .085); v = np.maximum(u - .27, 0); return g * np.tanh(1.7 * (a + .72 * np.where(u > .27, np.sin(2 * np.pi * (41 * v + .8 * (1 - np.exp(-v / .03)))) * np.exp(-v / .10), 0)))
def breath(sec, out, seed): n = int(sec * FS); u = np.arange(n) / n; return np.sin(np.pi * u) ** 1.3 * shaped(seed, lambda f, k: band(f, (620 if out else 1050) * (1 + (.25 - .5 * out) * k * FS / n), .55) + .35 * band(f, 2300 if out else 3100, .5), n)     # inside the helmet
def rumble(sec, seed, c=70): n = int(sec * FS); return np.vstack([filt(noise(n, seed + q), lambda f: band(f, c, .9) + .25 * band(f, c * 3, .8)) for q in (0, 1)]) * 1.6
def boom(sec=6., seed=1): u = U(sec); return np.vstack([np.tanh(2.6 * np.sin(2 * np.pi * (27 * u + 9 * (1 - np.exp(-u / .22)))) * np.exp(-u / 1.5)) * 1.1 + filt(noise(len(u), seed + c), lambda f: band(f, 160, 1.6)) * np.exp(-u / .7) * 2.2 + filt(noise(len(u), seed + 9 + c), lambda f: high(1800, 1)(f)) * np.exp(-u / .35) * .35 for c in (0, 1)]) * np.minimum(u / .002, 1)
def endless(sec, up=1, rate=.16, f0=55.):                      # tones that seem to rise for ever: each octave fades in at the bottom and out at the top
    u = U(sec); x = np.zeros((2, len(u)))
    for k in range(8):
        p = (k / 8 + up * rate * u / 8 * (1 + .9 * u / sec)) % 1; f = f0 * 2 ** (p * 7); a = np.sin(np.pi * p) ** 2; ph = 2 * np.pi * np.cumsum(f) / FS; x[0] += a * np.sin(ph) + .3 * a * np.sin(2 * ph); x[1] += a * np.sin(ph * 1.003) + .3 * a * np.sin(2.006 * ph)
    return x * .22
def groan(sec, f0, seed): n = int(sec * FS); u = np.arange(n) / FS; f = f0 * (1 + .5 * slowly(5, seed, -1, 1, u) + .25 * slowly(17, seed + 1, -1, 1, u)); p = 2 * np.pi * np.cumsum(f) / FS; return filt(np.sign(np.sin(p)) * .6 + np.sin(p * 2.76) + .8 * np.sin(p * 5.4), lambda q: band(q, f0 * 5, 1.3)) * np.sin(np.pi * u / sec) ** .7       # metal giving way
def swell(sec, seed): n = int(sec * FS); u = np.arange(n) / n; return np.vstack([shaped(seed + c, lambda f, k: band(f, 300 * 14 ** np.clip(k * FS / n, 0, 1), 1.3), n) for c in (0, 1)]) * u ** 3.2
def crash(seed, sec=3.5): u = U(sec); return np.vstack([filt(noise(len(u), seed + c), lambda f: high(2600, 1)(f) * low(12000, 1)(f)) for c in (0, 1)]) * np.exp(-u / .8) * np.minimum(u / .002, 1) * .5

def chord(bus, inst, ms, when, sec, g=1., **k):
    for i, m in enumerate(ms): put(bus, inst(m, sec, **k), when, (i / max(1, len(ms) - 1) - .5) * .5, g / np.sqrt(len(ms)))
def tune(bus, inst, notes, when, g=1., pan=0., **k):       # notes: (beats, midi number or None)
    for b, m in notes:
        if m: put(bus, inst(m, b * B * .98, **k), when, pan, g)
        when += b * B
Dm, Bb, F_, C_, Gm, A_ = (50, 57, 62, 65), (46, 58, 62, 65), (53, 57, 60, 65), (48, 55, 64, 67), (55, 58, 62, 67), (45, 57, 61, 64)
def arp(bus, inst, ch, when, sec, step, g, up=12, a0=1., a1=1., **k):    # running figure over a chord
    ns = [ch[1], ch[2], ch[3], ch[2] + 12, ch[3], ch[2]]; n = int(round(sec / step))
    for i in range(n): put(bus, inst(ns[i % 6] + up, step * .95, **k), when + i * step, .5 * np.sin(i * .9), g * (a0 + (a1 - a0) * i / n) * (1.25 if i % 4 == 0 else .85))
def hits(when, pat, g=1., f0=58):                       # low drums, sixteenths
    for i, c in enumerate(pat):
        if c != '.': put('drum', drum(f0 + (i % 3) * 5, 1.2, .7, i), when + i * .125, .35 * np.sin(i * 2.1), g * {'x': .6, 'X': 1., 'o': .35}[c])
# ---------------- machines, weather and animals ----------------
def curve(pts, sec, t0=0.): return np.interp(U(sec) + t0, [p[0] for p in pts], [p[1] for p in pts])
def kick(): u = U(.42); return np.tanh(2.2 * np.sin(2 * np.pi * (47 * u + 5.2 * (1 - np.exp(-u / .022)))) * np.exp(-u / .13)) + filt(noise(len(u), 3), lambda f: band(f, 3500, .8)) * np.exp(-u / .004) * .5
def snare(seed=5, sec=.5): u = U(sec); return np.vstack([filt(noise(len(u), seed + c), lambda f: band(f, 1900, 1.3) + .5 * high(5000, 1)(f)) * (np.exp(-u / .075) + .25 * np.exp(-u / .2)) * 1.3 + np.sin(2 * np.pi * (185 * u + 2 * (1 - np.exp(-u / .02)))) * np.exp(-u / .07) * .8 for c in (0, 1)])
def hat(seed, op=0): u = U(.30 if op else .07); return filt(noise(len(u), seed), lambda f: high(7500, 3)(f)) * np.exp(-u / (.09 if op else .016)) * .8
def bassnote(m, sec, bright):                      # sub, two saws and a filter that closes
    u = U(sec + .03); f = hz(m); x = saw(f, u, m, (-.10, .09)) + .5 * saw(f * 2, u, m + 1, (-.06, .07)); a = filt(x, low(bright, 2)); b = filt(x, low(bright * .30, 2)); k = np.exp(-u / .07); return np.tanh((a * k + b * (1 - k)) * 1.5 + np.sin(2 * np.pi * f * u) * .8) * fade(len(u), .004, .03) * .7
def stack(m, sec, bright=4200, rel=.25):           # wide lead of many saws
    key = ('k', m, round(sec, 3), bright)
    if key not in memo: u = U(sec + rel); f = hz(m); memo[key] = np.vstack([filt(saw(f, u, m + c * 9, (-.19, -.12, -.05, 0, .06, .13, .20)), lambda q: low(bright, 2)(q) * high(f * .8, 2)(q)) * np.minimum(u / .012, 1) * np.clip((sec + rel - u) / rel, 0, 1) ** 1.5 for c in (0, 1)]) * .8
    return memo[key]
def jet(pts, sec, seed):                             # a thruster: roar and a whine, both follow the power
    k = curve(pts, sec); n = len(k); x = shaped(seed, lambda f, s: (lambda p: band(f, 180 + 420 * p, 1.3) + .35 * p * band(f, 2600, 1.))(np.interp(s, U(sec), k)), n); p = 2 * np.pi * np.cumsum(310 + 620 * k) / FS; w = np.sin(p) * .5 + np.sin(p * 1.503) * .3 + np.sin(p * 2.01) * .2
    return np.vstack([x, np.roll(x, 311)]) * k ** 1.3 + w * k * .055
def passby(sec, seed, f=420, peak=.5, drop=.62):     # something fast goes by: louder, then lower
    n = int(sec * FS); u = np.arange(n) / n; e = 1 / (1 + ((u - peak) * sec * 5.5) ** 2); g = drop + (1 - drop) / (1 + np.exp((u - peak) * sec * 14)); p = 2 * np.pi * np.cumsum(f * g) / FS; x = shaped(seed, lambda q, s: band(q, 900 * np.interp(s * FS / n, u, g), 1.2) + .4 * band(q, 220, .9), n) * 1.2 + (np.sin(p) + .5 * np.sin(2.01 * p) + .3 * np.sin(3.02 * p)) * .35
    a = 1 / (1 + np.exp(-(u - peak) * sec * 6)); return np.vstack([x * e * np.sqrt(1 - .8 * a), x * e * np.sqrt(.2 + .8 * a)])
def patter(sec, rate, seed, f=2400): r = np.random.default_rng(seed); x = np.zeros((2, int(sec * FS) + 2000)); u = U(.02); d = [np.sin(2 * np.pi * f * 2 ** r.uniform(-.8, .8) * u) * np.exp(-u / r.uniform(.001, .005)) for _ in range(30)]; [np.add.at(x[r.integers(2)], np.arange(len(u)) + int(r.random() * sec * FS), d[r.integers(30)] * r.random() ** 2) for _ in range(int(rate * sec))]; return x[:, :int(sec * FS)]
def meow(sec=.62, f0=520, seed=1): u = U(sec); k = u / sec; f = f0 * (1 + .42 * np.sin(np.pi * np.clip(k * 1.15, 0, 1)) - .18 * k) * (1 + .012 * np.sin(2 * np.pi * 7 * u)); p = np.cumsum(f) / FS; x = (p % 1) * 2 - 1 + .06 * noise(len(u), seed); a, b, c = [filt(x, lambda q, F=F: band(q, F[0], .30) + .7 * band(q, F[1], .28) + .2 * band(q, 3600, .4)) for F in ((480, 2100), (980, 1600), (620, 1050))]; w = np.clip(1 - np.abs(k * 2 - np.array([[0], [.9], [2]])) / 1.0, 0, 1); w /= w.sum(0) + 1e-6; return (a * w[0] + b * w[1] + c * w[2]) * np.sin(np.pi * k ** .6) ** .8 * 1.6
def purr(sec, seed): u = U(sec); am = .5 + .5 * np.sin(2 * np.pi * 25 * u + .6 * np.sin(2 * np.pi * 3 * u)); br = .55 + .45 * np.sin(2 * np.pi * .7 * u); return filt(noise(len(u), seed), lambda f: band(f, 170, .9) + .35 * band(f, 520, .7)) * am ** 2 * br * 1.6
def hum(sec, f, seed, wob=6): u = U(sec); return np.vstack([filt(np.sign(np.sin(2 * np.pi * f * u + c)) * .5 + np.sin(2 * np.pi * f * 2 * u) + .4 * np.sin(2 * np.pi * f * 7 * u + 2 * np.sin(2 * np.pi * wob * u)), low(1800, 1)) for c in (0, 1.1)]) * .4
G4, D4, A4, B4 = (43, 59, 62, 67), (50, 57, 62, 66), (45, 57, 61, 64), (47, 59, 62, 66)
R16 = [1, 0, .7, .5, 1, 0, .6, .8, 1, .3, .7, .5, .9, 0, .8, .6]
def groove(t0, sec, chords, g=1., bright=1500, lead=0., drums=2, hats=1., half=False):
    """one run of the main theme: kick, snare, hats, a sixteenth bass and a running figure"""
    for i in range(int(round(sec / .125))):
        w = t0 + i * .125; c = chords[int(i // 16) % len(chords)]; b = c[0] - 12 if c[0] > 44 else c[0]; k = i % 16
        if R16[k]: put('bass', bassnote(b + (12 if k in (6, 13) else 0), .115, bright * (.7 + .5 * R16[k])), w, 0, .9 * g * R16[k])
        if drums and (k % 8 == 0 or (not half and k % 4 == 0)) : put('kick', kick(), w, 0, .95 * g); KICKS.append(w)
        if drums > 1 and k == (8 if half else 4) or drums > 1 and not half and k == 12: put('drum', snare(), w, 0, .62 * g)
        if hats: put('hat', hat(i % 7, k % 4 == 2), w, .35 * np.sin(i * 1.7), hats * g * (.55 if k % 4 == 2 else .34 if k % 2 == 0 else .2))
        ns = [c[1], c[3], c[2], c[3] + 12, c[2] + 12, c[3], c[1] + 12, c[2]]; put('lead', pulse(ns[i % 8] + 12, .11, bright * 1.5 + 900 * np.sin(i * .2)), w, .6 * np.sin(i * .77), (.30 + lead) * g * (1.2 if k % 4 == 0 else .8))
    for b in range(int(np.ceil(sec / BAR))): c = chords[b % len(chords)]; d = min(BAR, sec - b * BAR); chord('str', section, c[1:] + (c[1] + 12,), t0 + b * BAR, d, .55 * g, bright=1400 + bright * .6, atk=.05, rel=.25)
def sing(notes, t, g=1., bright=4200): tune('stack', stack, notes, t, g, bright=bright)

# ---------------- weather and engines, all the way through ----------------
rain = curve([(0, 0), (1, .55), (4.8, .62), (5, .16), (10.9, .20), (11.3, .55), (12.5, .62), (22, .60), (22.05, .40), (25.4, .42), (25.5, .58), (42.4, .66), (42.6, .34), (45.6, .25), (46.6, 0), (T, 0)], T)
put('air', np.vstack([shaped(11 + c, lambda f, k: .55 * band(f, 5200, 1.1) + .5 * band(f, 1300, 1.) + .18 * band(f, 300, 1.), N) for c in (0, 1)]) * rain, 0, 0, .50); put('air', rumble(47, 13, 85) * curve([(0, 0), (2, .8), (5, .7), (5.1, .3), (11, .3), (11.5, .7), (46, .7), (47, 0)], 47), 0, 0, .28)
wind = curve([(0, 0), (46.8, 0), (47.6, .75), (50, .42), (53, .50), (57.4, .5), (57.6, .16), (62.4, .16), (62.6, .5), (65.4, .8), (65.6, .1), (67.4, .1), (67.7, .55), (71, .34), (75, .2), (T, 0)], T)
put('air', np.vstack([shaped(17 + c, lambda f, k: band(f, 420 + 160 * np.sin(k * .9 + c), .8) + .3 * band(f, 1500 + 500 * np.sin(k * .6), .7), N) for c in (0, 1)]) * wind, 0, 0, .55)
put('jet', jet([(0, 0), (.9, 0), (1.95, .28), (2.05, 1), (3, .8), (3.5, .35)], 3.5, 21), S['lift'], 0, .80)
put('jet', jet([(0, .5), (1, .75), (3, .9), (3.1, .62), (6, .7), (6.1, .5), (9.4, .55), (9.5, .0)], 9.6, 22), S['dive'], 0, .55); put('jet', jet([(0, .4), (3, .5), (7, .6), (7.1, .6), (10.5, .75), (13.4, .8), (13.5, .75), (17, .85), (20.4, .95), (21.4, .2), (21.5, 0)], 21.5, 23), S['holo'], 0, .48)
put('jet', jet([(0, .2), (.8, .6), (2.5, .45), (6, .35), (10.4, .4), (10.5, 0)], 10.5, 24), S['burst'], 0, .36); put('jet', jet([(0, .4), (2.9, .9), (3, .5), (4.9, 1), (5, .7), (7, .5), (9, .22), (12, .08), (13.4, 0)], 13.4, 25), S['gate'], 0, .42)

# ---------------- 1. rain, thunder, a train ----------------
t = S['open']; chord('str', section, (38, 50, 57, 62), t + .4, 4.4, .75, bright=700, atk=1.8, rel=.8); chord('choir', choir, (62, 65, 69), t + 2, 2.9, .4, atk=1.4, rel=.8, bright=.6); tune('bell', glass, [(2, 81), (1, 86), (1, 84), (3, 82)], t + 1.1, .38)
tr = curve([(0, .1), (2.5, 1), (5, .35)], 5); put('train', rumble(5, 31, 130) * tr, t, 0, .5)
for k in range(17): put('train', filt(noise(3600, 40 + k), lambda f: band(f, 420, .8) + .4 * band(f, 1700, .6)) * np.exp(-np.arange(3600) / 500), t + .3 + k * .29 + (k % 2) * -.10, -.6 + k * .07, .55 * float(np.interp(k * .29, [0, 2.5, 5], [.2, 1, .4])))
u = U(.5); put('fx', filt(noise(len(u), 50), high(2500, 1)) * np.exp(-u / .03), t + 3.06, .3, .25); put('fx', boom(5, 51) * np.minimum(U(5) / .15, 1), t + 3.42, .2, .85); put('fx', rumble(5.5, 52, 60) * np.exp(-U(5.5) / 1.8) * sm(0, .3, U(5.5)) * (1 + .7 * np.sin(U(5.5) * 9) ** 3), t + 3.5, -.2, 1.5)
# ---------------- 2. the car wakes up ----------------
t = S['tail']; u = U(1.6); f = 90 * 2 ** (2.6 * sm(0, .85, u)); p = 2 * np.pi * np.cumsum(f) / FS; put('fx', (np.sin(p) + .5 * np.sin(2 * p) + .3 * np.sin(5.02 * p)) * np.minimum(u / .15, 1) * np.exp(-np.maximum(u - .8, 0) / .30), t + .30, 0, .30); put('fx', boom(2.5, 60), t + 1.15, 0, .40); put('bell', glass(74, 2.5), t + 1.15, 0, .5); put('bell', glass(81, 2.5), t + 1.17, .3, .35); [put('tick', tick(k, 2400 + 200 * k), t + .4 + k * .085, -.5 + k * .12, .30) for k in range(9)]
chord('str', section, (38, 50, 57), t, 4, .7, bright=900, atk=.6, rel=.2)
t = S['fan']; u = U(4.2); f = 14 + 60 * np.minimum(u / 1.7, 1) ** 2.2; p = 2 * np.pi * np.cumsum(f * 7) / FS; e = np.minimum(u / .5, 1) * (1 - .75 * sm(1.9, 2.3, u)) * (1 - sm(3.6, 4.2, u)); put('fx', (np.sin(p) + .7 * np.sin(2 * p) + .4 * np.sin(3.01 * p) + .25 * np.sin(6 * p)) * e, t, -.1, .16); put('fx', shaped(61, lambda q, k: band(q, 200 * 12 ** np.clip(k / 1.8, 0, 1), .8), len(u)) * e, t, .1, .9)
put('fx', drum(80, .5, 1.5, 62), t + 1.12, -.3, .55); put('fx', tick(63, 1500), t + 1.12, -.3, 1.); put('fx', boom(2, 64), t + 1.3, 0, .35); [put('kick', kick(), t + k * .5, 0, .30 + .12 * k) for k in range(4)]; put('riser', swell(2., 65), t + 0., 0, .45)
t = S['lift']; put('fx', drum(48, 1., .6, 66), t + .28, 0, .5); chord('str', section, (38, 50, 57, 62), t, 1.95, .8, bright=1500, atk=.1, rel=.05)
for i in range(15): put('lead', pulse((62, 69, 65, 74, 69, 77, 74, 81)[i % 8], .11, 700 + 260 * i), t + i * .125, .6 * np.sin(i * .77), .30 + .03 * i)
for i in range(8): put('drum', drum(60, .6, .8, i), t + 1. + i * .125, .3 * np.sin(i), .22 + .08 * i)
put('riser', swell(1.9, 67), t + .04, 0, 1.0); t += 2; put('fx', boom(5, 68), t, 0, 1.); put('cym', crash(69), t, 0, .8); put('fx', passby(1.8, 70, 330, .42), t - .02, 0, 1.6)
# ---------------- 3. the lower city ----------------
groove(t, 11., (Dm, Bb, F_, C_, Dm, Bb), .86, 1500, .10); sing([(3, 69), (1, 74), (3, 72), (1, 70), (3, 69), (1, 65), (4, 67)], t + 2, .34, 3000); sing([(3, 74), (1, 77), (1.8, 76)], t + 8, .40, 3800)
put('fx', whoosh(2.8, 1500, 240, 71, 1.1, .5), S['dive'], 0, 1.5); put('fx', boom(3, 72), S['side'], 0, .45); put('cym', crash(73), S['side'], 0, .5); put('cym', crash(74), S['pov'], 0, .6)
for k, x in enumerate((.35, .75, 1.05, 1.5, 1.85, 2.3, 2.65, 3.0)): put('fx', passby(.7, 80 + k, 300 + 60 * (k % 3), .5), S['pov'] + x - .35, .7 * (-1) ** k, .55)
[put('fx', passby(1.1, 90 + k, 260, .5), S['side'] + x - .5, 0, .5) for k, x in enumerate((.7, 1.6, 2.5))]
# ---------------- 4. a quiet bowl ----------------
t = S['noodle']; put('foley', patter(3.5, 260, 100) * fade(int(3.5 * FS), .05, .05), t, 0, .30); put('foley', shaped(101, lambda f, k: band(f, 4200, .8), int(3.5 * FS)) * slowly(22, 102, .2, 1, U(3.5)) * fade(int(3.5 * FS), .1, .1), t, -.5, .14); r = np.random.default_rng(8)
for v in range(3): u = U(3.5); a = slowly(4.5, 110 + v, 0, 1, u) ** 2 * slowly(.8, 120 + v, .1, 1, u); put('foley', filt(saw((118, 196, 152)[v], u * (1 + .0), v, (0,)) + .2 * noise(len(u), v), lambda f: band(f, (480, 640, 560)[v], .4) + .5 * band(f, 1500, .4)) * a * fade(len(u), .1, .1), t, (-.6, .5, .1)[v], .10)      # people talking, no words
for c, x in ((F_, 0), (C_, 2)): [put('bell', harp(m, 2.2), t + x + i * .02, -.2 + .1 * i, .55) for i, m in enumerate(c)]
tune('bell', harp, [(1, 81), (.5, 79), (.5, 77), (1, 74), (1, 77), (2, 76)], t + .5, .42, .2); put('bass', bassnote(41, 1.8, 300), t, 0, .5); put('bass', bassnote(36, 1.4, 300), t + 2, 0, .5); put('foley', harp(100, .7), t + .62, .3, .14)
w = t + 1.8; put('fx', passby(2.0, 104, 300, .5), w - 1., 0, 1.7); put('foley', patter(.9, 160, 105, 3600) * np.exp(-U(.9) / .25), w, 0, .9); [put('foley', harp(m, .8), w + .05 + k * .06, .4 * (-1) ** k, .20) for k, m in enumerate((98, 103, 101, 98))]; put('riser', swell(1.4, 106), t + 2.1, 0, .5)
# ---------------- 5. the giant cat ----------------
t = S['holo']; put('fx', boom(4, 130), t, 0, .6); put('cym', crash(131), t); groove(t, 7., (Dm, F_, C_, Bb), .74, 1200, .16); put('fx', hum(7, 110, 132) * fade(7 * FS, .8, .4), t, .1, .16)
tune('bell', glass, [(1, 86), (.5, 89), (.5, 91), (1, 93), (1, 89), (1, 88), (.5, 84), (.5, 86), (2, 88)], t + .5, .40); sing([(1.5, 74), (.5, 77), (1, 79), (1, 81), (1, 77), (1, 76), (2, 79)], t + 2, .30, 3400)
put('fx', meow(.70, 470, 133), t + 1.45, .1, .85); put('fx', meow(.38, 640, 134), t + 5.05, .15, .6); put('fx', meow(.5, 560, 135), t + 5.55, .15, .65); w = t + 3.95; put('fx', whoosh(1.1, 260, 1300, 136, 1.1, .6), w - .66, .2, 1.8); put('fx', boom(3, 137), w, 0, .65); [put('bell', glass(int(m), 1.8), w + .02 + k * .035, .8 * np.sin(k * 2.1), .20) for k, m in enumerate((98, 101, 105, 93, 96, 110, 103, 108, 100, 105, 98, 112))]
x = shaped(138, lambda f, k: band(f, 3000, 1.2), int(.7 * FS)) * (np.sin(U(.7) * 2 * np.pi * 31) > 0) * np.exp(-U(.7) / .2); put('fx', x, w, .1, .7); put('fx', whoosh(1.0, 500, 1700, 139, .9, .5), w - .4, -.3, 1.1)
# ---------------- 6. the race, the ship, the water ----------------
t = S['race']; put('fx', boom(4, 150), t, 0, .8); put('cym', crash(151), t); groove(t, 10., (Dm, Bb, F_, C_, A_), 1., 2300, .22, hats=1.3); sing([(3, 74), (1, 77), (2, 76), (2, 74), (3, 77), (1, 79), (4, 81)], t, .44, 4600); sing([(2, 82), (2, 81), (2, 79), (2, 76), (4, 81)], t + 5, .44, 5200); tune('brass', brass, [(4, 62), (4, 65), (4, 69), (4, 67), (4, 69)], t, .55)
put('train', rumble(3.2, 152, 150) * fade(int(3.2 * FS), .3, 1.2), t, .5, .6); [put('train', filt(noise(3000, 160 + k), lambda f: band(f, 600, .8) + .4 * band(f, 2100, .6)) * np.exp(-np.arange(3000) / 380), t + k * .125 * (1 if k % 3 else .96), .5, .30) for k in range(22)]
w = S['ship']; put('fx', hum(3.4, 41, 170, 2) * np.interp(U(3.4), [0, 1.9, 3.4], [.3, 1, .2]), w - .3, 0, .60); put('fx', passby(2.2, 171, 280, .5), w + 1.95 - 1.1, 0, 2.0); u = 6.3; sp = curve([(0, 0), (.6, .3), (1.9, .8), (2.1, 1), (2.8, .5), (3, .7), (6, .75), (6.3, 0)], u); put('fx', np.vstack([shaped(172 + c, lambda f, k: band(f, 3400, 1.2) + .5 * band(f, 700, .9), int(u * FS)) * (.7 + .3 * slowly(14, 174 + c, 0, 1, U(u))) for c in (0, 1)]) * sp, w, 0, .62); put('cym', crash(175), S['skim'], 0, .7)
# ---------------- 7. the shaft: everything climbs ----------------
t = S['shaft']; d = 4.5; put('fx', boom(4, 180), t, 0, .8); put('riser', endless(d, 1, .5, 55) * sm(0, d, U(d)), t, 0, 1.6); put('riser', swell(d, 181), t, 0, 1.4); chord('stack', stack, (50, 57, 62, 69), t, d - .1, .55, bright=2600, rel=.1); chord('choir', choir, (62, 69, 74, 77), t, 2.2, .8, atk=.3, rel=.3); chord('choir', choir, (64, 69, 73, 76), t + 2.2, 2.25, 1., atk=.4, rel=.1)
x, k = 0., 0
while x < d - .12: put('kick', kick(), t + x, 0, .5 + .4 * x / d); put('lead', pulse((62, 65, 69, 74, 77, 81)[k % 6] + 12 * (x > 2.4), .1, 1400 + 900 * x), t + x, .7 * np.sin(k), .45); put('fx', passby(.5, 190 + k % 6, 380 + 90 * x, .5), t + x - .2, .6 * (-1) ** k, .20); KICKS.append(t + x); k += 1; x += .25 if x < 2.5 else .125 if x < 3.9 else .0625
# ---------------- 8. above the clouds ----------------
t = S['burst']; put('fx', boom(6, 200), t + .02, 0, .8); put('cym', crash(201, 6), t + .02, 0, 1.); put('fx', whoosh(3.4, 700, 160, 202, 1.4, .30), t + .3, 0, 1.4); put('bell', glass(93, 5), t + .9, .4, .35); put('bell', glass(98, 5), t + 1.5, -.4, .3)
for c, x, dd, g in ((D4, 0, 2, .75), (A4, 2, 2, .95), (B4, 4, 2, 1.)): chord('choir', choir, [m + 12 for m in c[1:]] + [c[1]], t + x, dd, g * 1.05, atk=.35 if x else .8, rel=.9); chord('str', section, (c[0] - 12 if c[0] > 47 else c[0],) + c[1:] + (c[2] + 12,), t + x, dd, g, bright=2600, atk=.18, rel=.7); [put('bell', harp(c[1 + i % 3] + 12 * (1 + (i // 3) % 2), 1.6), t + x + i * .125, .7 * np.sin(i * .9), .26 * g) for i in range(int(dd * 8))]
tune('brass', brass, [(3, 69), (1, 74), (3, 73), (1, 69), (3, 71), (1, 78)], t, .55); tune('str', section, [(3, 81), (1, 86), (3, 85), (1, 81), (3, 83), (1, 90)], t, .85, bright=3600, atk=.12, rel=.5)
t = S['garden']; put('cym', crash(210), t, 0, .5); groove(t, 4.5, (G4, D4, A4), .66, 1500, .14, half=True, hats=.8); tune('str', section, [(2, 86), (1, 85), (1, 83), (3, 81), (2, 78)], t, .8, bright=3400, atk=.1, rel=.6); chord('choir', choir, (67, 71, 74), t, 2, .7, atk=.2, rel=.6); chord('choir', choir, (66, 69, 74), t + 2, 2.4, .7, atk=.2, rel=.8)
fall = shaped(211, lambda f, k: band(f, 2600, 1.2) + .4 * band(f, 700, 1.), int(4.5 * FS)); put('fx', fall * curve([(0, .2), (1.1, 1), (1.8, .3), (2.5, .9), (3.4, .2), (4.5, .1)], 4.5), t, .2, .55); [put('fx', passby(1.2, 212 + k, 240, .5), t + x - .6, 0, .7) for k, x in enumerate((1.2, 2.6, 3.7))]
# ---------------- 9. somebody watches ----------------
t = S['cat']; put('foley', purr(5, 220) * fade(5 * FS, .5, .2), t, .05, .60); chord('str', section, (43, 55, 62, 66), t, 2.9, .45, bright=1000, atk=.6, rel=.8); chord('str', section, (45, 57, 61, 67), t + 3, 1.95, .5, bright=1200, atk=.3, rel=.2); tune('bell', harp, [(1, 78), (.5, 81), (.5, 86), (1.5, 85), (.5, 81), (2, 83), (1, 81), (1, 79), (2, 78)], t + .25, .50); [put('bell', glass(m, 3), t + x, p, .13) for m, x, p in ((98, .8, -.6), (102, 1.3, .5), (105, 3.4, -.3))]
put('fx', passby(1.9, 221, 330, .5, .55), t + 1.45 - .95, 0, 1.5); put('fx', tick(222, 900), S['eyes'] + .42, 0, .25); put('fx', meow(.34, 700, 223) * .8, S['eyes'] + 1.25, .05, .55); put('riser', swell(1.2, 224), S['gate'] - 1.2, 0, .6)
# ---------------- 10. the gate and the rings ----------------
t = S['gate']; put('cym', crash(230), t, 0, .8); put('fx', boom(4, 231), t, 0, .7); groove(t, 3., (B4, G4), .85, 2100, .25, hats=1.2); tune('brass', brass, [(2, 71), (2, 74), (2, 78)], t, .7); sing([(2, 83), (2, 86), (2, 90)], t, .36, 4600); chord('choir', choir, (66, 71, 74), t, 2, .8, atk=.1, rel=.3); chord('choir', choir, (67, 71, 74, 79), t + 2, 1, .9, atk=.1, rel=.2)
u = U(3.); p = 2 * np.pi * np.cumsum(55 * 2 ** (u / 3 * 1.6)) / FS; put('fx', np.tanh(2 * np.sin(p) + np.sin(p * 1.5)) * (u / 3) ** 1.6, t, 0, .28)
t = S['rings']; d = 2.; put('fx', boom(2.5, 240), t, 0, .8); put('riser', endless(d, 1, .8, 65) * sm(-.3, d, U(d)), t, 0, 1.6); put('riser', swell(d, 241), t, 0, 1.6); chord('stack', stack, (45, 57, 61, 64, 69, 76), t, d - .13, .7, bright=5200, rel=.08); chord('choir', choir, (69, 73, 76, 81), t, d - .13, 1., atk=.5, rel=.06)
for k in range(14): w = t + 1.86 * (1 - (1 - k / 14) ** 1.5); put('fx', passby(.42, 250 + k % 5, 420 + 40 * k, .5), w - .21, .8 * (-1) ** k, .55); put('drum', drum(60 + 4 * k, .5, .9, k), w, .4 * np.sin(k), .35 + .04 * k)
# ---------------- 11. the world above, and the title ----------------
t = S['world']; put('fx', boom(8, 260), t, 0, 1.35); put('cym', crash(261, 6), t, 0, 1.3); A2, D2, G2, B2 = (45, 57, 61, 64), (38, 57, 62, 66), (43, 59, 62, 67), (47, 59, 62, 66)
for c, x, dd in ((D2, 0, 2), (A2, 2, 1), (B2, 3, 1), (G2, 4, .62)): chord('choir', choir, [m + 12 for m in c[1:]] + [c[1]], t + x, dd, 1.2, atk=.07, rel=.6); chord('str', section, (c[0],) + c[1:] + (c[2] + 12,), t + x, dd, 1.05, bright=3600, atk=.05, rel=.4); chord('brass', brass, (c[0] + 12,) + c[1:], t + x, dd * .97, .7); chord('stack', stack, c[1:] + (c[3] + 12,), t + x, dd, .42, bright=3600)
groove(t, 4.5, (D4, (45, 57, 61, 64), G4), .72, 2200, .22, half=True, hats=1.1); tune('str', section, [(3, 86), (1, 85), (2, 88), (2, 90), (1, 91)], t, .85, bright=4200, atk=.06, rel=.4); tune('brass', brass, [(3, 74), (1, 73), (2, 76), (2, 78), (1, 79)], t, .8); put('fx', whoosh(1.4, 380, 1600, 262, .9, .5), t + 1.5, .2, 1.1)
w = t + 4.6; put('fx', boom(6, 263), w, 0, .8); chord('choir', choir, (62, 66, 69, 74, 81), w, 2.3, 1.1, atk=.1, rel=1.4); chord('str', section, (38, 50, 57, 62, 66, 74), w, 2.3, 1.05, bright=2400, atk=.08, rel=1.4); chord('brass', brass, (50, 57, 62, 66), w, 2.0, .55, rel=1.); tune('bell', glass, [(1, 93), (1, 90), (1, 86), (3, 98)], w + .1, .42); [put('bell', harp((74, 78, 81, 86, 90, 93)[i % 6], 1.6), w + i * .125, .7 * np.sin(i), .24 * (1 - i / 30)) for i in range(22)]
# ---------------- rooms and mix ----------------
def hall(sec, bright, seed): n = int(sec * FS); u = np.arange(n) / FS; return np.vstack([filt(noise(n, seed + c) * np.exp(-u * 6.9 / sec) * np.minimum(u / .018, 1), lambda f: low(bright, 1)(f) * high(140, 2)(f)) for c in (0, 1)]) / np.sqrt(FS * sec / 14)
def conv(x, h): n = quick(x.shape[1] + h.shape[1]); return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:, :x.shape[1]]
R1, R2 = hall(2.6, 5200, 300).astype('f4'), hall(4.6, 2600, 310).astype('f4')
G = {'air': (.80, .05, 0), 'jet': (.62, .08, 0), 'train': (.7, .15, 0), 'fx': (.60, .16, .10), 'foley': (.85, .12, 0), 'str': (1.2, .45, .18), 'brass': (.72, .3, .12), 'choir': (1.05, .4, .45), 'stack': (.85, .32, .16), 'bell': (.95, .3, .5), 'lead': (.80, .24, .08), 'bass': (.52, 0, 0), 'kick': (.56, 0, 0), 'drum': (.50, .15, .03), 'hat': (.36, .05, 0), 'cym': (.50, .2, .1), 'tick': (.7, .3, 0), 'riser': (.52, .15, .12)}      # dry, room, big hall
GROUP = {'air': 'world', 'jet': 'world', 'train': 'world', 'fx': 'world', 'foley': 'world', 'riser': 'world', 'tick': 'drums', 'kick': 'drums', 'drum': 'drums', 'cym': 'drums', 'hat': 'drums'}
pump = np.ones(N)
for w in KICKS: i = int(w * FS); u = U(.30); n = min(len(u), N - i); pump[i:i + n] = np.minimum(pump[i:i + n], 1 - .42 * (1 - sm(0, .28, u[:n])))      # the music leans back for each kick
mix = np.zeros((2, N)); ST = {}
for k, (d, r1, r2) in G.items():
    x = BUS.pop(k, None)
    if x is None: continue
    y = d * x + (r1 * conv(x, R1) if r1 else 0) + (r2 * conv(x, R2) if r2 else 0); y = y[:, :N]; n = GROUP.get(k, 'score'); y = y * (pump if n == 'score' else 1); ST[n] = ST.get(n, 0) + y; mix += y
print({k: round(float(20 * np.log10(np.sqrt((x ** 2).mean()))), 1) for k, x in ST.items()})
mix = np.vstack([filt(m, lambda q: high(34, 2)(q) * (1 - .42 / (1 + (q / 85) ** 2)) * (1 + .75 / (1 + (2200 / np.maximum(q, 1)) ** 2))) for m in mix])   # a little less bass, a little more air
def glue(x, thr, ratio, atk, rel):                        # gentle compressor on both channels together
    hop = 240; e = np.sqrt((x ** 2).mean(0)[:N // hop * hop].reshape(-1, hop).mean(1)) + 1e-9; g = np.zeros(len(e)); s = 0.
    for i, v in enumerate(20 * np.log10(e)): c = max(0, v - thr) * (1 - 1 / ratio); k = np.exp(-hop / FS / (atk if c > s else rel)); s = k * s + (1 - k) * c; g[i] = s
    return x * 10 ** (-np.interp(np.arange(N), np.arange(len(g)) * hop, g) / 20)
mix = mix / np.sqrt((mix ** 2).mean()) * .15; mix = glue(mix, -17, 2.0, .02, .25)
def limit(x, top=.80):                          # looks 5 ms ahead, so peaks are turned down and not cut off
    k = 240; p = np.abs(x).max(0); m = p.copy(); w = 1
    while w < k: m[:-w] = np.maximum(m[:-w], m[w:]); m[w:] = np.maximum(m[w:], m[:-w]); w *= 2
    g = np.minimum(1, top / np.maximum(m, 1e-9)); c = np.cumsum(np.pad(g, (k, k), 'edge')); return x * np.minimum((c[2 * k - 1:2 * k - 1 + N] - np.pad(c, (1, 0))[:N]) / (2 * k), top / np.maximum(p, 1e-9))
mix = limit(mix * float(os.environ.get('GAIN', 1.12))) * .89; mix[:, -int(.15 * FS):] *= np.linspace(1, 0, int(.15 * FS))
def save(name, x):
    y = (np.clip(x.T, -1, 1) * 8388607).astype('<i4'); raw = y.reshape(-1, 1).view('u1').reshape(-1, 4)[:, :3].tobytes(); w = wave.open(os.path.join(work, name), 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(FS); w.writeframes(raw); w.close()
save('sound.wav', mix); print('sound.wav', round(T, 2), 's, peak', round(float(np.abs(mix).max()), 3))
# loudness of each group ten times a second, for the page
db = lambda x: [round(float(v), 1) for v in np.maximum(-60, 10 * np.log10((x[:, :N // 4800 * 4800] ** 2).mean(0).reshape(-1, 4800).mean(1) + 1e-9))]
json.dump({'step': .1, 'all': db(mix), **{k: db(x) for k, x in ST.items()}}, open(os.path.join(work, 'levels.json'), 'w'))
