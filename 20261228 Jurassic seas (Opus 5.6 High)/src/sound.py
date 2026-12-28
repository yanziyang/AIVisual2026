"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/events.json (node src/render.mjs events WORKDIR), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   STEMS=1 also writes each group of sounds on its own (WORKDIR/stem-*.wav).
   96 beats a minute, the same grid the picture is cut to: one beat = 15 frames, one bar = 2.5 s.
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; E = json.load(open(os.path.join(work, 'events.json'))); FS = 48000; FPS = E['fps']
S = {s['id']: s['start'] for s in E['shots']}; NF = sum(s['n'] for s in E['shots']); T = NF / FPS; N = int(T * FS); t = np.arange(N) / FS; rng = np.random.default_rng(3); MK = E['marks']
B = .625; BAR = 2.5; sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1)); U = lambda sec: np.arange(int(sec * FS)) / FS; hz = lambda m: 440 * 2 ** ((m - 69) / 12)
BUS = {}
def put(bus, x, when, pan=0., g=1.):
    b = BUS.setdefault(bus, np.zeros((2, N + 6 * FS))); i = int(round(when * FS)); x = np.atleast_2d(x); x = np.vstack([x, x]) if len(x) == 1 else x; j = max(0, -i); n = min(x.shape[1], b.shape[1] - i); a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    if n > j: b[0, i + j:i + n] += x[0, j:n] * g * np.cos(a) * 1.414; b[1, i + j:i + n] += x[1, j:n] * g * np.sin(a) * 1.414
def filt(x, g): n = 1 << int(np.ceil(np.log2(len(x) + 4096))); return np.fft.irfft(np.fft.rfft(x, n) * g(np.fft.rfftfreq(n, 1 / FS)), n)[:len(x)]
low = lambda c, p=2: (lambda f: 1 / np.sqrt(1 + (f / c) ** (2 * p))); high = lambda c, p=2: (lambda f: 1 / np.sqrt(1 + (c / np.maximum(f, .1)) ** (2 * p))); band = lambda f, c, w: np.exp(-(np.log2(np.maximum(f, 1) / c) / w) ** 2)
def noise(n, seed): return np.random.default_rng(seed).standard_normal(n)
def shaped(seed, shape, n, size=2048):                        # noise whose colour moves: shape(frequency, second)
    hop = size // 4; w = np.hanning(size + 1)[:-1]; x = noise(n + size * 2, seed); out = np.zeros(n + size * 3); f = np.fft.rfftfreq(size, 1 / FS); m = (n + size) // hop
    for a in range(0, m, 512):
        k = np.arange(a, min(a + 512, m)); Y = np.fft.irfft(np.fft.rfft(x[(k[:, None] * hop + np.arange(size))] * w, axis=1) * shape(f[None], (k * hop / FS)[:, None]), size, axis=1) * w
        for j, q in enumerate(k): out[q * hop:q * hop + size] += Y[j]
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
def braam(m=26, sec=2.6, g=1.):                                                       # the trailer horn: stacked low brass, bent, distorted
    u = U(sec); x = sum(np.pad(brass(m + q, sec - .5, 1.6, .5), (0, len(u)))[:len(u)] * a for q, a in ((0, 1.), (12, .9), (19, .45), (24, .5), (7, .3))); x = np.tanh(1.5 * x) * (1 - .25 * np.exp(-u / .1)); return np.vstack([filt(x, lambda f: 1 / (1 + (f / 3400) ** 2)) + .35 * filt(noise(len(u), 5 + c), lambda f: band(f, 220, 1.)) * np.exp(-u / .5) for c in (0, 1)]) * g
def whoosh(sec, c0, c1, seed, w=.9, peak=.45): n = int(sec * FS); u = np.arange(n) / n; e = np.where(u < peak, (u / peak) ** 2.4, ((1 - u) / (1 - peak)) ** 2.); return e * shaped(seed, lambda f, k: band(f, c0 * (c1 / c0) ** np.clip(k * FS / n, 0, 1), w), n)

# ---------------- water and animals ----------------
under = np.ones(N); under *= 1 - sm(S['e2'] - .01, S['e2'] + .05, t) * (1 - sm(S['e3'] - .03, S['e3'] + .02, t)); deep = sm(S['b4'] + 3, S['c1'] + 1, t) * (1 - sm(S['e1'], S['e1'] + 2, t))
for c in (0, 1):
    a = filt(noise(N, 10 + c), lambda f: band(f, 95, 1.0) + .30 * band(f, 320, 1.) + .05 * band(f, 1400, 1.2)) * slowly(.5, 20 + c, .7, 1.2, t); d = filt(noise(N, 14 + c), lambda f: band(f, 48, .8)) * slowly(.3, 24 + c, .6, 1.3, t); wind = shaped(16 + c, lambda f, k: band(f, 420, 1.2) + .3 * band(f, 2600, 1.2), N) * slowly(.9, 28 + c, .5, 1.3, t)
    put('water', np.vstack([a * (1 - c), a * c]), 0, 0, .0); BUS['water'][c, :N] += (a * .050 * (1 - .5 * deep) + d * .085 * (.4 + .6 * deep)) * under + wind * .035 * (1 - under)
