"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/events.json (node src/render.mjs events WORKDIR), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   STEMS=1 also writes each group of sounds on its own (WORKDIR/stem-*.wav).
   120 beats a minute, the same grid the picture is cut to: one beat = 12 frames, one bar = 2 s.
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; E = json.load(open(os.path.join(work, 'events.json'))); FS = 48000; FPS = E['fps']
S = {s['id']: s['start'] for s in E['shots']}; NF = sum(s['n'] for s in E['shots']); T = NF / FPS; N = int(T * FS); t = np.arange(N) / FS; rng = np.random.default_rng(3); MK = E['marks']
B = .5; BAR = 2.; sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1)); U = lambda sec: np.arange(int(sec * FS)) / FS; hz = lambda m: 440 * 2 ** ((m - 69) / 12)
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

# ---------------- the island ----------------
def voice(sec, f0, f1, rough, form, seed, g=1.):                                           # throat: a slow rattle through a moving mouth
    n = int(sec * FS); u = np.arange(n) / n; k = np.arange(n) / FS; f = f0 * (f1 / f0) ** u * (1 + .06 * np.sin(2 * np.pi * 7 * k) * u) * slowly(28, seed, 1 - rough * .30, 1 + rough * .30, k); p = np.cumsum(f) / FS; x = sum((((p * h + q) % 1) ** 3 - .25) for h, q in ((1, 0), (1.503, .3), (2.01, .6))) + rough * .9 * noise(n, seed) * (.3 + .7 * ((p % 1) < .35))
    X = np.zeros(n); a, b = form; m = sm(0, .4, u) * (1 - .55 * sm(.6, 1, u))
    for w, v in ((1 - m, a), (m, b)): X += w * filt(x, lambda q: sum(z * band(q, c, .33) for c, z in v) + .8 * band(q, f0 * 1.5, .8))
    return np.tanh(1.4 * X) * np.minimum(u / .06, 1) * (1 - u) ** .55 * g
MOUTH = ([(190, 1.2), (420, .5)], [(330, 1.2), (780, .9), (1500, .45), (2700, .25)])
MOUTH = ([(190, 1.2), (420, .5)], [(330, 1.2), (780, .9), (1500, .45), (2700, .25)])
at = lambda s, k=0.: S[s] / FPS + k
S = {k: v for k, v in S.items()}; BOOM = at('b2', MK['boom']); two = lambda f: [f(0), f(1)]
def bed(bus, w0, w1, shape, g, seed, a=.15, r=.15, wob=None):                        # a stretch of coloured, moving noise in stereo
    n = int((w1 - w0) * FS); k = np.arange(n) / FS; put(bus, np.vstack([shaped(seed + c, shape, n) * fade(n, a, r) * (slowly(wob, seed + 5 + c, .35, 1.3, k) if wob else 1) for c in (0, 1)]), w0, 0, g)
def boom(w, g=1., f=44, sec=3.6, seed=1):                                            # a blast: crack, body, long tail
    n = int(sec * FS); u = np.arange(n) / FS; put('fx', np.vstack([shaped(seed + c, lambda q, k: band(q, 60 + 900 * np.exp(-k * 5), 1.4) + .25 * band(q, 2600, 1.) * np.exp(-k * 14), n) * np.minimum(u / .003, 1) * np.exp(-u / (sec * .22)) for c in (0, 1)]), w, 0, 2.6 * g); put('fx', sub(f, sec), w, 0, 1.3 * g); put('fx', drum(f * 1.2, 1.4, 1.8, seed), w, 0, 1.1 * g)
def thud(w, g=1., pan=0., f=52): put('fx', drum(f, .7, .8, int(w * 97) % 911), w, pan, g); put('fx', filt(noise(int(.35 * FS), int(w * 53)), lambda q: band(q, 260, 1.1)) * np.exp(-U(.35) / .06), w, pan, .7 * g)
def hooves(w0, w1, g, rate=26, a=.3, r=.3, seed=1):                                   # a stampede: hundreds of falls and the ground under them
    q = np.random.default_rng(seed + int(w0 * 10)); n = int((w1 - w0) * rate); kit = [drum(f, .34, .7, 40 + i) for i, f in enumerate((58, 66, 74, 83, 92, 104))]; e = lambda x: min(1, (x - w0) / a, (w1 - x) / r)
    for x in np.sort(q.uniform(w0, w1, n)): put('fx', kit[q.integers(6)], x, q.uniform(-.9, .9), max(0, e(x)) * g * q.uniform(.12, .5))
    bed('fx', w0, w1, lambda f, k: band(f, 72, .8) + .10 * band(f, 600, 1.), .9 * g, seed + 70, a, r, 11)
