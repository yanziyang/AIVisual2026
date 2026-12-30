"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     writes WORKDIR/sound.wav (48 kHz, 24 bit)
   120 beats a minute: one beat = 12 frames, one bar = 2 seconds. D minor until the cell is home, D major afterwards.
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; FS = 48000; FPS = 24; T = 56.; N = int(T * FS); B = .5; BAR = 2.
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


# ---------------- the drone's voice, rotors, trains ----------------
RT = lambda t: np.interp(t, [0, 21.95, 22.35, 25.35, 25.62, 99], [1, 1, .035, .03, 1, 1])       # how fast time runs, as in the picture
def chirp(pts, sec, g=1.): u = U(sec); f = np.interp(u, [p[0] for p in pts], [p[1] for p in pts]); p = 2 * np.pi * np.cumsum(f) / FS; return g * (np.sin(p + .9 * np.sin(2 * p)) * .6 + .25 * np.sin(3.01 * p) + .15 * np.sin(p * .5)) * fade(len(u), .008, .05) * (1 + .25 * np.sin(2 * np.pi * 34 * u))
def rotors():
    u = np.arange(N) / FS; s = np.interp(u, [0, 5.9, 6.8, 8.2, 9, 22, 28, 29.5, 33, 41, 42.5, 44, 44.6, 46.6, 47.1, 56], [0, 0, 45, 80, 150, 165, 165, 90, 170, 175, 80, 60, 0, 0, 100, 70]) * RT(u); p = np.cumsum(s) / FS * 5; k = np.clip(s / 170, 0, 1); x = sum(np.sin(h * p + h) / h ** 1.1 for h in (1, 2, 3, 4, 6, 9)) * .35 + np.sin(p * 7.03) * .10 * k
    n = np.vstack([shaped(700 + c, lambda f, q: band(f, 300 + 1500 * np.interp(q, u[::4800], k[::4800]), 1.1), N) for c in (0, 1)]); return (np.vstack([x, np.roll(x, 190)]) * .5 + n * .55) * k ** .8
def clunk(seed): u = U(.7); return drum(70, .7, 1.4, seed)[:len(u)] * .7 + sum(np.sin(2 * np.pi * f * u) * np.exp(-u * d) for f, d in ((412, 14), (893, 20), (1460, 32), (2210, 45))) * .22
def sizzle(sec, seed): n = int(sec * FS); x = shaped(seed, lambda f, k: band(f, 5200, .9) + .3 * band(f, 2300, .5), n); r = np.random.default_rng(seed); return np.vstack([x * (.35 + 1.1 * slowly(38, seed + c, 0, 1, U(sec)) ** 2) for c in (0, 1)]) * fade(n, .01, .08)
def shell(seed, sec=2.2):      # a firework: thump, then crackle
    u = U(sec); r = np.random.default_rng(seed); x = np.tanh(2 * np.sin(2 * np.pi * (52 * u + 3 * (1 - np.exp(-u / .03)))) * np.exp(-u / .16)) * .9 + filt(noise(len(u), seed), lambda f: band(f, 420, 1.4)) * np.exp(-u / .12); c = np.zeros(len(u) + 900)
    for _ in range(90): i = int((.35 + r.random() ** 1.5 * 1.3) * FS); c[i:i + 700] += noise(700, int(r.integers(1e6))) * np.exp(-np.arange(700) / 90) * r.random() * .35
    return x + filt(c[:len(u)], high(2500, 1))