def bubble(f, sec): u = U(sec); return np.sin(2 * np.pi * f * (u + 1.1 * u * u)) * np.exp(-u / (sec * .28)) * np.minimum(u / .0015, 1)
def bubbles(when, sec, n, g, lo=350, hi=2300, seed=1, front=1.6):
    r = np.random.default_rng(seed + int(when * 100)); 
    for _ in range(n): f = lo * (hi / lo) ** r.random(); put('fx', bubble(f, .035 + 26 / f * r.random()), when + sec * r.random() ** front, r.uniform(-.8, .8), g * r.random() ** 1.5 * (500 / f) ** .3)
def swish(when, g=1., pan=0., sec=.9, c=650): put('fx', whoosh(sec, c, c * .28, int(when * 991) % 9973, 1.1, .4), when - sec * .4, pan, 1.5 * g); put('fx', sub(58, .8, .5), when - .05, pan * .4, .30 * g)
def voice(sec, f0, f1, rough, form, seed, g=1.):                                           # throat: a slow rattle through a moving mouth
    n = int(sec * FS); u = np.arange(n) / n; k = np.arange(n) / FS; f = f0 * (f1 / f0) ** u * (1 + .06 * np.sin(2 * np.pi * 7 * k) * u) * slowly(28, seed, 1 - rough * .30, 1 + rough * .30, k); p = np.cumsum(f) / FS; x = sum((((p * h + q) % 1) ** 3 - .25) for h, q in ((1, 0), (1.503, .3), (2.01, .6))) + rough * .9 * noise(n, seed) * (.3 + .7 * ((p % 1) < .35))
    X = np.zeros(n); a, b = form; m = sm(0, .4, u) * (1 - .55 * sm(.6, 1, u))
    for w, v in ((1 - m, a), (m, b)): X += w * filt(x, lambda q: sum(z * band(q, c, .33) for c, z in v) + .8 * band(q, f0 * 1.5, .8))
    return np.tanh(1.4 * X) * np.minimum(u / .06, 1) * (1 - u) ** .55 * g
MOUTH = ([(190, 1.2), (420, .5)], [(330, 1.2), (780, .9), (1500, .45), (2700, .25)])
def snap(when, g=1., pan=0.):
    u = U(.25); put('fx', filt(noise(len(u), int(when * 77)), lambda f: band(f, 1500, 1.3) + .8 * band(f, 340, .8)) * np.exp(-u / .014) * 2.2, when, pan, g); put('fx', drum(74, .7, 1.4, 9), when, pan, 1.0 * g); put('fx', sub(52, 1.6), when, 0, .8 * g); put('fx', bubble(260, .22), when + .02, pan, .4 * g)
def chirp(when, f, g=.10, pan=0.): u = U(.32); put('fx', np.sin(2 * np.pi * (f * u + f * .5 * np.sin(np.pi * u / .32) * .1)) * np.sin(np.pi * u / .32) ** 2, when, pan, g); [put('fx', tick(i + int(when * 10), 5200), when + .4 + i * .028, pan, g * 1.4) for i in range(9)]
def splash(when, sec, g, seed=1, lowest=300):
    for c in (0, 1): n = int(sec * FS); x = shaped(seed + c, lambda f, k: band(f, lowest * 3 * np.exp(-k * .5) + 700, 1.7) + .8 * band(f, 160, 1.) * np.exp(-k * 3), n) * np.minimum(np.arange(n) / (.02 * FS), 1) * np.exp(-np.arange(n) / FS / (sec * .27)); put('fx', np.vstack([x * (1 - c), x * c]), when, 0, g)
def rain(t0, sec, n, g, seed): r = np.random.default_rng(seed); [put('fx', bubble(900 + 3200 * r.random(), .03) + .4 * tick(int(r.integers(1e6)), 4000)[:1440], t0 + sec * r.random() ** .8, r.uniform(-.9, .9), g * r.random() ** 2) for _ in range(n)]