def gyro(w0, w1, g0, g1, p0=0., p1=0., f0=1., f1=1.):                                # two-stroke engine and the chop of the blades
    n = int((w1 - w0) * FS); u = np.arange(n) / n; k = np.arange(n) / FS; f = 88 * (f0 + (f1 - f0) * sm(0, 1, u)) * slowly(5, int(w0 * 9), .97, 1.03, k); p = np.cumsum(f) / FS; x = sum((((p * h + d) % 1) ** 4 - .2) * a for h, d, a in ((1, 0, 1.), (2, .2, .7), (3.01, .5, .4), (.5, .1, .5))); x = np.tanh(1.5 * filt(x, lambda q: band(q, 190, 1.) + .7 * band(q, 700, .9) + .25 * band(q, 2400, .8))); chop = .55 + .45 * np.sin(2 * np.pi * np.cumsum(f) / FS / 6.5) ** 3; x = (x * .8 + .5 * filt(noise(n, int(w0 * 7)), lambda q: band(q, 420, 1.))) * chop * fade(n, .06, .06) * (g0 + (g1 - g0) * u); a = (p0 + (p1 - p0) * u + 1) * np.pi / 4; put('gyro', np.vstack([x * np.cos(a), x * np.sin(a)]) * 1.4, w0)
def chirp(w, f, g=.1, pan=0., n=3):
    for i in range(n): u = U(.13); put('air', np.sin(2 * np.pi * (f * u * (1 + .04 * i) + f * 1.2 * u * u)) * np.sin(np.pi * u / .13) ** 2, w + i * .17, pan, g)
def glider(w, g=.5, pan=0., f=620): put('beast', voice(.75, f, f * .62, .55, ([(900, 1.), (1900, .6)], [(1500, 1.1), (3100, .7)]), int(w * 31), g), w, pan)
def low_song(w, f=58, g=.8, pan=0., sec=3.4): u = U(sec); e = np.sin(np.pi * np.clip(u / sec, 0, 1)) ** 1.2; ph = 2 * np.pi * np.cumsum(f * (1 + .28 * np.sin(np.pi * u / sec) ** 2)) / FS; put('beast', sum(np.sin(h * ph) * a for h, a in ((1, 1.), (2, .7), (3, .5), (4, .22), (5, .16), (7, .07))) * e * .5, w, pan, g)
def grunt(w, g=.5, pan=0., f=88, sec=.8): put('beast', voice(sec, f, f * .72, .6, ([(230, 1.2), (520, .5)], [(360, 1.2), (900, .5)]), int(w * 41), g), w, pan)
def bleat(w, g=.5, pan=0., f=340, sec=.6): put('beast', voice(sec, f, f * .8, .28, ([(520, 1.), (1300, .5)], [(820, 1.2), (1900, .6)]), int(w * 43), g), w, pan)
def roar(w, sec, f, g, seed=1, pan=0.): put('beast', voice(sec, f, f * .52, 1., MOUTH, seed), w, pan, g); put('beast', voice(sec * .92, f * .62, f * .36, .9, MOUTH, seed + 1), w + .04, -pan + .2, g * .7); put('beast', filt(noise(int(sec * FS), seed + 2), lambda q: band(q, 1900, .9)) * fade(int(sec * FS), .08, sec * .6) * slowly(30, seed + 3, .2, 1.2, U(sec)[:int(sec * FS)]), w, 0, .30 * g)
def snap(w, g=1.): u = U(.25); put('fx', filt(noise(len(u), int(w * 77)), lambda f: band(f, 1700, 1.2) + .8 * band(f, 380, .8)) * np.exp(-u / .013) * 2.2, w, 0, g); put('fx', drum(84, .6, 1.6, 9), w, 0, .9 * g)
def pass_by(w, g=1., c0=1500, c1=260, sec=1.): put('fx', whoosh(sec, c0, c1, int(w * 991) % 9973, 1., .45), w - sec * .45, 0, g)

