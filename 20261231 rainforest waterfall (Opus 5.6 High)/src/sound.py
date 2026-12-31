"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     writes WORKDIR/sound.wav (48 kHz, 24 bit)
   96 beats a minute: one beat = 15 frames, one bar = 2.5 seconds, and every cut of the film falls on a bar.
   D major until the birds are behind the falls, E major when they come out.
   Most instruments and the final mix come from the film Slipstream; the water, the animals and the score are new.
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; FS = 48000; FPS = 24; T = 62.5; N = int(T * FS); B = .625; BAR = 2.5
sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1)); U = lambda sec: np.arange(int(sec * FS)) / FS; hz = lambda m: 440 * 2 ** ((m - 69) / 12)
BUS = {}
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
def curve(pts, sec, t0=0.): return np.interp(U(sec) + t0, [p[0] for p in pts], [p[1] for p in pts])
def chirp(pts, sec, g=1.): u = U(sec); f = np.interp(u, [p[0] for p in pts], [p[1] for p in pts]); p = 2 * np.pi * np.cumsum(f) / FS; return g * (np.sin(p + .9 * np.sin(2 * p)) * .6 + .25 * np.sin(3.01 * p) + .15 * np.sin(p * .5)) * fade(len(u), .008, .05) * (1 + .25 * np.sin(2 * np.pi * 34 * u))

def flute(m, sec, atk=.09, rel=.25): u = U(sec + rel); f = hz(m); v = 1 + .006 * np.sin(2 * np.pi * 5.2 * u) * np.clip(u - .25, 0, 1); p = 2 * np.pi * np.cumsum(f * v) / FS; e = np.minimum(u / atk, 1) * np.clip((sec + rel - u) / rel, 0, 1) ** 1.4; return ((np.sin(p) + .28 * np.sin(2 * p) + .10 * np.sin(3 * p)) * .5 + .10 * filt(noise(len(u), m), lambda q: band(q, f * 2, .35))) * e
def marimba(m, sec=.9): u = U(sec); f = hz(m); return (np.sin(2 * np.pi * f * u) * np.exp(-u * 5.5) + .35 * np.sin(2 * np.pi * f * 3.93 * u) * np.exp(-u * 19) + .10 * np.sin(2 * np.pi * f * 9.6 * u) * np.exp(-u * 45)) * np.minimum(u / .0015, 1) * .7
def skin(seed, f0=150): u = U(.4); return (np.sin(2 * np.pi * (f0 * u + 2.2 * (1 - np.exp(-u / .012)))) * np.exp(-u / .075) + .35 * filt(noise(len(u), seed), lambda f: band(f, 1500, 1.)) * np.exp(-u / .012)) * .8      # hand drum
def chug(when, sec, ms, g0, g1, bright=2400, bus='str'):          # running short bows, sixteenths
    n = int(round(sec / (B / 4)))
    for i in range(n): put(bus, spic(ms[i % len(ms)], bright, .14), when + i * B / 4, .4 * np.sin(i * 1.3), (g0 + (g1 - g0) * i / n) * (1.3 if i % 4 == 0 else .8))
def beat(when, pat, g=1., f0=56):
    for i, c in enumerate(pat):
        if c != '.': put('drum', drum(f0 + (i % 3) * 6, 1.2, .7, i), when + i * B / 4, .35 * np.sin(i * 2.1), g * {'x': .6, 'X': 1., 'o': .32}[c])
line = lambda pts: (np.array([p[0] for p in pts]), np.array([p[1:] for p in pts]).T)