put('rotor', rotors(), 0, 0, .50)
# air and trains
sp = np.interp(np.arange(N) / FS, [0, 8.4, 9.8, 12, 17, 22, 22.4, 25.3, 25.7, 28, 29, 30.4, 32.4, 33.4, 36, 37, 41, 42.3, 46, 56], [.03, .03, .4, .8, .7, .8, .06, .06, .9, .7, .22, .22, .95, .75, .7, .7, .75, .14, .10, .12])
put('air', np.vstack([shaped(17 + c, lambda f, k: band(f, 420 + 160 * np.sin(k * .9 + c), .9) + .35 * band(f, 1500 + 500 * np.sin(k * .6), .8), N) for c in (0, 1)]) * sp, 0, 0, .62)
def roar(sec, seed, lo=170): n = int(sec * FS); return np.vstack([shaped(seed + c, lambda f, k: band(f, lo, 1.1) + .45 * band(f, 900, 1.) + .2 * band(f, 3000, .8), n) for c in (0, 1)])
e = curve([(0, 0), (.9, .10), (1.9, .9), (2.6, 1), (5.0, .85), (5.8, .15), (7, 0)], 7); put('train', roar(7, 31) * e, 1.2, .35, .85); u = U(1.5); put('train', sum(np.sin(2 * np.pi * f * u) + .4 * np.sin(4 * np.pi * f * u) for f in (311, 370, 466)) * fade(len(u), .06, .5) * .18, 1.5, .3, .55)
for k in range(15): put('train', filt(noise(3600, 40 + k), lambda f: band(f, 420, .8) + .4 * band(f, 1700, .6)) * np.exp(-np.arange(3600) / 500), 3.05 + k * .215 + (k % 2) * -.07, .35, .8)
u = np.arange(int(11.4 * FS)) / FS + 16.7; e = np.interp(u, [16.7, 17.3, 21.9, 22.3, 25.35, 25.65, 27.9, 28.3], [0, .85, 1, .10, .10, 1.1, 1, 0]); put('train', roar(11.4, 35, 210) * e, 16.7, 0, .72)
w = 17.2; k = 0
while w < 27.9: r = float(RT(w)); put('train', filt(noise(2600, 60 + k % 9), lambda f: band(f, 520, .8) + .4 * band(f, 2100, .6)) * np.exp(-np.arange(2600) / 330), w, .7 * (-1) ** k, .55 if r > .5 else 0); w += .0625 * (1 if k % 3 else 1.8) if r > .5 else .25; k += 1
u = U(3.6); p = 2 * np.pi * np.cumsum(58 * (.35 + .65 * np.exp(-u / .22))) / FS; put('fx', np.tanh(2.2 * np.sin(p) + 1.1 * np.sin(p * 1.5) + .8 * np.sin(p * 2.02)) * np.interp(u, [0, .05, .6, 3.2, 3.6], [0, 1, .45, .30, 0]), 21.95, 0, .62)      # the trains, slowed to a groan
for a, b, pan in ((18, 18.3, .6), (18.75, 19.05, -.6), (19.35, 19.75, .6), (20.4, 21.1, -.5), (21.3, 22.1, .6), (25.55, 26.4, -.5), (26.5, 27.5, .6)): put('fx', sizzle(b - a, int(a * 10)), a, pan, .75); put('fx', groan(b - a + .1, 320, int(a * 7)), a, pan, .30)
for x in np.arange(11.75, 16.9, .4286): put('fx', passby(.55, int(x * 10), 300, .5), x - .27, 0, .55)
# ---------------- 1. waking ----------------
put('fx', hum(9, 50, 80) * fade(9 * FS, 1.2, 1.5), .4, 0, .20); [put('fx', clunk(90 + k), x, (-.5, .5)[k % 2], g) for k, (x, g) in enumerate(((.55, .5), (1.12, .95), (1.50, .75), (1.92, .8), (2.35, .55), (2.9, .4), (3.4, .3)))]
chord('str', section, (38, 45, 50), .2, 7.6, .62, bright=620, atk=2.4, rel=.5); chord('choir', choir, (62, 65, 69), 3, 4.8, .22, atk=2, rel=.6, bright=.5)
for x, f in ((2.02, 520), (2.14, 780), (2.50, 660), (2.58, 990), (2.66, 1320)): put('voice', chirp([(0, f), (.07, f)], .08), x, 0, .5)
put('bell', glass(74, 3), 2.88, 0, .5); put('bell', glass(81, 3), 2.92, .2, .35); put('voice', chirp([(0, 700), (.10, 1250), (.24, 1080)], .26), 3.18, 0, .62); put('voice', chirp([(0, 900), (.12, 760)], .16), 4.30, 0, .32); put('voice', chirp([(0, 620), (.08, 880)], .12), 5.62, 0, .6); put('voice', chirp([(0, 880), (.16, 1480)], .2), 5.80, 0, .7)
for i in range(18): put('lead', pulse((50, 57, 53, 62, 57, 65)[i % 6], .11, 500 + 150 * i), 6 + i * .125 + .0, .6 * np.sin(i * .77), .20 + .018 * i)
[put('kick', kick(), 6 + k * .5, 0, .32 + .10 * k) for k in range(5)]; [put('drum', snare(), 8 + k * .125, 0, .25 + .10 * k) for k in range(4)]; put('riser', swell(2.4, 65), 6.1, 0, 1.0); put('fx', whoosh(1.2, 200, 1400, 66, 1., .7), 7.5, 0, .9)
# ---------------- 2. run ----------------
put('fx', boom(5, 100), 8.5, 0, 1.); put('cym', crash(101), 8.5, 0, .9); put('fx', passby(1.6, 102, 330, .4), 8.4, 0, 1.4)
groove(8.5, 3., (Dm, Bb), .84, 1500, .08); groove(11.5, 5., (F_, C_, Dm), .95, 2000, .14, hats=1.15); put('cym', crash(103), 11.5, 0, .85); put('fx', boom(3, 104), 11.5, 0, .6)
sing([(1.5, 74), (.5, 77), (2, 81), (1.5, 79), (.5, 77), (2, 76), (1, 77), (1, 74)], 11.5, .40, 4200); tune('brass', brass, [(4, 65), (4, 67), (2, 69)], 11.5, .62); tune('str', section, [(4, 81), (4, 79), (2, 86)], 11.5, .55, bright=3600, atk=.08, rel=.4)
# ---------------- 3. between the trains ----------------
put('fx', boom(4, 110), 16.5, 0, .9); put('cym', crash(111), 16.5, 0, .8); put('train', sum(np.sin(2 * np.pi * f * U(1.1) * .97) for f in (277, 349, 415)) * fade(int(1.1 * FS), .04, .6) * .25, 16.35, -.4, .7)
groove(16.5, 5.375, (Dm, Bb, A_), 1.02, 2600, .24, hats=1.35); tune('brass', brass, [(1, 62), (1, 62), (1, 65), (1, 62), (1, 58), (1, 62), (1, 65), (1, 67), (1.5, 69), (1.2, 73)], 16.5, .8); [put('drum', drum(56 + (k % 3) * 6, .6, .9, k), 20 + k * .125, .5 * np.sin(k), .3 + .03 * k) for k in range(15)]; put('riser', swell(1.9, 112), 20.05, 0, 1.2); put('riser', endless(2.4, 1, .6, 60) * sm(0, 2.4, U(2.4)), 19.5, 0, 1.0)
t = 21.98; put('fx', clunk(113), t + .1, .4, 1.3); put('fx', boom(4, 114), t + .08, 0, .75); [put('bell', glass(int(m), 3), t + .25 + k * .23, .8 * np.sin(k * 2.3), .24) for k, m in enumerate((98, 93, 101, 89, 105, 96, 98, 86, 101, 93, 89, 98))]; chord('choir', choir, (62, 69, 74, 77), t + .3, 2.9, .75, atk=.8, rel=.4); chord('str', section, (38, 50), t, 3.3, .55, bright=700, atk=.4, rel=.2); [put('drum', heart(.9), t + .55 + k * .95, 0, .9) for k in range(3)]; put('voice', chirp([(0, 420), (.35, 300), (.5, 330)], .55), t + 1.1, 0, .42); put('riser', swell(1.2, 115), 24.3, 0, 1.3)
put('fx', boom(4, 120), 25.5, 0, 1.15); put('cym', crash(121), 25.5, 0, 1.1); groove(25.5, 2.5, (Dm, A_), 1.1, 3400, .30, hats=1.5); sing([(1, 86), (1, 84), (1, 81), (1, 86), (1, 88)], 25.5, .46, 5600); tune('brass', brass, [(1, 74), (1, 72), (1, 69), (1, 74), (1, 76)], 25.5, .9)
# ---------------- 4. a breath above the city ----------------
t = 28.; put('fx', whoosh(1.8, 1500, 220, 130, 1.2, .2), t - .1, 0, 1.5); put('cym', crash(131, 5), t, 0, .8)
for c, x, d, g in ((Bb, 0, 1.25, .8), (F_, 1.25, 1.4, .8)): chord('choir', choir, [m + 12 for m in c[1:]], t + x, d, g, atk=.25, rel=.8); chord('str', section, c + (c[2] + 12,), t + x, d, g, bright=2600, atk=.15, rel=.6)
[put('bell', harp((70, 74, 77, 82, 86, 89, 86, 82)[i % 8], 1.6), t + i * .125, .7 * np.sin(i), .30) for i in range(19)]; put('voice', chirp([(0, 880), (.08, 1320), (.16, 1100), (.26, 1760)], .3), 29.05, 0, .60); put('voice', chirp([(0, 1320), (.12, 1760)], .16), 29.45, 0, .5)
# ---------------- 5. dive, water, climb ----------------
t = 30.5; d = 3.; put('riser', endless(d, -1, .5, 90) * sm(0, .5, U(d)), t, 0, 1.3); put('fx', whoosh(3.0, 260, 1700, 140, 1.2, .85), t, 0, 1.9); [put('drum', drum(74 - 1.4 * k, .8, .9, k), t + x, .5 * np.sin(k), .55 + .03 * k) for k, x in enumerate((0, .5, 1, 1.25, 1.5, 1.75, 2, 2.125, 2.25, 2.375, 2.5, 2.625, 2.75, 2.875))]; chord('stack', stack, (50, 57, 62, 65), t, 2.95, .5, bright=2200, rel=.05); put('riser', swell(1.4, 141), 32.1, 0, 1.2)
t = 33.5; put('fx', boom(4, 150), t, 0, 1.); put('cym', crash(151), t, 0, 1.); put('fx', patter(1.6, 600, 152, 3000) * np.exp(-U(1.6) / .5), t, 0, 1.); hiss = curve([(0, .2), (.15, 1), (2.6, .85), (3.1, 0)], 3.1); put('fx', np.vstack([shaped(153 + c, lambda f, k: band(f, 3300, 1.2) + .5 * band(f, 750, .9), len(hiss)) * (.7 + .3 * slowly(14, 155 + c, 0, 1, U(3.1))) for c in (0, 1)]) * hiss, t, 0, .75)
groove(t, 3.5, (F_, C_), 1., 2400, .20, hats=1.2); sing([(1.5, 81), (.5, 84), (2, 89), (1, 88), (1, 84), (1, 86)], t, .42, 5000); tune('str', section, [(4, 77), (3, 79)], t, .7, bright=3800, atk=.06, rel=.3); tune('brass', brass, [(4, 65), (3, 67)], t, .7); [put('fx', passby(.6, 156 + k, 240, .5), x - .3, .6, .9) for k, x in enumerate((33.75, 34.6, 35.4, 36.2))]
t = 37.; d = 4.5; put('fx', boom(3, 160), t, 0, .7); put('riser', endless(d, 1, .5, 55) * sm(0, d, U(d)), t, 0, 1.6); put('riser', swell(d, 161), t, 0, 1.3); chord('stack', stack, (50, 57, 62, 69), t, 2.25, .5, bright=2600, rel=.1); chord('stack', stack, (52, 57, 61, 69), t + 2.25, 2.2, .6, bright=4200, rel=.08); chord('choir', choir, (62, 69, 74, 77), t, 2.2, .8, atk=.3, rel=.3); chord('choir', choir, (64, 69, 73, 76), t + 2.2, 2.25, 1., atk=.4, rel=.1)
x, k = 0., 0
while x < d - .1: put('kick', kick(), t + x, 0, .5 + .4 * x / d); put('lead', pulse((62, 65, 69, 74, 77, 81)[k % 6] + 12 * (x > 2.4), .1, 1400 + 900 * x), t + x, .7 * np.sin(k), .45); put('fx', passby(.4, 162 + k % 6, 380 + 90 * x, .5), t + x - .2, .6 * (-1) ** k, .18); KICKS.append(t + x); k += 1; x += .25 if x < 2.5 else .125 if x < 3.9 else .0625
put('fx', whoosh(1.6, 1300, 260, 163, 1.1, .2), 41.5, 0, 1.0)
# ---------------- 6. the socket ----------------
chord('str', section, (43, 50, 58), 42., 1.9, .42, bright=800, atk=.6, rel=.6); tune('bell', harp, [(1, 74), (1, 70), (1, 69), (1, 65)], 42., .55); put('voice', chirp([(0, 700), (.1, 620), (.2, 700)], .24), 43.1, 0, .4)
put('fx', clunk(170), 44., 0, 1.25); put('fx', drum(48, 1.2, 1.2, 171), 44.02, 0, .9); u = U(1.1); put('fx', np.sin(2 * np.pi * np.cumsum(420 * np.exp(-u / .35) + 30) / FS) * np.exp(-u / .5), 44.10, 0, .5); put('drum', heart(.8), 44.62, 0, .8); put('voice', chirp([(0, 620), (.22, 430)], .3), 44.80, 0, .5); put('voice', chirp([(0, 520), (.20, 400)], .28), 45.35, 0, .42); put('riser', swell(.55, 172), 45.45, 0, 1.0)
# ---------------- 7. light ----------------
A2, D2, G2, B2 = (45, 57, 61, 64), (38, 57, 62, 66), (43, 59, 62, 67), (47, 59, 62, 66); t = 46.; put('fx', boom(8, 180), t, 0, 1.45); put('cym', crash(181, 6), t, 0, 1.3); put('fx', whoosh(3.4, 500, 2600, 182, 1.4, .25), t + .1, 0, 1.5); u = U(2.6); p = 2 * np.pi * np.cumsum(55 * 2 ** (sm(0, 2.2, u) * 3)) / FS; put('fx', np.tanh(2 * np.sin(p) + np.sin(p * 1.5)) * fade(len(u), .02, .8), t, 0, .22)
put('voice', chirp([(0, 700), (.1, 1400), (.2, 1200), (.34, 2100)], .38), 46.62, 0, .7); put('voice', chirp([(0, 1320), (.08, 1760), (.16, 1480), (.24, 1980), (.34, 2350)], .38), 47.35, 0, .65); put('voice', chirp([(0, 1760), (.1, 2100)], .14), 48.55, 0, .5)
for c, x, d in ((D2, 0, 2), (A2, 2, 1), (B2, 3, 1), (G2, 4, 2), (D2, 6, 2)): chord('choir', choir, [m + 12 for m in c[1:]] + [c[1]], t + x, d, 1.15, atk=.07, rel=.6); chord('str', section, (c[0],) + c[1:] + (c[2] + 12,), t + x, d, 1.0, bright=3600, atk=.05, rel=.4); chord('brass', brass, (c[0] + 12,) + c[1:], t + x, d * .97, .62); chord('stack', stack, c[1:] + (c[3] + 12,), t + x, d, .40, bright=3600)
groove(t, 8., (D4, (45, 57, 61, 64), G4, D4), .74, 2200, .22, half=True, hats=1.1); mel = [(1.5, 78), (.5, 81), (2, 86), (1.5, 85), (.5, 81), (2, 83), (1.5, 83), (.5, 86), (2, 91), (1, 90), (1, 88), (2, 90)]; tune('str', section, mel, t, .85, bright=4200, atk=.05, rel=.4); tune('brass', brass, [(b, m - 12) for b, m in mel], t, .72); sing(mel, t, .26, 4600)
[put('bell', glass(int(m), 2), t + .5 + k * .11, .8 * np.sin(k * 2.1), .16) for k, m in enumerate(np.random.default_rng(5).choice((86, 90, 93, 98, 102, 105, 95, 100), 46))]
r = np.random.default_rng(9)
for k in range(32): put('shell', shell(200 + k % 8), 47.47 + k * .245 + .18, r.uniform(-.8, .8), r.uniform(.28, .75))
w = t + 8.; put('fx', boom(5, 190), w, 0, .7); chord('choir', choir, (62, 66, 69, 74, 81), w, .9, 1.0, atk=.08, rel=1.2); chord('str', section, (38, 50, 57, 62, 66, 74), w, .9, 1., bright=2400, atk=.06, rel=1.2); chord('brass', brass, (50, 57, 62, 66), w, .8, .5, rel=1.); tune('bell', glass, [(1, 93), (1, 90), (1, 98)], w + .1, .42)
put('voice', chirp([(0, 1100), (.07, 1500), (.14, 1300), (.22, 1900)], .26), 54.55, 0, .45)