a = S['a1']; swish(a + .12, 2.4, -.5, 1.0, 800); bubbles(a + .1, 1.4, 90, .16)
for i, q in enumerate((.46, .80, 1.14, 1.48, 1.82)): swish(a + q, 1.1, .5 * (-1) ** i, .8, 620); bubbles(a + q, 1., 34, .12)
swish(3.33, 1.7, .5, .8, 760); bubbles(3.2, .9, 50, .12)
for w, f, p in ((2.7, 2300, .4), (3.5, 2900, -.3), (S['a2'] + 1.0, 2500, .2), (S['a2'] + 2.4, 3100, -.4), (S['f1'] + 1.2, 2400, -.3), (S['f1'] + 2.0, 3000, .4)): chirp(w, f, .055, p)
for q in np.arange(S['a2'], S['a3'], .365): put('fx', whoosh(.45, 300, 150, int(q * 100), 1., .5), q, .3 * np.sin(q * 5), .55)
for w0, w1 in ((S['a3'], S['a4']), (S['a4'], S['b1'])):                              # thousands of fins
    n = int((w1 - w0) * FS); k = np.arange(n) / FS
    for c in (0, 1): x = shaped(60 + c, lambda f, q: band(f, 2300, .8) + .5 * band(f, 5200, .7), n) * slowly(11, 64 + c, .1, 1.2, k) * fade(n, .3, .1); put('fx', np.vstack([x * (1 - c), x * c]), w0, 0, .17 if w0 < S['a4'] else .30)
for w, p, g in ((S['a3'] + .7, -.4, 1.4), (S['a3'] + 1.5, .2, 1.2), (S['a3'] + 2.05, .4, 1.4), (S['a4'] + 1.2, -.1, 2.8), (S['a4'] + 2.12, .2, 2.4)): swish(w, g, p, .7, 900); bubbles(w, .8, 70, .15)
for q in np.arange(S['b1'] + 1.2, S['b2'], 1.745): put('fx', whoosh(1.0, 260, 120, int(q * 100), 1., .5), q, .2, .8)
rng2 = np.random.default_rng(8); [put('fx', tick(int(q * 1000), 2600 + 2200 * rng2.random()), q, rng2.uniform(-.9, .9), .05 * rng2.random()) for q in np.sort(rng2.uniform(S['b1'], S['b4'], 620))]   # the reef crackles
snap(S['b2'] + 1.06, .32, .2); bubbles(S['b2'] + 1.05, .7, 70, .15); swish(S['b2'] + .95, 1.5, -.1, .5, 900)
for w, g in ((S['b3'] + .5, .55), (S['b3'] + 3.7, .8)): put('beast', voice(3.0, 46, 33, .10, ([(120, 1.4), (260, .4)], [(170, 1.3), (330, .5)]), 71), w, -.2, g)
put('fx', whoosh(5.5, 70, 160, 73, .9, .62), S['b3'] + .3, 0, 2.2); put('fx', whoosh(3.7, 90, 700, 74, 1.1, .93), S['b4'], 0, 3.2)
def heart(w, g): u = U(.45); d = lambda f: np.sin(2 * np.pi * (f * u + 1.3 * (1 - np.exp(-u / .02)))) * np.exp(-u / .07); put('heart', filt(d(50), low(160)), w, 0, g); put('heart', filt(d(43), low(140)), w + .19, 0, g * .7)
for i, w in enumerate(np.arange(S['c1'] + .6, S['c2'], B * 2)): heart(w, .5 + .06 * i)
for i, w in enumerate(np.arange(S['c2'], S['c2'] + 3.6, B)): heart(w, .85 + .10 * i)
bubbles(S['c1'] + .6, 4.2, 60, .09, 250, 900, 5, 1.); bubbles(S['c2'] + .5, 2.5, 16, .07, 250, 800, 6, 1.)
put('beast', voice(2.6, 30, 24, .7, ([(110, 1.4), (240, .5)], [(140, 1.3), (300, .6)]), 81), S['c2'] + 1.1, .1, .50); put('fx', whoosh(.5, 3000, 800, 82, .8, .3), S['c2'] + 2.42, 0, .5)
ROAR = S['c3'] + 1.75; put('beast', voice(2.3, 78, 40, 1., MOUTH, 91), ROAR - .02, 0, 1.45); put('beast', voice(2.0, 52, 30, .9, MOUTH, 92), ROAR + .05, .3, .9); bubbles(ROAR + .2, 1.4, 90, .16); put('fx', whoosh(1.5, 180, 900, 93, 1., .9), S['c3'] + 2.3, -.2, 1.8)
snap(S['d1'] + .62, 1.55, -.1); bubbles(S['d1'] + .62, 1.2, 170, .22); swish(S['d1'] + .3, 2., -.4, .7)
for s, e in (('d1', 'd2'), ('d2', 'd3'), ('d3', 'd4'), ('d4', 'd5')):                # walls rushing past
    w0, w1 = S[s], S[e]; n = int((w1 - w0) * FS); k = np.arange(n) / FS
    for c in (0, 1): x = shaped(100 + c + int(w0), lambda f, q: band(f, 260, 1.1) + .5 * band(f, 900, .9), n) * slowly(9, int(w0) + c, .35, 1.25, k) * fade(n, .04, .04); put('fx', np.vstack([x * (1 - c), x * c]), w0, 0, .42)