# ---------------- water ----------------
# loudness, brightness and speed of the falls over the film: near or far, in front or behind, and slower when the picture is
FALL = line([(0, .09, .16, 1), (4.9, .10, .16, 1), (5, .10, .16, 1), (11, .20, .20, 1), (12.45, .30, .30, 1), (12.9, .62, .75, 1), (19.9, .72, .85, 1), (20.05, .70, .40, .4), (24.9, .70, .40, .4), (25.05, .22, .3, 1), (27.4, .36, .4, 1), (28.2, .50, .5, 1), (28.35, .20, .2, 1), (28.74, .20, .2, 1), (28.85, .95, 1, 1), (30.3, 1.05, 1.1, 1), (32.4, .6, .8, 1), (32.55, .42, .30, .3), (37.4, .42, .30, .3), (37.55, .6, .7, 1), (39.9, 1.3, 1.25, 1), (40.05, 1.25, .9, .6), (40.6, .50, .08, .4), (44, .42, .10, .5), (47.4, .55, .3, .8), (47.55, .75, .8, .7), (52.4, .62, .7, .7), (52.6, .62, .8, 1), (56, .44, .6, 1), (60, .36, .5, 1), (62.5, .24, .45, 1)])
def falls(c):
    at = lambda i: (lambda s: np.interp(s, FALL[0], FALL[1][i]))
    x = shaped(700 + c, lambda f, s: (lambda b, r: band(f, 75 * r ** .4, .9) * .9 + band(f, 420 * r ** .7, 1.5) * (.35 + .5 * b) + band(f, 2600 * r ** .5, 1.4) * .60 * b + band(f, 7500, 1.0) * .28 * b ** 2)(at(1)(s), at(2)(s)), N)
    u = np.arange(N) / FS; return x * at(0)(u) * (.8 + .4 * slowly(3.1, 710 + c, 0, 1, u)) * (.88 + .24 * slowly(11, 720 + c, 0, 1, u))
put('water', np.vstack([falls(0), falls(1)]), 0, 0, 1.)
def bubbles(sec, rate, seed, lo=380, hi=1500):                          # a stream is thousands of small bubbles, each a short rising note
    r = np.random.default_rng(seed); G_ = []
    for _ in range(48): f = lo * (hi / lo) ** r.random(); d = r.uniform(.010, .045); u = U(d * 5); G_.append(np.sin(2 * np.pi * f * (u + r.uniform(.6, 3) * u * u)) * np.exp(-u / d) * np.minimum(u / .001, 1) * (lo / f) ** .5)
    x = np.zeros((2, int(sec * FS) + 14000))
    for _ in range(int(rate * sec)): y = G_[r.integers(48)] * r.random() ** 2; i = int(r.random() * sec * FS); p = r.random(); x[0, i:i + len(y)] += y * p; x[1, i:i + len(y)] += y * (1 - p)
    return x[:, :int(sec * FS)]
put('stream', bubbles(7.8, 420, 1) * fade(int(7.8 * FS), .5, .8), 4.8, 0, .55); put('stream', bubbles(3.4, 520, 2) * fade(int(3.4 * FS), .1, .1), 25, 0, .55); put('stream', bubbles(5, 60, 3, 200, 700) * fade(5 * FS, .1, .3), 32.5, 0, .5); put('stream', bubbles(7, 26, 4, 500, 1600) * fade(7 * FS, .8, .5), 40.6, 0, .75)
def plink(f0, f1, sec=.5): u = U(sec); f = f0 + (f1 - f0) * (1 - np.exp(-u / .03)); return np.sin(2 * np.pi * np.cumsum(f) / FS) * np.exp(-u / .07) * np.minimum(u / .001, 1)
def splash(sec, seed, c=1800, d=.35): u = U(sec); return np.vstack([filt(noise(len(u), seed + q), lambda f: band(f, c, 1.4) + .5 * band(f, c * 3, .9) + .5 * band(f, 260, .9)) * np.exp(-u / d) * np.minimum(u / .006, 1) for q in (0, 1)]) + bubbles(sec, 300, seed + 5) * np.exp(-u / d) * .5
for t, p, f in ((1.55, -.5, 900), (2.9, .6, 1200), (3.7, -.2, 760), (41.7, .5, 640), (42.9, -.6, 980), (44.1, .3, 760), (45.4, -.3, 1180)): put('drip', plink(f * .55, f), t, p, .30)