# wind, birds, water
bed('air', 0, 17, lambda f, k: band(f, 330, 1.2) + .3 * band(f, 1800, 1.2), .075, 10, 1., .4, .9); bed('air', at('e2'), at('g1'), lambda f, k: band(f, 260, 1.2) + .35 * band(f, 1500, 1.2), .085, 14, .4, .5, .7)
q = np.random.default_rng(4); [chirp(w, q.uniform(1700, 3600), .030 * q.uniform(.4, 1.), q.uniform(-.8, .8), int(q.integers(2, 6))) for w in np.sort(q.uniform(.4, 16, 26))]
bed('air', at('a3'), at('a4'), lambda f, k: band(f, 700, 1.2) + .4 * band(f, 3200, 1.), .13, 18, .08, .1, 3.); bed('air', at('f2'), at('g1'), lambda f, k: band(f, 500, 1.3) * (.6 + .4 * np.sin(k * 1.3)), .12, 22, .6, .8)
# the machine, shot by shot
for s, g0, g1, p0, p1, f0, f1 in (('a1', .15, .34, .5, .0, 1.05, 1.0), ('a2', .62, .55, .0, .1, 1., 1.), ('a3', .55, .28, -.2, .3, 1.1, .98), ('a4', .30, .03, -.1, .4, 1.02, .92), ('b2', .16, .10, -.6, -.6, .9, .9), ('b3', .42, .72, 0, 0, .92, 1.16), ('c1', .30, .36, .2, -.4, 1.1, 1.15), ('c3', .22, .26, .1, .3, 1.1, 1.1), ('c6', .75, .80, .3, .3, 1.15, 1.3), ('c8', .10, .55, -.9, .9, 1.3, 1.05), ('d1', .34, .42, .4, .6, .95, .75), ('e1', .34, .44, .1, .2, 1.15, 1.22), ('e2', .36, .22, -.4, 0, 1.1, 1.), ('f2', .22, .10, .5, .5, .95, .95)): n_ = next(x['n'] for x in E['shots'] if x['id'] == s) / FPS; gyro(at(s), at(s) + n_, g0, g1, p0, p1, f0, f1)
pass_by(at('a1', .75), 1.0, 900, 240, 1.2); pass_by(at('a3', .5), .8); pass_by(at('a3', 1.7), .9); pass_by(at('a3', 2.9), .8)
glider(at('a1', 3.4), .16, .4); glider(at('a2', .7), .42, .5); glider(at('a2', 1.6), .30, .3, 700); low_song(at('a3', .5), 52, .55, -.3); low_song(at('a3', 2.0), 66, .50, .4, 3.); grunt(at('a4', .5), .32, -.6, 78, 1.1); grunt(at('a4', 2.3), .26, .6, 92); bleat(at('a4', 1.1), .22, .1); bleat(at('a4', 3.0), .20, -.2, 380, .4)
[thud(at('a4', x), .10, .2, 88) for x in np.arange(.1, 3.8, .23)]
# it wakes
def heart(w, g): u = U(.45); d = lambda f: np.sin(2 * np.pi * (f * u + 1.3 * (1 - np.exp(-u / .02)))) * np.exp(-u / .07); put('heart', filt(d(52), low(170)), w, 0, g); put('heart', filt(d(44), low(150)), w + .18, 0, g * .7)
heart(at('b1', .3), .8); heart(at('b1', 1.15), .9); heart(at('b1', 1.95), 1.0); put('beast', voice(1.1, 52, 44, .4, ([(150, 1.4), (300, .5)], [(180, 1.3), (380, .4)]), 7), at('b1', .5), 0, .35); put('drum', sub(30, 3.2, .3), at('b1', 1.0), 0, .8)
boom(BOOM, 1.5, 38, 6.0, 30); boom(BOOM + .32, .7, 52, 3.0, 33); boom(at('b2', 2.35), 1.0, 42, 3.2, 36); pass_by(at('b2', 2.4), 2.4, 2200, 90, 1.9); put('fx', np.vstack([shaped(38 + c, lambda f, k: band(f, 150, 1.) + .4 * band(f, 900, 1.2), int(3 * FS)) * slowly(26, 39 + c, 0, 1.4, U(3.)) ** 2 * np.exp(-U(3.) / 1.1) for c in (0, 1)]), BOOM + .1, 0, 1.0)
grunt(at('b2', 1.4), .5, -.5, 120, .7); grunt(at('b2', 1.8), .45, .5, 104, .8); grunt(at('b2', 2.7), .5, 0, 132, .7)
VO = np.interp(t, [0, BOOM, BOOM + .1, at('b2', 4), at('b3', 1), at('c4'), at('c4', 2), at('c5'), at('d1'), at('d1', .6), at('d1', 2.3), at('d3'), at('e1'), at('e1', 3.9), at('e2', .3), at('f1'), at('g1'), at('g1', .4), T], [0, 0, 1, .8, .42, .45, .8, .35, .35, .12, .3, .75, 1.0, 1.5, .10, .02, .02, .45, .45])
for c in (0, 1): BUS.setdefault('fx', np.zeros((2, N + 6 * FS)))[c, :N] += (filt(noise(N, 50 + c), lambda f: band(f, 46, .9) + .35 * band(f, 130, .8)) * slowly(6, 52 + c, .45, 1.35, t) + .10 * filt(noise(N, 54 + c), lambda f: band(f, 700, 1.4)) * slowly(3, 56 + c, .2, 1.2, t)) * VO * .22
for w, f in ((at('b3', .14), 1180), (at('b3', 1.93), 1480)): put('radio', np.sin(2 * np.pi * f * U(.09)) * fade(int(.09 * FS), .004, .02), w, 0, .10); put('radio', filt(noise(int(1.45 * FS), int(f)), lambda q: band(q, 1700, .5)) * fade(int(1.45 * FS), .01, .03) * slowly(14, int(f), .1, 1., U(1.45)[:int(1.45 * FS)]), w + .08, 0, .10)
# the run
hooves(at('b3', 2.4), at('c4'), .85, 26, 1.0, .25); hooves(at('c2'), at('c3'), 1.0, 30, .1, .1, 5); hooves(at('c5'), at('c6'), .7, 24, .05, .1, 7); hooves(at('e1'), at('e2'), .75, 28, .1, .2, 9); hooves(at('e2'), at('f1'), .55, 26, .05, 1.4, 11)
[grunt(w, .42, p, f, .7) for w, p, f in ((at('c1', .4), -.5, 110), (at('c1', 1.5), .5, 96), (at('c1', 2.8), -.2, 124), (at('c2', .9), .2, 100), (at('c3', 1.4), .4, 130), (at('c5', .5), .6, 118), (at('e1', .8), -.4, 112), (at('e1', 2.6), .4, 126))]; bleat(at('c1', 2.1), .34, 0); pass_by(at('c2', 1.0), 1.6, 700, 120, .7); pass_by(at('c2', 1.45), 1.7, 600, 110, .6); pass_by(at('c2', 2.0), 1.8, 700, 110, .6)
for i, w in enumerate(MK['bombs']): put('fx', whoosh(.9, 2600, 420, 60 + i, .5, .92), at('c3', w) - .84, .6 * (-1) ** i, 1.1); boom(at('c3', w), .75 + .1 * (i % 2), 48 + 3 * i, 2.4, 64 + i)
# Maw
[thud(at('c4', w), g, 0, 38) or put('fx', sub(36, 1.4), at('c4', w), 0, .55 * g) for w, g in ((.16, .8), (.91, 1.1), (1.66, 1.4), (2.36, 1.3))]; put('beast', voice(2.2, 34, 27, .8, ([(110, 1.4), (240, .5)], [(150, 1.3), (320, .6)]), 81), at('c4', .3), .1, .65); ROAR = at('c4', MK['roar']); put('beast', whoosh(.7, 300, 1300, 83, 1., .9), ROAR - .66, 0, .9); roar(ROAR, 2.25, 104, 1.75, 90); boom(ROAR + .02, .45, 40, 2.6, 93)
[thud(at(s, w), g, p, 46) for s, g, p, n in (('c5', .95, -.3, 7), ('c6', 1.0, 0, 6), ('c7', 1.0, 0, 5), ('c8', .7, -.3, 6)) for w in np.arange(.12, n * .45, .45) if w < next(x['n'] for x in E['shots'] if x['id'] == s) / FPS]
roar(at('c5', .9), 1.1, 122, .85, 100, -.2); roar(at('c6', .75), .85, 140, 1.0, 104); snap(at('c6', MK['snap']), 1.5); roar(at('c6', 1.85), .65, 118, .8, 108); [bleat(at('c7', w), .55, 0, f, .45) for w, f in ((.25, 400), (.85, 440), (1.4, 470))]; put('beast', voice(1.7, 62, 92, .9, MOUTH, 112), at('c7', .25), 0, .75); hooves(at('c7'), at('d1'), .30, 16, .1, .2, 13)
pass_by(at('c8', MK['pass'] - .05), 2.6, 1900, 180, 1.1); snap(at('c8', 1.36), .8); roar(at('c8', 1.5), .95, 150, .9, 116); put('fx', whoosh(2.4, 5200, 3000, 119, .7, .5), at('c8', .1), 0, .35)
# the leap
LEAP = at('d1', MK['leap']); BITE = at('d1', MK['bite']); thud(at('d1', .06), 1., 0, 42); thud(LEAP - .04, 1.5, 0, 38); put('fx', whoosh(2.1, 160, 70, 121, .9, .25), LEAP, 0, 2.4); put('beast', voice(1.75, 58, 34, 1., MOUTH, 123), LEAP + .15, 0, .80); snap(BITE, 1.7); put('fx', sub(46, 1.8), BITE, 0, .8); pass_by(at('d1', 2.75), 1.6, 800, 150, .8)
# the bull
[thud(at('d2', w), .8 + w * .5, .5, 58) for w in (.1, .27, .42, .56, .69, .81, .91)]; grunt(at('d2', .35), .8, .3, 92, .65); HIT = at('d2', MK['hit']); boom(HIT, 1.35, 44, 3.0, 130); snap(HIT, 1.2); roar(HIT + .05, 1.5, 168, 1.15, 134, -.3); [thud(HIT + w, g, -.2, 40) for w, g in ((.95, .9), (1.35, 1.3), (1.6, .8))]; grunt(at('d2', 2.3), .75, .3, 74, 1.1)
# the stand-off
bed('fx', at('d3'), at('e1'), lambda f, k: band(f, 170, 1.) + .25 * band(f, 1100, 1.), .55, 140, .1, .2, 9); q = np.random.default_rng(6); [put('fx', filt(drum(q.uniform(70, 130), .3, .3, i), low(700)), w, q.uniform(-.8, .8), .30 * q.random()) for i, w in enumerate(q.uniform(at('d3'), at('e1'), 40))]
roar(at('d3', .38), 1.45, 96, 1.25, 142, -.5); put('beast', voice(1.1, 70, 82, .8, ([(200, 1.2), (480, .6)], [(300, 1.3), (760, .6)]), 146), at('d3', 1.5), .6, 1.1); STR = at('d3', MK['strike']); put('fx', whoosh(1.1, 3000, 380, 148, .5, .94), STR - 1.04, 0, 1.6); boom(STR, 1.5, 38, 3.2, 150)
bed('fx', at('e1') - .3, at('e2') + .3, lambda f, k: band(f, 95 + 30 * k, 1.1) + .30 * band(f, 700, 1.2), .95, 156, .5, .3, 8); [boom(at('e1', w), .55, 50, 1.8, 158 + i) for i, w in enumerate((1.05, 1.95, 2.85))]; put('fx', whoosh(2.0, 130, 2600, 163, 1.2, .95), at('e2') - 1.7, 0, 1.6)
glider(at('e2', .9), .30, .3); glider(at('e2', 2.0), .26, -.3, 560); grunt(at('f1', .6), .30, -.3, 70, 1.3); bleat(at('f1', 1.5), .36, .4, 360, .5); bleat(at('f1', 2.5), .30, .3, 330, .5); put('beast', voice(1.5, 58, 50, .25, ([(170, 1.4), (330, .5)], [(200, 1.3), (420, .5)]), 166), at('f1', 2.7), -.2, .55); glider(at('f2', .8), .28, -.3); glider(at('f2', 1.7), .22, .3, 700)