for w, sec, f, g in ((S['d2'] + .7, 1.3, 70, .8), (S['d3'] + .55, 1.0, 84, .9), (S['d4'] + .5, 1.1, 74, .9)): put('beast', voice(sec, f, f * .6, 1., MOUTH, int(w * 9)), w, .1, g)
swish(S['d2'] + 1.0, 2.2, 0, .9, 420); snap(S['d3'] + 1.47, 1.1); bubbles(S['d3'] + 1.47, .8, 100, .18)
w = S['d5']; put('fx', whoosh(.62, 90, 420, 120, 1., .96), w, 0, 1.6); put('beast', voice(1.35, 96, 46, 1., MOUTH, 121), w + .60, 0, 1.6); snap(w + 1.60, 1.4); bubbles(w + .6, 1., 200, .20)
for c in (0, 1): n = int(1.6 * FS); x = shaped(123 + c, lambda f, q: band(f, 130, 1.) + .5 * band(f, 620, 1.), n) * slowly(34, 124 + c, 0, 1.5, np.arange(n) / FS) ** 2 * np.exp(-np.arange(n) / FS / .6); put('fx', np.vstack([x * (1 - c), x * c]), w + .58, 0, 1.6)   # rock breaking
put('beast', voice(2.9, 44, 104, 1., MOUTH, 131), S['e1'] + .2, 0, 1.15); bubbles(S['e1'], 3., 150, .16)
put('fx', whoosh(3.125, 200, 2600, 132, 1.2, .97), S['e1'], 0, 1.5)
hop, big, bite, home, land = (S['e2'] + MK[k] for k in ('hop', 'big', 'bite', 'home', 'land'))
splash(hop - .05, 1.8, .55, 140, 500); splash(big - .12, 4.2, 1.35, 142, 260); put('fx', sub(46, 3.2), big - .05, 0, 1.25); put('fx', drum(50, 1.8, 1.6, 7), big - .05, 0, 1.1); put('beast', voice(2.6, 92, 50, 1., MOUTH, 144), big + .05, -.1, 1.15); rain(big + .5, 4.0, 700, .085, 5)
snap(bite, 1.25, .1); splash(home, 1.4, .45, 146, 500); splash(land - .55, 3.0, 1.9, 148, 200); put('fx', sub(40, 3.0), land - .5, 0, 1.6); put('fx', drum(42, 2.0, 1.8, 8), land - .5, 0, 1.4)
w = S['e3']; n = int(3.4 * FS); put('fx', np.vstack([shaped(150 + c, lambda f, q: band(f, 210 * np.exp(-q * .3), 1.3), n) * np.exp(-np.arange(n) / FS / .9) for c in (0, 1)]), w, 0, 2.6); put('fx', sub(38, 2.6), w, 0, 1.2); bubbles(w, 2.6, 520, .20, 160, 1700, 9, 1.4)
bubbles(S['f1'] + .2, 6, 60, .06, 400, 1800, 10, 1.); w = S['f2']; heart(w + .35, .8); heart(w + .98, 1.0); put('beast', voice(1.0, 34, 28, .8, ([(110, 1.4), (240, .5)], [(150, 1.3), (320, .6)]), 160), w + .25, 0, .55); put('beast', voice(.62, 110, 74, 1., MOUTH, 161), w + 1.24, 0, 1.7); put('fx', whoosh(.6, 200, 1600, 162, 1., .92), w + 1.22, 0, 2.2); snap(w + 1.70, 2.0)

# ---------------- score ----------------
b_ = lambda bar, beat=0: bar * BAR + beat * B
hum = lambda: rng.normal(0, .006)
def chord(ms, bar, beat, beats, g=.1, bright=2200, atk=.25, rel=.5, bus='str'): [put(bus, section(m, beats * B, bright, atk, rel), b_(bar, beat) - atk * .25, (i / max(1, len(ms) - 1) - .5) * 1.0, g) for i, m in enumerate(ms)]
def voices(ms, bar, beat, beats, g=.1, atk=.7, bright=1.): [put('choir', choir(m, beats * B, atk, 1.4, bright), b_(bar, beat), (i / max(1, len(ms) - 1) - .5) * .9, g) for i, m in enumerate(ms)]
def horns(line, bar, g=.12, power=.55): [put('brass', brass(m, d * B * .96, power), b_(bar, beat) + hum(), -.25, g) for m, beat, d in line]
def osti(pat, bar, beats, g=.1, step=.25, bright=2600, pan=.3, bus='spic'):
    for i in range(int(round(beats / step))): m = pat[i % len(pat)]; put(bus, spic(m, bright), b_(bar, i * step) + hum() * .5, pan * (1 if i % 2 else -1) * .8, g * (1.25 if i % 4 == 0 else .8 if i % 2 else .95)) if m else None