# ---------------- the forest ----------------
def cicada(sec, f0, seed): u = U(sec); return filt(noise(len(u), seed), lambda f: band(f, f0, .07) + .5 * band(f, f0 * 1.33, .06)) * (.55 + .45 * np.sin(2 * np.pi * 38 * u)) * (.45 + .55 * slowly(.7, seed, 0, 1, u)) * 1.6
def frog(f, seed): u = U(.16); return (np.sin(2 * np.pi * f * u) + .5 * np.sin(2 * np.pi * f * 1.51 * u)) * (.5 + .5 * np.sign(np.sin(2 * np.pi * 62 * u))) * fade(len(u), .01, .06) * .5
def bird(kind, seed):
    r = np.random.default_rng(seed); k = r.uniform(.9, 1.12)
    if kind == 0: x = chirp([(0, 1900 * k), (.10, 2750 * k), (.24, 2500 * k), (.34, 1700 * k)], .36)                                       # one long whistle
    elif kind == 1: return np.concatenate([np.pad(chirp([(0, 3300 * k * 1.03 ** i), (.05, 2500 * k)], .055), (0, 2400)) for i in range(6)])          # a quick series
    elif kind == 2: return np.concatenate([np.pad(chirp([(0, f * k), (.16, f * k * 1.02)], .17), (0, 1900)) for f in (1500, 2000, 1780)])            # three notes
    else: x = chirp([(0, 1250 * k), (.20, 1250 * k), (.30, 2600 * k)], .32)
    return x
def scream(seed, sec=.55, f0=560):                                       # a scarlet macaw: a rough shout with strong tones near 1.4, 2.4 and 3.6 kHz
    u = U(sec); k = u / sec; r = np.random.default_rng(seed); f = f0 * (1 + .24 * np.sin(np.pi * k ** .7) - .16 * k) * (1 + .07 * slowly(90, seed, -1, 1, u)); p = np.cumsum(f) / FS; x = ((p % 1) * 2 - 1) * (.62 + .38 * np.sin(2 * np.pi * (68 + 10 * r.random()) * u)) + .45 * noise(len(u), seed)
    return filt(x, lambda q: band(q, 1420, .30) + .85 * band(q, 2450, .24) + .55 * band(q, 3700, .28) + .12 * band(q, 700, .4)) * np.minimum(u / .025, 1) * np.clip((1 - k) / .30, 0, 1) * 1.5
def flap(sec, seed, c=520): n = int(sec * FS); u = np.arange(n) / n; return shaped(seed, lambda f, s: band(f, c * (1.3 - .6 * np.clip(s * FS / n, 0, 1)), 1.0) + .25 * band(f, 2600, .8), n) * np.sin(np.pi * u ** .6) ** 2       # one stroke of a wing
u = np.arange(int(13.4 * FS)) / FS; put('life', np.vstack([cicada(13.4, 4700, 5), cicada(13.4, 5150, 6)]) * np.interp(u, [0, 1.5, 10, 13.4], [0, 1, .8, 0]), 0, 0, .10); u = U(9.8); put('life', np.vstack([cicada(9.8, 4700, 7), cicada(9.8, 5150, 8)]) * np.interp(u, [0, 5, 9, 9.8], [0, 1, 1, 0]), 52.6, 0, .05)
for t, k, p, g in ((.35, 0, -.7, .26), (1.9, 2, .8, .22), (2.6, 1, -.3, .17), (3.9, 3, .5, .22), (5.4, 1, .8, .16), (6.3, 0, -.8, .22), (7.0, 2, .4, .16), (8.4, 3, -.6, .18), (9.1, 1, .6, .15), (10.0, 0, .8, .18), (10.9, 2, -.7, .14), (14.8, 0, .8, .10), (17.6, 2, -.8, .10), (54.0, 2, -.7, .11), (56.2, 0, .8, .10), (59.6, 2, -.5, .13), (60.6, 0, .7, .13), (61.2, 1, .2, .08)): put('life', bird(k, int(t * 10)), t, p, g)
for t in (.4, .72, 1.04, 3.0, 3.3, 5.9, 6.2, 6.5, 9.4, 9.7): put('life', frog(210, 1), t, -.75, .16); put('life', frog(168, 2), t + .47, .7, .12)
for t, p, g, s in ((7.55, .5, .62, 1), (7.95, .3, .50, 2), (10.3, -.1, .42, 3), (13.4, .1, .50, 4), (13.85, .2, .42, 5), (16.4, -.3, .20, 6), (26.1, 0, .46, 7), (31.6, 0, .60, 8), (38.1, 0, .55, 9), (47.62, -.6, .55, 10), (47.85, .5, .60, 11), (48.2, .1, .50, 12), (48.75, -.4, .45, 13), (49.4, .6, .45, 14), (50.3, -.2, .45, 15), (51.2, .7, .55, 16), (53.2, -.5, .32, 17), (53.6, .3, .34, 18), (54.9, .6, .24, 19), (56.6, -.6, .20, 20), (59.0, .3, .13, 21)): put('life', scream(s, .42 + .05 * (s % 4), 520 + 24 * (s % 5)), t, p, g)
def wings(t0, a, b, rate, ph0, g, pan=lambda t: 0, slow=1., c=520):       # strokes fall where the picture has them
    k = np.ceil(rate * a + ph0)
    while (k - ph0) / rate < b: t = (k - ph0) / rate; put('wing', flap(.26 / slow, int(k) % 7 + 30, c * slow ** .5), t0 + t, pan(t), g(t) if callable(g) else g); k += 1