# ---------------- rooms and mix ----------------
def hall(sec, bright, seed): n = int(sec * FS); u = np.arange(n) / FS; return np.vstack([filt(noise(n, seed + c) * np.exp(-u * 6.9 / sec) * np.minimum(u / .018, 1), lambda f: low(bright, 1)(f) * high(140, 2)(f)) for c in (0, 1)]) / np.sqrt(FS * sec / 14)
def conv(x, h): n = quick(x.shape[1] + h.shape[1]); return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:, :x.shape[1]]
R1, R2 = hall(2.6, 5200, 300).astype('f4'), hall(4.6, 2600, 310).astype('f4')
G = {'rotor': (.60, .10, 0), 'voice': (.62, .22, .10), 'shell': (.55, .15, .30), 'air': (.80, .05, 0), 'jet': (.62, .08, 0), 'train': (.7, .15, 0), 'fx': (.60, .16, .10), 'foley': (.85, .12, 0), 'str': (1.2, .45, .18), 'brass': (.72, .3, .12), 'choir': (1.05, .4, .45), 'stack': (.85, .32, .16), 'bell': (.95, .3, .5), 'lead': (.80, .24, .08), 'bass': (.52, 0, 0), 'kick': (.56, 0, 0), 'drum': (.50, .15, .03), 'hat': (.36, .05, 0), 'cym': (.50, .2, .1), 'tick': (.7, .3, 0), 'riser': (.52, .15, .12)}      # dry, room, big hall
GROUP = {'rotor': 'world', 'voice': 'world', 'shell': 'world', 'air': 'world', 'jet': 'world', 'train': 'world', 'fx': 'world', 'foley': 'world', 'riser': 'world', 'tick': 'drums', 'kick': 'drums', 'drum': 'drums', 'cym': 'drums', 'hat': 'drums'}
pump = np.ones(N)
for w in KICKS: i = int(w * FS); u = U(.30); n = min(len(u), N - i); pump[i:i + n] = np.minimum(pump[i:i + n], 1 - .42 * (1 - sm(0, .28, u[:n])))      # the music leans back for each kick
mix = np.zeros((2, N)); ST = {}
for k, (d, r1, r2) in G.items():
    x = BUS.pop(k, None)
    if x is None: continue
    y = d * x + (r1 * conv(x, R1) if r1 else 0) + (r2 * conv(x, R2) if r2 else 0); y = y[:, :N]; n = GROUP.get(k, 'score'); y = y * (pump if n == 'score' else .82 if n == 'world' else 1); ST[n] = ST.get(n, 0) + y; mix += y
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
mix = limit(mix * float(os.environ.get('GAIN', 1.12))) * .89; mix[:, -int(.5 * FS):] *= np.linspace(1, 0, int(.5 * FS)) ** 1.5
def save(name, x):
    y = (np.clip(x.T, -1, 1) * 8388607).astype('<i4'); raw = y.reshape(-1, 1).view('u1').reshape(-1, 4)[:, :3].tobytes(); w = wave.open(os.path.join(work, name), 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(FS); w.writeframes(raw); w.close()
save('sound.wav', mix); print('sound.wav', round(T, 2), 's, peak', round(float(np.abs(mix).max()), 3))
# loudness of each group ten times a second, for the page
db = lambda x: [round(float(v), 1) for v in np.maximum(-60, 10 * np.log10((x[:, :N // 4800 * 4800] ** 2).mean(0).reshape(-1, 4800).mean(1) + 1e-9))]
json.dump({'step': .1, 'all': db(mix), **{k: db(x) for k, x in ST.items()}}, open(os.path.join(work, 'levels.json'), 'w'))