def hit(bar, beat=0, g=1., f=56): put('drum', drum(f, 1.5, 1., 3), b_(bar, beat), 0, g); put('drum', drum(f * 1.5, .8, 1.2, 4), b_(bar, beat) + .004, .3, g * .5)

# bars 0-6: speed and light, D major
put('drum', sub(48, 2.4), .02, 0, .7); hit(0, .1, .6)
P = [[62, 69, 74, 69, 66, 69, 74, 78], [61, 69, 73, 69, 64, 69, 73, 76], [59, 66, 71, 66, 62, 66, 71, 74], [55, 62, 67, 71, 62, 67, 71, 74]]
C = [([38, 50, 57, 62, 66], P[0]), ([37, 49, 57, 64, 69], P[1]), ([35, 47, 59, 62, 66], P[2]), ([31, 43, 55, 62, 67], P[3]), ([38, 50, 57, 62, 69], P[0]), ([33, 45, 57, 61, 69], P[1])]
for i, (c, p) in enumerate(C): chord(c, i, 0, 4, .075 + .008 * i, 1500 + 260 * i, .5 if i == 0 else .22); osti(p, i, 4, .055 + .012 * min(i, 3)); [put('harp', harp(m + 12), b_(i, k * .5) + hum(), .5, .07) for k, m in enumerate(p)]
for i in range(2, 6):
    for q, g in ((0, .85), (1.5, .45), (2, .6), (3, .5), (3.5, .4)): put('drum', drum(66, .9, .8, int(q * 10)), b_(i, q) + hum() * .3, -.2, g * .55)
    for q in np.arange(0, 4, .5): put('drum', tick(int(i * 10 + q * 4), 4600), b_(i, q), .5, .16)