wings(5, 2.3, 7.4, 3.3, 0, lambda t: .9 * np.exp(-((t - 2.9) / .8) ** 2) + .28); wings(12.5, 0, 2.6, 3.1, 0, lambda t: .4 * np.exp(-t)); wings(20, 0, 5, 1.08, .15, 1.0, slow=.40); wings(25, 0, 3.3, 3.2, 0, .42); wings(37.5, 0, 2.4, 3.6, 0, .5); wings(40, .5, 2.4, 1.0, .2, .6, slow=.4)
for i in range(11): wings(47.5, 0, 4.9, 1.45 + .07 * (i % 5), i * .37, lambda t, i=i: .16 + .45 * np.exp(-((t - 3.7 - i * .06) / .5) ** 2), pan=lambda t, i=i: (i - 5) * .18, slow=.55)
for i in range(3): wings(52.5, 0, 3.2, 3.0 + .1 * i, .3 * i, lambda t: .5 * np.exp(-t / 1.1), pan=lambda t, i=i: (i - 1) * .6)
for t, p in ((51.35, -.8), (51.6, .7), (51.85, -.3), (52.1, .5)): put('fx', whoosh(.8, 900, 260, int(t * 9), 1.1, .5), t - .4, p, .9)

# ---------------- 1. a drop, 0 to 5 s ----------------
chord('str', section, (38, 50, 57), 0, 5.6, .85, bright=620, atk=3., rel=1.2); chord('choir', choir, (66, 69, 76), 1.6, 3.2, .34, atk=2.2, rel=.9, bright=.5)
for t, m, g in ((.625, 78, .36), (1.25, 81, .42), (2.5, 86, .46), (3.125, 90, .42), (3.75, 93, .46)): put('bell', glass(m, 3), t, .3 * np.sin(m), g); put('bell', harp(m - 12, 2), t, -.2, g * .7)
put('riser', swell(.9, 40) * .6, 4.05, 0, .55); u = U(.78); put('fx', np.sin(2 * np.pi * np.cumsum(1500 * np.exp(-u / .55)) / FS) * fade(len(u), .15, .05) * .12, 4.2, 0, .5)
put('drip', plink(420, 1150, .6), 5.0, 0, 1.0); put('drip', plink(700, 1700, .4), 5.09, .1, .4); put('fx', sub(50, 2, 1.), 5.0, 0, .42); put('bell', glass(86, 3.5), 5.0, 0, .4)
# ---------------- 2. up the stream, 5 to 12.5 s ----------------
D_, G__, A__, Bm = (50, 62, 66, 69), (43, 62, 67, 71), (45, 61, 64, 69), (47, 62, 66, 71)
def dance(when, bars, up=12, g=.5, g1=None, inst=marimba, bus='lead'):              # the forest's own figure: three against four
    for b, c in enumerate(bars):
        ns = (c[1], c[3], c[2] + 12, c[3], c[1] + 12, c[2], c[3], c[1] + 12, c[2], c[3], c[2] + 12, c[1] + 12, c[3], c[2], c[1] + 12, c[3])
        for i, m in enumerate(ns): put(bus, inst(m + up - (12 if m > 78 else 0)), when + b * BAR + i * B / 4, .6 * np.sin(i * .9 + b), (g + ((g1 or g) - g) * (b + i / 16) / len(bars)) * (1.3 if i % 3 == 0 else .75))