# ---------------- score ----------------
b_ = lambda sec, beat=0: sec + beat * B
hum = lambda: rng.normal(0, .005)
def chord(ms, w, beats, g=.1, bright=2200, atk=.25, rel=.5): [put('str', section(m, beats * B, bright, atk, rel), w - atk * .25, (i / max(1, len(ms) - 1) - .5) * 1.0, g) for i, m in enumerate(ms)]
def voices(ms, w, beats, g=.1, atk=.7, bright=1.): [put('choir', choir(m, beats * B, atk, 1.4, bright), w, (i / max(1, len(ms) - 1) - .5) * .9, g) for i, m in enumerate(ms)]
def horns(line, w, g=.12, power=.55):
    x = 0
    for m, d in line: m and put('brass', brass(m, d * B * .96, power), w + x * B + hum(), -.2, g); x += d
def osti(pat, w, beats, g=.1, step=.25, bright=2600): [put('spic', spic(pat[i % len(pat)], bright), w + i * step * B + hum() * .5, .25 * (-1) ** i, g * (1.25 if i % 4 == 0 else .85)) for i in range(int(round(beats / step)))]
def harps(ms, w, step=.5, g=.09): [put('harp', harp(m, 2.), w + i * step * B + hum(), .5 * np.sin(i * 1.7), g) for i, m in enumerate(ms)]
def hit(w, g=1., f=54): put('drum', drum(f, 1.5, 1., 3), w, 0, g); put('drum', drum(f * 1.5, .8, 1.2, 4), w + .004, .3, g * .5)
shimmer = lambda w, g, sec=4.: put('drum', np.vstack([shaped(190 + c, lambda f, q: band(f, 6500, .8) + .5 * band(f, 3000, .6), int(sec * FS)) * np.exp(-U(sec) / (sec * .27)) for c in (0, 1)]), w, 0, g)
swell = lambda w, sec, g: put('drum', np.vstack([shaped(196 + c, lambda f, q: band(f, 5200, 1.), int(sec * FS)) * (np.arange(int(sec * FS)) / FS / sec) ** 3 for c in (0, 1)]), w - sec, 0, g)
# 0-17: morning. E with a raised fourth: E B A# F#, the call of the herd
CALL = [(64, 1.5), (71, 1.5), (70, 1), (66, 2)]; put('drum', sub(41, 3), .05, 0, .6)
chord([28, 40, 47, 52], 0, 10, .085, 1100, 1.4, .8); chord([59, 64, 66], 1, 8, .045, 1900, 2., .8); harps([64, 71, 76, 78, 76, 71, 70, 66] * 2, 1., .5, .075); horns(CALL, 2., .11, .4)
osti([52, 59, 64, 59, 66, 59, 64, 71], 5, 6, .075); osti([40, 40, 47, 40], 5, 6, .11, .5, 1400); chord([40, 47, 56, 59, 66], 5, 3, .085, 2300, .2); chord([42, 49, 58, 61, 66], 6.5, 3, .09, 2500, .2); [put('drum', drum(66, .8, .8, i), 5 + i * .25, .2 * (-1) ** i, (.42, .16, .30, .2)[i % 4]) for i in range(12)]; swell(8, 1.6, .16)
hit(8, .9, 48); shimmer(8, .34)
for ms, w, d in (([28, 40, 52, 59, 64, 68, 71], 8, 4), ([30, 42, 54, 58, 61, 66, 73], 10, 3), ([33, 45, 52, 57, 61, 64, 71], 11.5, 3)): chord(ms, w, d, .095, 2700, .2, .7); voices([m + 12 if m < 62 else m for m in ms[3:]], w, d, .075, .35); osti([ms[3], ms[4], ms[5], ms[4]], w, d, .045)
horns([(71, 1.5), (76, 1.5), (75, 1), (73, 2), (70, 1), (71, 3)], 8, .17, .85); [put('drum', drum(60, .9, .9, i), 8 + i * .5, 0, .5 if i % 2 == 0 else .28) for i in range(10)]
chord([37, 49, 56, 61, 64], 13, 4, .075, 1700, .5, .9); chord([33, 45, 52, 57, 64], 15, 3.4, .065, 1500, .5, .9); harps([73, 76, 80, 83, 80, 76, 73, 71, 69, 73, 76, 81, 76, 73], 13, .5, .11); [put('glass', glass(m, 2.4), 13 + q, .3, .10) for q, m in ((.0, 80), (.75, 83), (1.5, 82), (2.5, 78))]
# 17-19.5: held breath
put('str', np.vstack([filt(noise(int(3.2 * FS), 180 + c), lambda f: band(f, 82, .05) + .5 * band(f, 123, .04)) * fade(int(3.2 * FS), .5, .1) for c in (0, 1)]), 17.1, 0, 1.6); [put('str', section(m, 3.0, 3600, 2.2, .05), 17.2, p, .030) for m, p in ((82, -.4), (83, .4))]
# the mountain
swell(BOOM, .7, .3); put('brass', braam(28, 3.0), BOOM, 0, .60); hit(BOOM, 1.2, 40); chord([28, 40, 41, 52], BOOM + .1, 5, .11, 1600, .1, .6); voices([64, 65, 71, 76], BOOM + .4, 5, .075, 1.); put('brass', braam(29, 1.9), at('b2', 2.35), 0, .42)
osti([40, 40, 41, 40], 23.5, 4, .15, .5, 1500); [put('drum', drum(58, .7, .8, i), 23.5 + i * .25, 0, .22 + .03 * i) for i in range(14)]; chord([52, 59, 64], 23.5, 4, .06, 1500, .3); chord([48, 55, 60, 64], 25.5, 3, .085, 2200, .2); horns([(64, 1), (71, 2)], 25.5, .16, .7); swell(27, 1.2, .3); osti([52, 53, 55, 57, 59, 60, 62, 63], 26, 2, .14)
# the run, E minor
def run(w0, beats, roots, lift=1., half=False, top=(0, 3, 7, 8)):
    for k in range(beats):
        r = roots[(k // 2) % len(roots)]; w = w0 + k * B; up = lift * (.8 + .25 * k / beats)
        for j, (m, g) in enumerate(((r, 1.2), (r, .7), (r + 12, .95), (r, .75))): put('spic', spic(m, 1500, .15), w + j * B / 4 + hum() * .3, 0, .30 * g * up); put('spic', spic(r + 24 + top[(j + k) % 4], 3000, .12), w + j * B / 4 + hum() * .3, .5 * (-1) ** j, .115 * g * up)
        for j, g in enumerate((1., .30, .55, .42) if k % 2 == 0 else (.7, .35, .8, .6)): put('drum', drum(64 + 8 * (j % 2), .7, .9, j + k), w + j * B / 4 + hum() * .3, .3 * (-1) ** j, .50 * g * up)
        put('drum', drum(46, 1.2, 1., 20), w, 0, .6 * up) if k % 2 == 0 else put('drum', filt(noise(int(.3 * FS), k), lambda f: band(f, 1700, 1.2)) * np.exp(-U(.3) / .05), w, 0, .6 * up)
        if k % 4 == 0: chord([r + 24, r + 31, r + 36], w, min(3, beats - k), .08 * up, 3000, .05, .3)
hit(27, 1., 46); shimmer(27, .3); put('brass', braam(28, 1.6), 27, 0, .34); run(27, 21, [40, 40, 36, 38, 40, 40, 43, 38, 36, 38, 40]); horns([(64, 1.5), (71, 1.5), (70, 1), (66, 2), (67, 1), (71, 1), (74, 2)], 28, .16, 1.); horns([(76, 1.5), (74, .5), (71, 2), (72, 1), (74, 1), (66, 1)], 33.5, .17, 1.1); put('brass', braam(36, 1.0), 33.5, 0, .30)
# Maw: the floor drops out
put('drum', sub(33, 4, .3), 37.5, 0, .8); chord([28, 34, 40], 37.5, 5, .13, 600, .5, .2); [put('str', section(76 + k, 2.5, 3800, 2.3, .04), 37.6, (k - 1) * .5, .030) for k in range(3)]; swell(ROAR, 1.2, .35); put('brass', braam(22, 2.3), ROAR, 0, .75); hit(ROAR, 1.2, 38); [hit(41.5 + i * .25, .35 + .15 * i, 50) for i in range(4)]
hit(42.5, 1., 44); run(42.5, 20, [40, 40, 41, 40, 43, 41, 40, 46, 45, 47], 1.1, top=(0, 1, 7, 8)); [put('brass', braam(m, 1.), w, 0, .38) for w, m in ((42.5, 28), (45.5, 29), (48, 31), (50, 34))]; horns([(64, 1), (65, 1), (64, 1), (70, 1), (71, 2)], 43, .17, 1.2); [put('str', section((76, 77, 79, 82, 83)[k], .46, 4200, .04, .08), 50 + k * .5, 0, .10) for k in range(5)]
# the leap: the air goes still
hit(52.5, .9); swell(LEAP, .4, .3); A = LEAP + .05; LEN = (BITE - A) / B; voices([64, 71, 76, 78, 83, 88], A, LEN, .13, .3, 1.2); chord([40, 52, 59, 66, 76, 83], A, LEN, .07, 3200, .25, .4); harps([76, 78, 83, 88], A + .3, .7, .15); hit(BITE, 1., 46); put('brass', braam(28, 1.2), BITE, 0, .40); [hit(54.75 + i * .25, .5 + .1 * i, 60) for i in range(3)]
# the bull
osti([40, 40, 41, 43], 55.5, 2, .26, .25, 1700); swell(HIT, .9, .4); hit(HIT, 1.4, 38); put('brass', braam(24, 2.4), HIT, 0, .60); shimmer(HIT, .5); voices([60, 64, 67, 72, 76], HIT, 4, .10, .15); horns([(64, 1.5), (71, 1.5), (70, 1), (66, 1)], HIT + .5, .20, 1.3)
# fire between them
put('drum', sub(32, 4, .3), 59, 0, .8); chord([28, 35, 41], 59, 5, .13, 700, .2, .1); [put('drum', drum(48, 1., 1., i), w, 0, .55 + .05 * i) for i, w in enumerate((59, 59.5, 60, 60.5, 60.75, 61, 61.25, 61.375, 61.5))]; [put('str', section(71 + k * 1, 2.4, 4000, 2.2, .04), 59.2, (k - 1.5) * .4, .034) for k in range(4)]; hit(STR, 1.3, 40); put('brass', braam(29, 1.4), STR, 0, .5); swell(62.5, .8, .4)
# the canyon: everything
hit(62.5, 1.2, 42); run(62.5, 8, [40, 43, 45, 47], 1.25); [voices([m, m + 7, m + 12, m + 15], 62.5 + i, 2, .10, .12) for i, m in enumerate((64, 67, 69, 71))]; horns([(64, 1.5), (71, 1.5), (70, 1), (71, 1), (74, 1), (75, 2)], 62.5, .22, 1.4); u = U(4.0); put('drum', sum(np.sin(2 * np.pi * np.cumsum(110 * 2 ** ((u / 4 + k) % 5)) / FS) * np.sin(np.pi * ((u / 4 + k) % 5) / 5) ** 2 for k in range(5)) * (u / 4) ** 2, 62.5, 0, .22); swell(66.5, 1.8, .5)
# out into the light, E major
hit(66.5, 1.2, 44); put('drum', sub(41, 4, .3), 66.5, 0, 1.); shimmer(66.5, .6, 5.)
for ms, w, d in (([28, 40, 52, 59, 64, 68, 71, 76], 66.5, 4), ([30, 42, 54, 58, 61, 66, 73, 78], 68.5, 3)): chord(ms, w, d, .115, 3000, .12, .8); voices([m + 12 if m < 62 else m for m in ms[3:]], w, d, .095, .2); [put('brass', brass(m, d * B, .7), w, .15 * k, .09) for k, m in enumerate(ms[2:5])]
horns([(71, 1.5), (76, 1.5), (75, 1), (73, 2), (78, 1)], 66.5, .22, 1.1); [put('drum', drum(62, .9, .9, i), 66.5 + i * .5, 0, .5 if i % 2 == 0 else .28) for i in range(7)]
chord([33, 45, 52, 57, 61], 70, 4, .075, 1500, .5, 1.); chord([37, 49, 56, 59, 64], 72, 5, .075, 1500, .5, 1.); harps([69, 73, 76, 80, 76, 73, 71, 68, 64, 68, 71, 75, 76, 80, 83], 70, .5, .12); [put('glass', glass(m), 70 + q, .2, .11) for q, m in ((.0, 76), (1.5, 83), (2.75, 82), (3.5, 78))]
swell(76.5, 1.8, .4); chord([33, 45, 57, 61, 64, 71], 74.5, 2, .10, 2300, .4, .6); chord([35, 47, 59, 63, 66, 73], 75.5, 2, .11, 2700, .2, .5); hit(76.5, 1.3, 42); put('drum', sub(41, 5, .3), 76.5, 0, 1.1); shimmer(76.5, .6, 5.)
for ms, w, d in (([28, 40, 52, 59, 64, 68, 71, 76, 80], 76.5, 5), ([28, 40, 54, 58, 64, 66, 73], 79, 1.5), ([28, 40, 52, 59, 64, 68, 71], 79.75, 1.2)): chord(ms, w, d, .11, 2900, .15, 1.0); voices([m + 12 if m < 62 else m for m in ms[3:]], w, d, .09, .25); [put('brass', brass(m, d * B, .7), w, .15 * k, .085) for k, m in enumerate(ms[2:5])]
horns([(71, 1.5), (76, 1.5), (75, 1), (73, 1), (70, 1.0), (71, 2)], 76.5, .22, 1.); harps([76, 80, 83, 88, 83, 80, 78, 82, 85, 78], 76.5, .5, .10)
# one more thing
w = at('g1'); put('str', np.vstack([filt(noise(int(1.7 * FS), 200 + c), lambda f: band(f, 55, .1)) * fade(int(1.7 * FS), .5, .02) for c in (0, 1)]), w, 0, 1.5); heart(w + .35, .9); heart(w + 1.15, 1.1); EYE = at('g1', MK['eye']); put('beast', voice(1.5, 33, 27, .8, ([(110, 1.4), (240, .5)], [(150, 1.3), (320, .6)]), 210), w + .1, 0, .6); put('beast', voice(.86, 78, 118, 1., MOUTH, 212), EYE, 0, 1.7); put('drum', sub(36, 2.), EYE, 0, .8); put('brass', braam(22, 1.0), EYE, 0, .55); CUT = at('g1', 2.62)

# ---------------- mix ----------------
def hall(sec, bright, seed): n = int(sec * FS); u = np.arange(n) / FS; return np.vstack([filt(noise(n, seed + c) * np.exp(-u * 6.9 / sec) * np.minimum(u / .018, 1), lambda f: low(bright, 1)(f) * high(140, 2)(f)) for c in (0, 1)]) / np.sqrt(FS * sec / 14)
def conv(x, h): n = 1 << int(np.ceil(np.log2(x.shape[1] + h.shape[1]))); return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:, :x.shape[1]]
R1, R2 = hall(3.4, 4200, 300), hall(5.0, 1500, 310)
G = {'air': (.9, .15, 0), 'fx': (.50, .10, .12), 'gyro': (.20, .03, 0), 'radio': (.9, .1, 0), 'beast': (.66, .14, .22), 'heart': (.85, 0, .05), 'str': (1.8, .65, 0), 'spic': (1.5, .35, 0), 'brass': (1.2, .46, 0), 'choir': (1.9, 1.0, 0), 'harp': (2.1, 1.0, 0), 'glass': (1.6, .5, .8), 'drum': (.42, .10, .04)}
GROUP = {'air': 'island', 'fx': 'island', 'gyro': 'island', 'radio': 'island', 'beast': 'beasts', 'heart': 'beasts', 'drum': 'drums'}
mix = np.zeros((2, N)); ST = {}
hole = lambda a, b, d, r=.12: 1 - d * sm(a - r, a, t) * (1 - sm(b - .03, b, t)); breath = hole(16.9, BOOM, .55, .8) * hole(ROAR - .32, ROAR, .85) * hole(HIT - .10, HIT, .7, .06) * hole(LEAP + .1, BITE - .02, .35, .3)   # a short hush before each big moment
end = 1 - sm(CUT, CUT + .012, t)
for k, (d, r1, r2) in G.items():
    x = BUS.get(k); 
    if x is None: continue
    y = d * x + (r1 * conv(x, R1) if r1 else 0) + (r2 * conv(x, R2) if r2 else 0); y = y[:, :N]
    y = y * (breath if k not in ('heart', 'str', 'choir', 'beast') else 1) * end; y[:, int((CUT + .012) * FS):] = 0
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