horns([(69, 0, 1.5), (74, 1.5, .5), (76, 2, 1), (78, 3, 3)], 2, .13); horns([(78, 0, 1), (76, 1, .5), (74, 1.5, .5), (71, 2, 2)], 3, .13); horns([(69, 0, 1), (74, 1, 1), (78, 2, 1), (81, 3, 1)], 4, .15, .8); horns([(81, 0, 2), (79, 2, 1), (76, 3, 1)], 5, .15, .9)
hit(3.5, 0, .7); hit(5, 0, .8); put('fx', whoosh(1.2, 300, 3000, 170, 1.2, .9), b_(6) - 1.15, 0, .8)
# bars 6-12: wonder
W = [[43, 55, 62, 67, 71], [42, 50, 57, 62, 69], [40, 52, 59, 64, 67], [47, 50, 59, 62, 66]]
hit(6, 0, .55, 48)
for i, c in enumerate(W[:3]): chord(c, 6 + i, 0, 4, .085, 1900, .6, .9); voices([c[2] + 12, c[3] + 12], 6 + i, 0, 4, .055, .9); [put('harp', harp(m + 12), b_(6 + i, k * .5) + hum(), .5 - k * .12, .11) for k, m in enumerate([c[1], c[2], c[3], c[4], c[3] + 12, c[4], c[3], c[2]])]
horns([(74, 0, 2), (71, 2, 1), (74, 3, 1)], 6, .10, .4); horns([(78, 0, 3), (76, 3, 1)], 7, .10, .4); horns([(79, 0, 1.5), (78, 1.5, .5), (74, 2, 2)], 8, .10, .4)
# the shadow (9.5) and the size of it (10.5)
chord([35, 47, 54, 59], 9, 0, 6, .10, 900, 1.2, .8); put('drum', sub(37, 5, .6), b_(9.5), 0, .8); chord([59, 60], 9.5, 0, 4, .030, 2600, 1.8, .3); put('fx', whoosh(2.4, 120, 1400, 171, 1.1, .95), b_(10.5) - 2.35, 0, .9)
hit(10.5, 0, 1.0, 44); put('drum', sub(36.7, 4.5, .4), b_(10.5), 0, .9)
for ms, q, d in (([31, 43, 50, 55, 62, 67, 71], 0, 3), ([33, 45, 52, 57, 64, 69, 73], 3, 3)): chord(ms, 10.5, q, d, .11, 2600, .15, .8); voices([m + 12 for m in ms[2:]], 10.5, q, d, .085, .25); [put('brass', brass(m, d * B, .8), b_(10.5, q), .2 * (k - 1), .13) for k, m in enumerate(ms[1:5])]
hit(10.5, 3, .7, 48); osti([74, 79, 83, 79], 10.5, 3, .05); osti([73, 76, 81, 76], 11.25, 3, .05)
# swallowed
chord([26, 38, 45], 12, 0, 5.6, .14, 700, .8, .15); [put('str', section(74 + k, 5.6 * B, 3600, 2.6, .1), b_(12), (k - 1) * .5, .028) for k in range(4)]; put('drum', sub(33, 3.4, .2), b_(12), 0, .7); [hit(12, q, .35 + .07 * i, 46) for i, q in enumerate((0, 2, 3, 4, 4.5, 5, 5.25, 5.5))]
# bars 13.5-17: almost nothing
put('str', np.vstack([filt(noise(int(8.9 * FS), 180 + c), lambda f: band(f, 73.4, .05) + .6 * band(f, 110, .04) + .25 * band(f, 146.8, .04)) * fade(int(8.9 * FS), 2.5, 1.5) for c in (0, 1)]), b_(13.5), 0, 2.2)
for q, m, p in ((1.6, 74, -.4), (4, 69, .5), (6.2, 75, -.2), (8, 62, .3), (9.6, 74, .5)): put('glass', glass(m), b_(13.5, q), p, .16)
for k, m in enumerate((70, 71, 72, 73, 74, 75)): u = U(3.7); f = hz(m) * 2 ** (np.clip(u - 1, 0, 9) * (k - 2.5) * .10 / 12 * 2); put('str', filt(saw(1, np.cumsum(f) / FS, k, (0, .06)), low(3800)) * sm(0, 3.4, u) ** 2 * fade(len(u), .1, .02), b_(15.5), (k - 2.5) * .35, .050)
put('drum', drum(40, 1.6, 1.5, 11), S['c2'] + 2.55, 0, .7)
# the reveal
put('str', section(26, 1.6, 420, .9, .1), S['c3'], 0, .16); put('brass', braam(26, 3.3), ROAR, 0, .60); hit(17, 0, .25, 40); put('drum', sub(39, 3.4), ROAR, 0, 1.3); put('drum', drum(44, 2., 1.6, 12), ROAR, 0, 1.2); put('fx', whoosh(1.7, 90, 2200, 181, 1.2, .97), ROAR - 1.68, 0, .7)
# bars 18.5-24.25: the chase, D minor
q0, q1 = S['d1'], S['e2']; nb = int(round((q1 - q0) / B)); RB = [38, 38, 38, 38, 38, 38, 38, 34, 34, 34, 34, 36, 36, 36, 36, 38, 38, 41, 41, 43, 43, 45, 46]
cuts = [round((S[k] - q0) / B) for k in ('d1', 'd2', 'd3', 'd4', 'd5', 'e1')]
for k in range(nb):
    r = RB[min(k, len(RB) - 1)]; w = q0 + k * B; up = .7 + .3 * k / nb
    for j, (m, g) in enumerate(((r, 1.2), (r, .7), (r + 12, .9), (r, .7))): put('spic', spic(m, 1500, .15), w + j * B / 4 + hum() * .4, 0, .30 * g * up); put('spic', spic(m + 24 + (0, 3, 7, 3)[j] if r != 38 else 62 + (0, 3, 7, 8)[(j + k) % 4], 3000, .12), w + j * B / 4 + hum() * .4, .5 * (-1) ** j, .115 * g * up)
    for j, g in enumerate((1., .32, .55, .42) if k % 2 == 0 else (.75, .35, .7, .6)): put('drum', drum(64 + 8 * (j % 2), .7, .9, j + k), w + j * B / 4 + hum() * .3, .3 * (-1) ** j, .52 * g * up)
    put('drum', drum(47, 1.2, 1., 20), w, 0, .55 * up) if k % 2 == 0 else put('drum', filt(noise(int(.3 * FS), k), lambda f: band(f, 1700, 1.2)) * np.exp(-U(.3) / .05), w, 0, .55 * up)
    if k % 4 == 0 or k in cuts: chord([r + 24, r + 27 if r in (38, 45, 43) else r + 28, r + 31, r + 36], w / BAR, 0, 3 if k + 3 < nb else nb - k, .085 * up, 3000, .05, .3)