dance(5, (D_, Bm, G__), 0, .42, .62)
for b, c in enumerate((38, 35, 31)): chord('str', section, (c, c + 12), 5 + b * BAR, 2.4, .42 + .1 * b, bright=800 + 300 * b, atk=.2, rel=.4)
for i in range(48):
    t = 5 + i * B / 4; put('tick', tick(i % 9, 6800), t, .45, (.10 + .14 * i / 48) * (1.4 if i % 4 == 2 else .8))
    if i >= 8 and i % 16 in (0, 3, 6, 10, 12, 14): put('drum', skin(i, 150 if i % 16 in (0, 10) else 215), t, -.3, .35 + .5 * i / 48)
tune('flute', flute, [(1.5, 81), (.5, 78), (1, 76), (1, 74), (1.5, 76), (.5, 78), (2, 81)], 7.5, .42, pan=-.1); chord('str', section, (62, 66, 69), 7.5, 2.5, .34, bright=1500, atk=1., rel=.4); chord('str', section, (62, 67, 71, 74), 10, 2.45, .58, bright=2400, atk=1.6, rel=.15); chord('choir', choir, (62, 67, 71, 74), 10, 2.4, .45, atk=1.8, rel=.2)
put('riser', swell(2.4, 41), 10.08, 0, 1.05); [put('drum', drum(60 + (k % 2) * 8, .8, .8, k), 11.25 + k * B / 4, .4 * np.sin(k), .28 + .08 * k) for k in range(8)]
# ---------------- 3. the falls, 12.5 to 20 s ----------------
def theme(t, up, full, bars):                                           # the tune of the film
    mel = [[(1, 69), (1, 74), (1.5, 78), (.5, 76)], [(2, 79), (1, 78), (1, 74)], [(2, 76), (2, 81)], [(1.5, 83), (.5, 81), (2, 78)]][:bars]; ch = [(38, 57, 62, 66, 69), (43, 55, 62, 67, 71), (45, 57, 61, 64, 69), (43, 59, 62, 66, 71)][:bars]
    tune('brass', brass, [(b, m - 12 + up) for x in mel for b, m in x], t, .78 * full, power=1.1); tune('str', section, [(b, m + up) for x in mel for b, m in x], t, .62 * full, bright=4200, atk=.05, rel=.35); tune('str', section, [(b, m + 12 + up) for x in mel for b, m in x], t, .34 * full, pan=.2, bright=5200, atk=.06, rel=.35)
    for i, c in enumerate(ch): c = [m + up for m in c]; chord('choir', choir, [m + 12 for m in c[1:]], t + i * BAR, 2.45, .95 * full, atk=.08, rel=.6); chord('str', section, c, t + i * BAR, 2.45, .85 * full, bright=2600, atk=.05, rel=.35); chord('brass', brass, c[:4], t + i * BAR, 2.35, .50 * full, power=.7); put('bass', sub(hz(c[0]) if c[0] < 44 else hz(c[0] - 12), 2.4, 1.), t + i * BAR, 0, .55 * full)
def land(t, seed, g=1.): put('fx', boom(6, seed), t, 0, 1.15 * g); put('cym', crash(seed + 1, 5), t, 0, 1.0 * g)
land(12.5, 50); theme(12.5, 0, 1., 3); dance(12.5, (D_, G__, A__), 12, .22, .30, harp); chug(12.5, 7.3, (50, 57, 62, 57), .22, .30, 2000)
for b in range(3): beat(12.5 + b * BAR, 'X..x..x.X..xx.xx' if b < 2 else 'X..x..x.X.xxXXXX', .72)
put('cym', crash(53, 4), 15, 0, .5); put('cym', crash(54, 4), 17.5, 0, .6); put('fx', whoosh(1.5, 1400, 220, 55, 1.1, .7), 18.95, 0, .9)
# ---------------- 4. beside the bird, 20 to 25 s ----------------
put('fx', boom(4, 60), 20, 0, .55); chord('choir', choir, (58, 65, 69, 74, 77), 20, 2.5, .95, atk=.35, rel=.8); chord('choir', choir, (60, 67, 72, 76, 79), 22.5, 2.45, 1.0, atk=.3, rel=.5); chord('str', section, (34, 46, 53), 20, 2.5, .62, bright=900, atk=.3, rel=.6); chord('str', section, (36, 48, 55), 22.5, 2.4, .66, bright=1300, atk=.3, rel=.3)
[put('bell', harp((70, 74, 77, 81, 82, 86, 89, 86)[i % 8] if i < 8 else (72, 76, 79, 84, 86, 88, 91, 96)[i % 8], 2.), 20 + i * B / 2, .7 * np.sin(i), .36) for i in range(16)]; tune('str', section, [(2.5, 81), (1.5, 77), (2, 79), (2, 84)], 20, .5, bright=3000, atk=.25, rel=.6); put('riser', swell(1.5, 61), 23.45, 0, .8)
# ---------------- 5. over the edge, 25 to 32.5 s ----------------
put('cym', crash(70, 3), 25, 0, .6); put('fx', boom(3, 71), 25, 0, .55); chug(25, 2.5, (47, 54, 59, 54), .42, .55, 2600); chug(27.5, .78, (43, 50, 55, 59), .6, .85, 3400); chug(25, 2.5, (59, 62, 66, 62), .24, .42, 3000); chug(27.5, .78, (62, 67, 71, 74), .45, .7, 4000); beat(25, 'X..x..x.X..x..xx', .6); beat(27.5, 'XxXXX', .8)
tune('brass', brass, [(1.5, 59), (.5, 62), (2, 66), (1.2, 67)], 25, .75); chord('str', section, (35, 47, 54), 25, 2.45, .6, bright=1500, atk=.05, rel=.1); chord('str', section, (31, 43, 55, 62), 27.5, .78, .8, bright=2600, atk=.03, rel=.12)
put('bell', glass(98, 2.5), 28.30, 0, .35); put('riser', swell(.55, 72), 28.2, 0, .8)                              # nothing below: the music lets go
land(28.75, 73, 1.05); d = 1.95; u = U(d); put('riser', endless(d, -1, 1.0, 110) * fade(len(u), .05, .15), 28.75, 0, 1.2); put('fx', whoosh(2.3, 500, 2600, 75, 1.3, .8), 28.6, 0, 1.7); chord('brass', brass, (40, 52, 59, 64, 67), 28.75, 1.2, .85); chord('brass', brass, (42, 54, 61, 66, 69), 30, .55, .9); chord('choir', choir, (64, 71, 76, 79), 28.75, 1.2, 1., atk=.05, rel=.2); chord('choir', choir, (66, 73, 78, 81), 30, .6, 1.05, atk=.05, rel=.15); chug(28.75, 1.85, (64, 67, 71, 76), .6, .8, 4200); [put('drum', drum(78 - 2.4 * k, .8, .9, k), 28.75 + k * B / 4, .5 * np.sin(k), .62 + .03 * k) for k in range(12)]
land(30.625, 76, .9); chord('brass', brass, (45, 57, 61, 64, 69), 30.625, 1.75, .85); chord('str', section, (33, 45, 57, 61, 64, 69, 76), 30.625, 1.8, 1.0, bright=3800, atk=.04, rel=.15); chord('choir', choir, (69, 73, 76, 81), 30.625, 1.7, 1.0, atk=.05, rel=.3); tune('str', section, [(1, 81), (1, 85), (1, 88)], 30.625, .75, bright=5000, atk=.05, rel=.2); beat(30.625, 'XxxXxxXxXXXX', .75); chug(30.625, 1.8, (69, 73, 76, 73), .4, .5, 3600)
[put('fx', splash(1.2, 80 + k, 1500, .28), t, (-.6, .6)[k % 2], .8) for k, t in enumerate((30.75, 30.95, 31.15, 31.4, 31.65))]
# ---------------- 6. a wing tip in the water, 32.5 to 37.5 s ----------------
put('fx', boom(4, 90), 32.5, 0, .5); chord('choir', choir, (55, 62, 66, 71, 74), 32.5, 2.45, .85, atk=.3, rel=.7); chord('choir', choir, (57, 64, 69, 73, 76), 35, 2.4, .9, atk=.3, rel=.2); chord('str', section, (31, 43, 50), 32.5, 2.45, .6, bright=800, atk=.25, rel=.5); chord('str', section, (33, 45, 52), 35, 2.4, .65, bright=1200, atk=.25, rel=.1); tune('flute', flute, [(2, 78), (1, 81), (1, 83), (2, 85), (1, 88)], 32.5, .40, pan=.1)
[put('bell', harp((67, 71, 74, 78, 79, 83, 86, 83)[i % 8], 2.), 32.5 + i * B / 2, .7 * np.sin(i), .26) for i in range(6)]
for k, q in enumerate((.44, .49, .54, .59, .64, .69, .74, .79)): t = 32.5 + q / .235; put('bell', glass((81, 83, 86, 88, 90, 93, 95, 98)[k], 3), t, -.6 + .17 * k, .42); put('fx', splash(1.6, 95 + k, 900, .55), t, -.5 + .14 * k, .34)
# ---------------- 7. into the water, 37.5 to 40 s ----------------
put('riser', endless(2.5, 1, 1.2, 60) * sm(0, 2.5, U(2.5)), 37.5, 0, 1.5); put('riser', swell(2.5, 100), 37.5, 0, 1.5); chug(37.5, 2.5, (57, 64, 69, 64), .5, 1., 3800); chug(37.5, 2.5, (69, 73, 76, 79), .3, .9, 4600); tune('brass', brass, [(1, 57), (1, 61), (1, 64), (1, 67)], 37.5, .9, power=1.2); chord('choir', choir, (57, 64, 69, 73, 79), 37.5, 2.4, 1., atk=1.4, rel=.1); chord('str', section, (33, 45, 57), 37.5, 2.45, .8, bright=2200, atk=.05, rel=.05)
x, k = 0., 0
while x < 2.45: put('drum', drum(58 + (k % 3) * 6, .8, .9, k), 37.5 + x, .4 * np.sin(k * 2), .5 + .22 * x); k += 1; x += B / 2 if x < 1.25 else B / 4 if x < 2.1 else B / 8
# ---------------- 8. behind the falls, 40 to 47.5 s ----------------
put('fx', boom(7, 110), 40, 0, 1.05); put('fx', splash(2.4, 111, 700, .55), 40, 0, 1.2); put('fx', splash(1.6, 113, 1500, .4), 40.85, -.2, .7); chord('choir', choir, (50, 57, 64), 40.8, 1.9, .5, atk=1.2, rel=.8, bright=.4); chord('str', section, (26, 38, 45), 40.4, 4.4, .6, bright=420, atk=1.2, rel=.8)
tune('bell', glass, [(1, 81), (1, 86), (1.5, 90), (.5, 88), (2, 91), (1, 90), (1, 86)], 41.875, .50); tune('bell', harp, [(1, 69), (1, 74), (1.5, 78), (.5, 76), (2, 79), (1, 78), (1, 74)], 41.875, .42, pan=-.2); chord('choir', choir, (62, 66, 69, 76), 42.5, 2.4, .5, atk=.8, rel=.7, bright=.6); chord('choir', choir, (59, 66, 71, 74, 78), 45, 2.45, .85, atk=1.4, rel=.15); chord('str', section, (35, 47, 59, 66), 45, 2.45, .75, bright=1900, atk=1.7, rel=.08)
r = np.random.default_rng(12); [put('bell', glass(int(m), 1.6), 43.2 + k * .098, .85 * np.sin(k * 2.1), .07 + .0035 * k) for k, m in enumerate(r.choice((86, 88, 90, 93, 98, 100, 102, 105), 42))]
for k in range(34): put('wing', flap(.09, 130 + k % 5, 1900), 43 + k * .13, .8 * np.sin(k * 1.7), .16)                                   # butterflies
put('riser', swell(2.4, 114), 45.08, 0, 1.35); [put('drum', drum(54 + (k % 3) * 7, .8, .8, k), 45.625 + k * B / 4, .4 * np.sin(k), .20 + .055 * k) for k in range(12)]; put('drum', drum(44, 1.4, .4, 9), 45, 0, .5)
# ---------------- 9. everyone, 47.5 to 52.5 s; 10. up and away, to the end ----------------
land(47.5, 120, 1.25); put('fx', splash(3, 122, 1300, .7), 47.5, 0, 1.4); theme(47.5, 2, 1.12, 4); E1, A1, B1, C1 = [tuple(m + 2 for m in c) for c in (D_, G__, A__, Bm)]; dance(47.5, (E1, A1, B1, C1), 12, .30, .34, harp); chug(47.5, 9.8, (52, 59, 64, 59), .30, .42, 2600); chug(47.5, 9.8, (64, 71, 76, 71), .18, .30, 3600)
for b in range(4): beat(47.5 + b * BAR, ('X.xxX.x.X.xxX.xx', 'X.xxX.x.X.xxXxXX')[b % 2], .80); put('cym', crash(124 + b, 4), 47.5 + b * BAR, 0, (0, .6, .8, .6)[b])
for i in range(64): put('tick', tick(i % 9, 6800), 47.5 + i * B / 4, .45, .22 * (1.5 if i % 4 == 2 else .8))
put('riser', swell(1.8, 130), 55.65, 0, .9)
t = 57.5; land(t, 131, 1.0); chord('choir', choir, (64, 71, 76, 80, 83), t, 3.0, 1.15, atk=.06, rel=2.2); chord('str', section, (28, 40, 52, 59, 64, 68, 71, 76, 88), t, 3.0, 1.2, bright=3400, atk=.05, rel=2.0); chord('brass', brass, (40, 52, 59, 64, 68, 76), t, 2.4, .78, rel=1.4); [put('drum', drum(56, 1.4, .8, k), t + x, 0, g) for k, (x, g) in enumerate(((0, 1.), (.47, .45), (.625, .8), (1.25, .55), (2.5, .5)))]
[put('bell', harp((76, 80, 83, 88, 92, 95, 100, 95, 92, 88)[i % 10], 2.4), t + i * B / 4, .7 * np.sin(i), .40 * .95 ** i) for i in range(20)]; tune('bell', glass, [(1, 83), (1, 88), (1.5, 92), (1.4, 100)], 59.375, .40); chord('str', section, (40, 52, 59), 60, 1.2, .4, bright=700, atk=.5, rel=1.1)