for k in cuts: put('brass', braam(RB[k] - 12 if RB[k] > 36 else RB[k], 1.35), q0 + k * B, 0, .40)
horns([(74, 0, 1), (77, 1, .5), (76, 1.5, .5), (74, 2, 1), (69, 3, 1), (70, 4, 1.5), (74, 5.5, .5), (77, 6, 1), (76, 7, 1), (79, 8, 1), (77, 9, 1), (81, 10, 1)], 19.25, .17, 1.2)
for k in range(5): put('str', section((74, 76, 77, 79, 81)[k], B * (.96 if k < 4 else .85), 4200, .04, .08), S['e1'] + k * B, 0, .10)
u = U(3.1); put('fx', sum(np.sin(2 * np.pi * np.cumsum(110 * 2 ** ((u / 3.1 * 1.0 + k) % 5)) / FS) * np.sin(np.pi * ((u / 3.1 + k) % 5) / 5) ** 2 for k in range(5)) * (u / 3.1) ** 2, S['e1'], 0, .16)
# the leap: everything lands, then the air goes still
hit(S['e2'] / BAR, .0, .5); put('drum', drum(46, 2.4, 1.7, 30), hop, 0, .7); put('brass', braam(31, 2.6), big, 0, .46); [put('drum', np.vstack([shaped(190 + c, lambda f, q: band(f, 6500, .8) + .5 * band(f, 3000, .6), int(4 * FS)) * np.exp(-U(4) / 1.1) for c in (0, 1)]), w_, 0, g) for w_, g in ((hop, .22), (big, .55), (land - .5, .45))]
A = (big - .1) / BAR; LEN = (land - .55 - big) / B; voices([62, 67, 71, 74, 79, 83], A, 0, LEN, .105, .35, 1.2); chord([43, 50, 55, 62, 67, 74, 79], A, 0, LEN, .075, 3000, .2, .9); [put('harp', harp(m, 2.4), big + .5 + i * B / 2, .6 - .15 * i, .13) for i, m in enumerate((67, 71, 74, 79, 83, 86, 91))]
horns([(74, 1, 1.5), (79, 2.5, 1), (83, 3.5, max(LEN - 3.7, .8))], A, .13, .7)
hit((land - .5) / BAR, 0, 1.2, 40); put('brass', braam(26, 2.4), land - .5, 0, .34); chord([38, 50, 57], S['e3'] / BAR, 0, 4, .09, 520, .1, 1.2)
# home, D major
H = [([31, 43, 55, 62, 67, 71], 0, 2), ([33, 45, 57, 61, 64, 69], 2, 2), ([38, 50, 57, 62, 66, 74], 4, 4), ([43, 55, 62, 67, 71, 79], 8, 2), ([45, 57, 61, 64, 69, 76], 10, 1.5)]
for ms, q, d in H: g = 1.25 if q == 4 else 1.; chord(ms, 28.25, q, d, .092 * g, 2600, .25, 1.0); voices([m + 12 if m < 62 else m for m in ms[2:]], 28.25, q, d, .070 * g, .35); [put('brass', brass(m, d * B, .6), b_(28.25, q), .15 * k, .075 * g) for k, m in enumerate(ms[1:4])]
hit(28.25, 4, 1.1, 46); put('drum', sub(36.7, 4, .3), b_(28.25, 4), 0, 1.0); horns([(69, 0, 1), (74, 1, 1), (76, 2, 2), (78, 4, 3), (81, 7, 1), (83, 8, 1.5), (81, 9.5, .5), (76, 10, 1.4), (74, 11.4, 2)], 28.25, .15, .8); chord([38, 50, 57, 62, 66, 69], 28.25, 11.5, 2, .075, 1700, .25, 1.0)
for i in range(28): put('harp', harp((62, 66, 69, 74, 78, 81, 86, 81)[i % 8]), b_(28.25, 4 + i * .25) + hum(), .6 * np.sin(i), .055 * (1 - i / 40))
# and the last bite
w = S['f2']; put('str', np.vstack([filt(noise(int(1.3 * FS), 200 + c), lambda f: band(f, 55, .1)) * fade(int(1.3 * FS), .4, .02) for c in (0, 1)]), w, 0, 1.6); put('brass', braam(26, 1.6), w + 1.25, 0, .55); put('drum', sub(41, 2.6), w + 1.70, 0, 1.4)