# ---------------- rooms and mix ----------------
def hall(sec, bright, seed): n = int(sec * FS); u = np.arange(n) / FS; return np.vstack([filt(noise(n, seed + c) * np.exp(-u * 6.9 / sec) * np.minimum(u / .018, 1), lambda f: low(bright, 1)(f) * high(140, 2)(f)) for c in (0, 1)]) / np.sqrt(FS * sec / 14)
def conv(x, h): n = quick(x.shape[1] + h.shape[1]); return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:, :x.shape[1]]
R1, R2 = hall(2.6, 5200, 300).astype('f4'), hall(4.6, 2600, 310).astype('f4')
G = {'water': (1.0, .06, 0), 'stream': (.26, .06, 0), 'drip': (.60, .30, .45), 'life': (.62, .22, .22), 'wing': (.75, .10, 0), 'fx': (.50, .14, .09), 'str': (1.1, .42, .17), 'brass': (.60, .27, .13), 'choir': (.95, .37, .42), 'flute': (.8, .35, .45), 'bell': (.95, .3, .5), 'lead': (.85, .25, .15), 'bass': (.42, 0, 0), 'drum': (.52, .16, .05), 'cym': (.50, .2, .1), 'tick': (.7, .2, 0), 'riser': (.52, .15, .12)}      # dry, room, big hall
GROUP = {'water': 'water', 'stream': 'water', 'drip': 'water', 'life': 'life', 'wing': 'life', 'fx': 'effects', 'riser': 'effects', 'tick': 'drums', 'drum': 'drums', 'cym': 'drums'}
mix = np.zeros((2, N)); ST = {}
for k, (d, r1, r2) in G.items():
    x = BUS.pop(k, None)
    if x is None: continue
    y = d * x + (r1 * conv(x, R1) if r1 else 0) + (r2 * conv(x, R2) if r2 else 0); y = y[:, :N]; n = GROUP.get(k, 'score'); ST[n] = ST.get(n, 0) + y; mix += y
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