# ---------------- mix ----------------
def hall(sec, bright, seed): n = int(sec * FS); u = np.arange(n) / FS; return np.vstack([filt(noise(n, seed + c) * np.exp(-u * 6.9 / sec) * np.minimum(u / .018, 1), lambda f: low(bright, 1)(f) * high(140, 2)(f)) for c in (0, 1)]) / np.sqrt(FS * sec / 14)
def conv(x, h): n = 1 << int(np.ceil(np.log2(x.shape[1] + h.shape[1]))); return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:, :x.shape[1]]
R1, R2 = hall(3.4, 4200, 300), hall(5.0, 1500, 310)
G = {'water': (.9, 0, 0), 'fx': (.52, .14, .18), 'beast': (.62, .16, .30), 'heart': (.85, 0, .05), 'str': (1.8, .65, 0), 'spic': (1.5, .35, 0), 'brass': (1.2, .46, 0), 'choir': (1.9, 1.0, 0), 'harp': (2.1, 1.0, 0), 'glass': (1.6, .5, 1.2), 'drum': (.42, .10, .04)}
GROUP = {'water': 'sea', 'fx': 'sea', 'beast': 'beasts', 'heart': 'beasts', 'drum': 'drums'}
mix = np.zeros((2, N)); ST = {}
hush = 1 - .80 * sm(S['c3'] + .1, S['c3'] + .5, t) * (1 - sm(ROAR - .12, ROAR - .02, t)); gate = 1 - sm(S['f2'] - .5, S['f2'] - .1, t) * (1 - sm(S['f2'] + 1.1, S['f2'] + 1.2, t)) * .6
still = 1 - .68 * sm(S['c1'] - .2, S['c1'] + 1.2, t) * (1 - sm(S['c2'] + 1.2, S['c2'] + 3.6, t))   # the canyon is quiet, so that the roar is loud
for k, (d, r1, r2) in G.items():
    x = BUS.get(k); 
    if x is None: continue
    if k in ('str', 'glass', 'fx'): x = x.copy(); x[:, :N] *= still
    y = d * x + (r1 * conv(x, R1) if r1 else 0) + (r2 * conv(x, R2) if r2 else 0); y = y[:, :N]
    if k in ('str', 'spic', 'brass', 'choir', 'harp', 'drum'): y = y * gate
    if k in ('water',): y = y * hush
    n = GROUP.get(k, 'score'); ST[n] = ST.get(n, 0) + y; mix += y
duck = np.interp(t, t[::480], np.convolve(np.sqrt(np.convolve((ST['beasts'] ** 2).sum(0), np.ones(4800) / 4800, 'same'))[::480], np.ones(8) / 8, 'same')); d = 1 / (1 + 1.3 * duck); mix += ST['score'] * (d - 1); ST['score'] = ST['score'] * d
mix = np.vstack([filt(m, lambda q: high(28, 2)(q) * (1 + .75 / (1 + (1500 / np.maximum(q, 1)) ** 3))) for m in mix])   # a little air on top
def glue(x, thr, ratio, atk, rel):                        # gentle compressor on both channels together
    hop = 240; e = np.sqrt((x ** 2).mean(0)[:N // hop * hop].reshape(-1, hop).mean(1)) + 1e-9; g = np.zeros(len(e)); s = 0.
    for i, v in enumerate(20 * np.log10(e)): c = max(0, v - thr) * (1 - 1 / ratio); k = np.exp(-hop / FS / (atk if c > s else rel)); s = k * s + (1 - k) * c; g[i] = s
    return x * 10 ** (-np.interp(np.arange(N), np.arange(len(g)) * hop, g) / 20)
mix = mix / np.sqrt((mix ** 2).mean()) * .15; mix = glue(mix, -17, 2.2, .02, .25)
def limit(x, top=.80):                          # looks 5 ms ahead, so peaks are turned down and not cut off
    k = 240; p = np.abs(x).max(0); m = p.copy(); w = 1
    while w < k: m[:-w] = np.maximum(m[:-w], m[w:]); m[w:] = np.maximum(m[w:], m[:-w]); w *= 2
    g = np.minimum(1, top / np.maximum(m, 1e-9)); c = np.cumsum(np.pad(g, (k, k), 'edge')); return x * np.minimum((c[2 * k - 1:2 * k - 1 + N] - np.pad(c, (1, 0))[:N]) / (2 * k), top / np.maximum(p, 1e-9))
mix = limit(mix * float(os.environ.get('GAIN', 1.55))); mix[:, -int(.15 * FS):] *= np.linspace(1, 0, int(.15 * FS))
def save(name, x):
    y = (np.clip(x.T, -1, 1) * 8388607).astype('<i4'); raw = y.reshape(-1, 1).view('u1').reshape(-1, 4)[:, :3].tobytes(); w = wave.open(os.path.join(work, name), 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(FS); w.writeframes(raw); w.close()
save('sound.wav', mix); print('sound.wav', round(T, 2), 's, peak', round(float(np.abs(mix).max()), 3))
# loudness of each group ten times a second, for the page
db = lambda x: [round(float(v), 1) for v in np.maximum(-60, 10 * np.log10((x[:, :N // 4800 * 4800] ** 2).mean(0).reshape(-1, 4800).mean(1) + 1e-9))]
json.dump({'step': .1, 'all': db(mix), **{k: db(x) for k, x in ST.items()}}, open(os.path.join(work, 'levels.json'), 'w'))
if os.environ.get('STEMS'):
    for k, x in ST.items(): save(f'stem-{k}.wav', x / max(1e-9, np.abs(x).max()) * .7)
