"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     writes WORKDIR/sound.wav (48 kHz, 24 bit)
   96 beats a minute: one beat = 15 frames, one bar = 2.5 seconds, and every cut of the film falls on a bar.
   One tune: a piano alone in G, the orchestra in G, E minor for the storm, one bare piano for the winter, everybody in A for the blossom, the piano again.
   The strings, brass, choir, drums, rooms and final mix come from the films Slipstream and Where the River Falls; piano, plucked strings, weather, effects and the score are new.
"""
import sys, json, wave, os, time, tempfile
import numpy as np
T0 = time.time(); work = sys.argv[1]; FS = 48000; FPS = 24; T = 120.; N = int(T * FS); B = .625; BAR = 2.5
sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1)); U = lambda sec: np.arange(int(sec * FS)) / FS; hz = lambda m: 440 * 2 ** ((m - 69) / 12)
BUS = {}; DISK = tempfile.TemporaryDirectory(dir=work, ignore_cleanup_errors=True)
blank = lambda name: np.memmap(os.path.join(DISK.name, name), 'f4', 'w+', shape=(2, N + 6 * FS))          # the tracks live on disk: two minutes of eighteen of them would not fit beside the renderer
def put(bus, x, when, pan=0., g=1.):
    b = BUS[bus] if bus in BUS else BUS.setdefault(bus, blank(bus)); i = int(round(when * FS)); x = np.atleast_2d(x); x = np.vstack([x, x]) if len(x) == 1 else x; j = max(0, -i); n = min(x.shape[1], b.shape[1] - i); a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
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
def boom(sec=6., seed=1): u = U(sec); return np.vstack([np.tanh(2.6 * np.sin(2 * np.pi * (27 * u + 9 * (1 - np.exp(-u / .22)))) * np.exp(-u / 1.5)) * 1.1 + filt(noise(len(u), seed + c), lambda f: band(f, 160, 1.6)) * np.exp(-u / .7) * 2.2 + filt(noise(len(u), seed + 9 + c), lambda f: high(1800, 1)(f)) * np.exp(-u / .35) * .35 for c in (0, 1)]) * np.minimum(u / .002, 1)
def swell(sec, seed): n = int(sec * FS); u = np.arange(n) / n; return np.vstack([shaped(seed + c, lambda f, k: band(f, 300 * 14 ** np.clip(k * FS / n, 0, 1), 1.3), n) for c in (0, 1)]) * u ** 3.2
def crash(seed, sec=3.5): u = U(sec); return np.vstack([filt(noise(len(u), seed + c), lambda f: high(2600, 1)(f) * low(12000, 1)(f)) for c in (0, 1)]) * np.exp(-u / .8) * np.minimum(u / .002, 1) * .5

def chord(bus, inst, ms, when, sec, g=1., **k):
    for i, m in enumerate(ms): put(bus, inst(m, sec, **k), when, (i / max(1, len(ms) - 1) - .5) * .5, g / np.sqrt(len(ms)))
def tune(bus, inst, notes, when, g=1., pan=0., **k):       # notes: (beats, midi number or None)
    for b, m in notes:
        if m: put(bus, inst(m, b * B * .98, **k), when, pan, g)
        when += b * B
def chirp(pts, sec, g=1.): u = U(sec); f = np.interp(u, [p[0] for p in pts], [p[1] for p in pts]); p = 2 * np.pi * np.cumsum(f) / FS; return g * (np.sin(p + .9 * np.sin(2 * p)) * .6 + .25 * np.sin(3.01 * p) + .15 * np.sin(p * .5)) * fade(len(u), .008, .05) * (1 + .25 * np.sin(2 * np.pi * 34 * u))
def flute(m, sec, atk=.09, rel=.25): u = U(sec + rel); f = hz(m); v = 1 + .006 * np.sin(2 * np.pi * 5.2 * u) * np.clip(u - .25, 0, 1); p = 2 * np.pi * np.cumsum(f * v) / FS; e = np.minimum(u / atk, 1) * np.clip((sec + rel - u) / rel, 0, 1) ** 1.4; return ((np.sin(p) + .28 * np.sin(2 * p) + .10 * np.sin(3 * p)) * .5 + .10 * filt(noise(len(u), m), lambda q: band(q, f * 2, .35))) * e
def chug(when, sec, ms, g0, g1, bright=2400, bus='str'):          # running short bows, sixteenths
    n = int(round(sec / (B / 4)))
    for i in range(n): put(bus, spic(ms[i % len(ms)], bright, .14), when + i * B / 4, .4 * np.sin(i * 1.3), (g0 + (g1 - g0) * i / n) * (1.3 if i % 4 == 0 else .8))
def beat(when, pat, g=1., f0=56):
    for i, c in enumerate(pat):
        if c != '.': put('drum', drum(f0 + (i % 3) * 6, 1.2, .7, i), when + i * B / 4, .35 * np.sin(i * 2.1), g * {'x': .6, 'X': 1., 'o': .32}[c])
def piano(m, sec=3.2, v=.7):                                                             # struck strings: three a little apart, partials stretched by stiffness, a felt hammer
    key = ('pn', m, round(sec, 2), round(v, 1))
    if key not in memo:
        u = U(sec + .25); f = hz(m); r = np.random.default_rng(m); x = np.zeros((2, len(u))); st = .00011 * 2 ** ((m - 60) / 9)
        for h in range(1, int(min(22, 11000 / f)) + 1):
            fh = f * h * np.sqrt(1 + st * h * h); a = abs(np.sin(np.pi * h / 8.2)) / h ** (1.15 + .5 * (1 - v)) * np.exp(-h * f / (900 + 5200 * v)); d = (.55 + .22 * h) * (f / 260) ** .55
            for c, s in ((0, -.35), (0, .4), (1, -.2), (1, .5)): x[c] += a * np.sin(2 * np.pi * fh * 2 ** (s / 1200) * u + r.random() * .6) * (.72 * np.exp(-u * d * 1.9) + .28 * np.exp(-u * d * .45))
        memo[key] = ((x * .62 + filt(noise(len(u), m), lambda q: band(q, 420 + 2 * f, .9)) * np.exp(-u / .011) * .16 * v) * np.minimum(u / .0018, 1) * np.clip((sec + .25 - u) / .25, 0, 1)).astype('f4')
    return memo[key]
def pizz(m, g=1.): u = U(.6); f = hz(m); return sum(np.sin(2 * np.pi * f * h * u) * np.exp(-u * (9 + 5 * h) * (f / 300) ** .3) / h ** 1.1 for h in range(1, 10)) * np.minimum(u / .0015, 1) * .6 + filt(noise(len(u), m), lambda q: band(q, 900, .8)) * np.exp(-u / .008) * .2
def key(bus, notes, when, g=1., pan=0., inst=piano, ped=2.4):                             # a line of notes left to ring: (beats, midi or tuple or None)
    for b, m in notes:
        for j, q in enumerate(m if isinstance(m, tuple) else (m,) if m else ()): put(bus, inst(q, max(b * B, ped)), when + .012 * j, pan + (q - 66) * .012, g * (1. if j == 0 else .8))
        when += b * B
def arp(bus, inst, ms, when, long, g0, g1=None, div=2, **k):
    n = int(round(long / (B / div)))
    for i in range(n): put(bus, inst(ms[i % len(ms)], **k), when + i * B / div, .55 * np.sin(i * 1.7), (g0 + ((g1 or g0) - g0) * i / n) * (1.2 if i % div == 0 else .85))

# ---------------- weather and small things ----------------
def bed(t0, t1, pts, seed, g=1.):                                                         # moving air: (second, loudness, pitch)
    n = int((t1 - t0) * FS); u = np.arange(n) / FS; a = np.interp(u + t0, [p[0] for p in pts], [p[1] for p in pts]); hzs = [p[0] for p in pts], [p[2] for p in pts]
    for c in (0, 1): put('air', shaped(seed + c, lambda f, k: band(f, np.interp(k + t0, *hzs) * (1 + .25 * np.sin(k * 1.3 + c)), .75) + .28 * band(f, 3.2 * np.interp(k + t0, *hzs), .9), n) * a * slowly(.9, seed + 5 + c, .55, 1.15, u) * fade(n, .3, .3) * g, t0, (-.8, .8)[c])
def rustle(t0, t1, pts, seed, c0=4200):                                                   # leaves: thousands of small dry ticks, heard as a hiss that breathes
    n = int((t1 - t0) * FS); u = np.arange(n) / FS; a = np.interp(u + t0, [p[0] for p in pts], [p[1] for p in pts])
    for c in (0, 1): z = noise(n, seed + c); z = z * (np.abs(noise(n, seed + 20 + c)) > 1.4); put('leaf', filt(z, lambda f: band(f, c0, .9)) * a * slowly(2.6, seed + 9 + c, .25, 1.2, u) * fade(n, .2, .3), t0, (-.7, .7)[c])
def bird(kind, seed):
    r = np.random.default_rng(seed); k = r.uniform(.9, 1.12)
    if kind == 0: return chirp([(0, 3100 * k), (.07, 4200 * k), (.16, 3500 * k), (.26, 3900 * k)], .28)
    if kind == 1: return np.concatenate([np.pad(chirp([(0, 4300 * k * 1.02 ** i), (.045, 3300 * k)], .05), (0, 1900)) for i in range(7)])
    return np.concatenate([np.pad(chirp([(0, f * k), (.13, f * k * 1.03)], .14), (0, 1500)) for f in (2600, 3300, 2950, 2300)])
def plink(f0, f1, sec=.5): u = U(sec); f = f0 + (f1 - f0) * (1 - np.exp(-u / .03)); return np.sin(2 * np.pi * np.cumsum(f) / FS) * np.exp(-u / .07) * np.minimum(u / .001, 1)
def snap(seed): u = U(.12); return filt(noise(len(u), seed), lambda f: band(f, 2600, .9) + .6 * band(f, 700, .6)) * np.exp(-u / .006) * 2 + np.sin(2 * np.pi * 520 * u) * np.exp(-u / .016) * .7
def thud(f0, g, seed): u = U(.7); return (np.sin(2 * np.pi * (f0 * u + 1.6 * (1 - np.exp(-u / .02)))) * np.exp(-u / .10) + filt(noise(len(u), seed), lambda f: band(f, 330, 1.2) + .35 * band(f, 2400, 1.)) * np.exp(-u / .035) * 1.3) * g
def crumbs(sec, rate, seed, lo=1200, hi=5200):                                            # soil and grit: many tiny knocks
    r = np.random.default_rng(seed); x = np.zeros((2, int(sec * FS) + 2000))
    for _ in range(int(rate * sec)): d = r.uniform(.0015, .006); u = U(.03); y = np.sin(2 * np.pi * lo * (hi / lo) ** r.random() * u) * np.exp(-u / d) * r.random() ** 2; i = int(r.random() * sec * FS); p = r.random(); x[0, i:i + len(y)] += y * p; x[1, i:i + len(y)] += y * (1 - p)
    return x[:, :int(sec * FS)]
def thunder(sec, seed, near=1.):
    n = int(sec * FS); u = np.arange(n) / FS; e = np.minimum(u / .004, 1) * (np.exp(-u / .22) * 1.3 * near + .8 * np.exp(-u / (sec * .30))) * slowly(7, seed, .35, 1.25, u)
    return np.vstack([np.tanh(1.8 * shaped(seed + c, lambda f, k: band(f, 58, 1.0) * 1.7 + band(f, 190, 1.) * np.exp(-k / 1.6) + near * .55 * band(f, 2200, 1.7) * np.exp(-k / .16), n) * e) for c in (0, 1)])

wingbeat = lambda sec, f, seed: (lambda u: filt(((np.cumsum(f * (1 + .05 * np.sin(2 * np.pi * 7 * u)) ) / FS % 1) * 2 - 1) + .3 * noise(len(u), seed), lambda q: band(q, 420, 1.1)) * fade(len(u), .06, sec * .5))(U(sec))

# air and leaves across the whole film
bed(0, 25, [(0, .10, 500), (6.5, .10, 520), (7.6, .30, 700), (9.9, .55, 1100), (10.05, .07, 400), (15.2, .08, 420), (16.2, .42, 640), (17.4, .30, 560), (18.4, .07, 420), (25, .10, 480)], 400)
bed(25, 42.6, [(25, .12, 480), (26.2, .12, 500), (26.9, .42, 760), (27.4, .13, 500), (29.2, .13, 500), (29.9, .46, 780), (30.4, .15, 520), (32.2, .15, 520), (32.9, .50, 800), (33.4, .16, 540), (35.2, .16, 540), (35.9, .54, 820), (36.5, .18, 560), (42.6, .16, 480)], 410)
bed(42.5, 75, [(42.5, .20, 480), (48, .12, 420), (52.4, .05, 350), (53, .02, 300), (59.9, .02, 300), (60.1, .07, 430), (65, .10, 460), (67.4, .55, 420), (67.6, .95, 380), (72.4, 1.05, 420), (72.6, .60, 480), (75, .40, 460)], 420)
bed(74.8, 120, [(74.8, .30, 460), (76, .16, 480), (79.8, .20, 520), (81.2, 1.05, 760), (84.9, 1.0, 820), (86.2, .75, 760), (87.5, .22, 420), (92.4, .26, 380), (92.6, .06, 460), (100, .10, 500), (115, .16, 520), (117.6, .09, 480), (118.2, .02, 400), (120, .01, 400)], 430)
rustle(0, 7.4, [(0, .10), (7.4, .08)], 440); rustle(37.4, 52.3, [(37.4, .22), (42.5, .30), (48, .16), (52.3, .02)], 450); rustle(66, 75.2, [(66, .05), (67.5, .8), (72.4, .9), (72.6, .5), (75.2, .1)], 460); rustle(75, 87.6, [(75, .22), (79.8, .30), (81.3, 1.5), (84.8, 1.1), (86.5, .9), (87.6, .1)], 470, 3300); rustle(100, 120, [(100, .10), (108, .22), (115, .10), (117.6, .08), (118.4, 0), (120, 0)], 480)
for t, k, p, g in ((.5, 2, -.7, .20), (1.5, 0, .7, .15), (3.3, 1, -.4, .13), (4.4, 2, .8, .15), (5.5, 0, -.8, .13), (13.0, 1, .6, .08), (14.0, 0, -.6, .08), (19.2, 2, .7, .12), (20.6, 0, -.7, .13), (22.3, 1, .6, .10), (23.8, 2, -.5, .11), (38.4, 0, .8, .10), (40.8, 2, -.8, .10), (44.0, 1, .5, .10), (46.2, 0, -.7, .10), (60.9, 0, .7, .13), (62.2, 2, -.7, .10), (63.6, 1, .5, .10), (93.6, 2, .6, .12), (95.4, 0, -.6, .12), (97.2, 1, .7, .11), (103.2, 0, .8, .09), (108.6, 2, -.8, .11), (110.9, 0, .7, .11), (112.6, 1, -.5, .10), (115.4, 0, .6, .15), (116.4, 2, -.6, .13)): put('life', bird(k, int(t * 10)), t, p, g)
# rain and storm
def rain(t0, t1, g, seed): n = int((t1 - t0) * FS); put('rain', np.vstack([filt(noise(n, seed + c), lambda f: band(f, 5200, 1.5) + .5 * band(f, 900, 1.2)) for c in (0, 1)]) * fade(n, .5, .5) * g + crumbs(t1 - t0, 900, seed + 4, 900, 4200) * fade(n, .4, .4) * g * 2.2, t0)
rain(66.9, 72.55, .30, 490); rain(72.45, 75.7, .24, 495)
for t, g, s, near in ((66.2, .5, 500, .1), (68.79, 1.5, 501, 1.), (71.29, 1.25, 503, .8), (73.80, 1.3, 505, 1.), (76.0, .32, 507, 0.)): put('thunder', thunder(4.2, s, near), t, .3 * np.sin(s), g)
for i, t in enumerate(np.arange(72.6, 75.6, .17)): put('drip', plink(500 + 300 * np.sin(i * 2.3), 1300 + 500 * np.sin(i * 1.7), .3), t, .8 * np.sin(i * 1.9), .16)
# the cherry
put('drip', plink(620, 1700, .5), 2.5, .1, .55); put('drip', snap(510), 6.55, 0, .9); put('fx', whoosh(1.0, 300, 900, 511, .8, .8), 6.6, 0, .8)
put('fx', whoosh(3.0, 260, 1500, 512, .8, .94), 7.75, 0, 1.6); put('drip', thud(74, 1.2, 513), 10.625, 0, 1.2); put('fx', sub(46, 2.2, 1.4), 10.625, 0, .75); put('grit', crumbs(1.0, 420, 514) * np.exp(-U(1.0) / .22), 10.64, 0, 1.0); put('drip', thud(98, .5, 515), 11.225, -.1, .9); put('grit', crumbs(.6, 260, 516) * np.exp(-U(.6) / .15), 11.23, 0, .7); put('drip', thud(120, .22, 517), 11.545, -.1, .9); put('grit', crumbs(.5, 200, 518), 11.6, 0, .25)
put('drip', snap(520), 117.5, 0, .9); put('fx', whoosh(.7, 300, 1000, 521, .8, .9), 117.5, 0, .7); put('drip', thud(74, 1.0, 522), 118.125, 0, 1.2); put('grit', crumbs(.8, 380, 523) * np.exp(-U(.8) / .2), 118.14, 0, .7); put('fx', sub(46, 1.7, 1.2), 118.125, 0, .5)
# the year on the ground, the sprout
for i in range(9): put('drip', plink(560 + 90 * (i % 4), 1250 + 160 * (i % 5), .4), 17.15 + i * .156 + .02 * (i % 3), .7 * np.sin(i * 2.2), .30)
put('grit', crumbs(2.6, 90, 530, 700, 2600) * sm(0, 1.6, U(2.6)), 17.3, 0, .50); put('grit', crumbs(2.8, 34, 531, 600, 2000), 20, 0, .25)
u = U(2.6); put('fx', filt(np.sin(2 * np.pi * np.cumsum(90 + 60 * u) / FS) ** 5 * slowly(30, 532, 0, 1, u), lambda f: band(f, 700, 1.)) * fade(len(u), .4, .8), 20.1, 0, .20)       # a stem straightening
for k in range(4): put('fx', whoosh(1.1, 500, 1500, 540 + k, 1., .5), 27.0 + 2.99 * k - .55, .5 * (-1) ** k, 1.7)
# ladybird: feet, wing cases, flight
for i in range(26): put('grit', crumbs(.02, 200, 550 + i % 5, 2600, 6000), 60.2 + i * .147, .2 * np.sin(i), .20)
put('drip', snap(560) * .5, 64.05, .1, .45); put('drip', snap(561) * .4, 64.35, .1, .35); put('wing', wingbeat(2.5, 132, 562) * np.interp(U(2.5), [0, .5, .62, 1.6, 2.5], [.15, .35, 1, .5, .05]), 64.42, .25, .55)
# leaves torn off, light, blossom
put('fx', whoosh(2.6, 260, 1300, 570, 1., .55), 79.6, -.3, 1.7); put('fx', whoosh(2.4, 420, 1900, 571, 1., .5), 81.0, .4, 1.3); put('fx', whoosh(2.2, 900, 300, 572, 1.1, .35), 85.0, 0, 1.4)
for k in range(9): put('fx', whoosh(.42, 1500, 3600, 580 + k, .7, .5), 85.1 + k * .24, .85 * (-1) ** k, .55)
for i, t in enumerate(np.linspace(93.2, 99.3, 22)): put('bell', glass((81, 85, 88, 90, 93, 97)[i % 6], 1.4), t, .8 * np.sin(i * 2.1), .05 + .004 * i)

print('weather and effects', round(time.time() - T0), 's', flush=True)
# ================ the score ================
G_, C_, Em, D_, Am, Gb = (43, 55, 62, 67, 71), (48, 55, 60, 64, 67), (40, 52, 59, 64, 67), (50, 57, 62, 66, 69), (45, 57, 60, 64, 67), (47, 55, 62, 67, 71)
P1 = [[(1, 62), (1, 67), (.5, 69), (1.5, 71)], [(1, 69), (1, 67), (2, 64)], [(1, 62), (1, 67), (.5, 71), (1.5, 74)], [(1, 72), (.5, 71), (2.5, 69)]]           # question
P2 = [[(1, 62), (1, 67), (.5, 69), (1.5, 71)], [(1.5, 74), (.5, 72), (1, 71), (1, 69)], [(1, 67), (1, 69), (1, 71), (1, 76)], [(4, 74)]]                          # answer
HARM1, HARM2 = (G_, C_, Em, D_), (G_, C_, Am, D_)
up = lambda c, k: tuple(m + k for m in c)
mel = lambda bars, k=0: [(b, m + k if m else None) for x in bars for b, m in x]
def land(t, seed, g=1.): put('fx', boom(6, seed), t, 0, 1.1 * g); put('cym', crash(seed + 1, 5), t, 0, 1.0 * g)
def tutti(t, tun, harm, k, g=1., high=True):
    n = mel(tun, k); L = len(harm) * BAR; tune('brass', brass, [(b, m - 12 if m else None) for b, m in n], t, .66 * g, power=1.05); tune('str', section, n, t, .60 * g, bright=4200, atk=.05, rel=.35); tune('str', section, [(b, m + 12) for b, m in n], t, .36 * g, pan=.2, bright=5200, atk=.06, rel=.35); key('piano', n, t, .30 * g); key('piano', [(b, m + 12) for b, m in n], t, .26 * g)
    for i, c in enumerate(harm): c = up(c, k); chord('choir', choir, [m + (12 if m < 60 else 0) for m in c[1:]], t + i * BAR, 2.45, .90 * g, atk=.10, rel=.6); chord('str', section, c, t + i * BAR, 2.45, .85 * g, bright=2600, atk=.05, rel=.35); chord('brass', brass, c[:4], t + i * BAR, 2.35, .42 * g, power=.65); put('bass', sub(hz(c[0]) if c[0] < 44 else hz(c[0] - 12), 2.4, 1.), t + i * BAR, 0, .50 * g)

# 1. two cherries, 0 to 7.5: the piano alone, as if trying the tune for the first time
key('piano', [(1, 62), (1, 67), (.5, 69), (1.5, 71), (1, 69), (1, 67), (2, 64), (1, 62), (1, 67), (.45, 71)], 0, .62, ped=2.9); key('piano', [(4, (43, 50)), (4, (48, 55)), (2, (40, 47))], 0, .34, ped=3.6)
chord('str', section, (55, 62, 67), 0, 5.0, .42, bright=900, atk=2.4, rel=.8); chord('str', section, (52, 59, 64, 71), 5, 1.5, .46, bright=1200, atk=.6, rel=.08); put('bell', glass(86, 3), 2.5, .2, .28)
# 2. the fall, 7.5 to 12.5: everything holds its breath
chord('choir', choir, (62, 67, 69, 74), 7.5, 2.7, .62, atk=1.2, rel=.12, bright=.7); arp('bell', harp, (91, 86, 83, 81, 79, 74, 71, 69, 67, 62, 59, 57), 7.5, 2.9, .22, .40, 4, sec=1.6); put('riser', swell(3.0, 601), 7.6, 0, .7); chord('str', section, (38, 45), 7.5, 2.95, .50, bright=700, atk=1.6, rel=.08)
key('piano', [(4, (31, 43))], 10.625, .40, ped=4)
# 3. a year on the ground, 12.5 to 20: a clock, then cold, then drops
for i in range(12): put('lead', pizz((67, 74, 71, 74)[i % 4] - (12 if i % 4 == 0 else 0)), 12.5 + i * B / 2, .4 * np.sin(i), .34)
chord('str', section, (55, 60, 64, 67), 12.5, 2.4, .40, bright=1100, atk=.6, rel=.5); chord('str', section, (81, 86), 15.3, 2.2, .22, bright=2600, atk=.7, rel=.9); chord('choir', choir, (64, 69, 71), 15.2, 2.1, .36, atk=.8, rel=.8, bright=.4)
for t, m in ((15.625, 90), (16.25, 86), (16.875, 83)): put('bell', glass(m, 2.6), t, .4 * np.sin(m), .26)
tune('flute', flute, [(1, 62), (1, 67), (.5, 69), (1.5, 71)], 17.5, .40, pan=.1); chord('str', section, (50, 57, 62, 66), 17.5, 2.45, .46, bright=1500, atk=1.2, rel=.4)
# 4. it stands up, 20 to 25
key('piano', mel(P1[:2]), 20, .62); key('piano', [(1, 43), (1, 50), (1, 55), (1, 59), (1, 48), (1, 55), (1, 60), (1, 64)], 20, .34); chord('str', section, up(G_, 0)[1:], 20, 2.5, .52, bright=1700, atk=.6, rel=.5); chord('str', section, C_[1:], 22.5, 2.45, .66, bright=2300, atk=.4, rel=.2); arp('bell', harp, (67, 71, 74, 79, 83, 79, 74, 71), 20, 2.5, .22, .28, sec=1.8); arp('bell', harp, (67, 72, 76, 79, 84, 88, 91, 96), 22.5, 2.5, .28, .42, sec=1.8); put('riser', swell(1.8, 610), 23.1, 0, .75)
# 5. the years, 25 to 37.5: each bar more
YEARS = (Em, C_, G_, C_, D_)
for b, c in enumerate(YEARS):
    t = 25 + b * BAR; q = (c[1], c[2], c[3], c[2]); g = .30 + .10 * b; chug(t, BAR, q, g, g + .08, 2000 + 350 * b); chug(t, BAR, up((c[3], c[4], c[3] + 12, c[4]), 0), .10 + .10 * b, .18 + .10 * b, 2800 + 400 * b); chord('str', section, (c[0], c[1]), t, 2.45, .50 + .08 * b, bright=900 + 250 * b, atk=.08, rel=.2); arp('piano', piano, (c[1], c[2], c[3], c[4], c[3] + 12, c[4], c[3], c[2]), t, BAR, .20 + .05 * b, None, 4, sec=.9); beat(t, ('X.......X.......', 'X..x..x.X..x..x.', 'X..x..x.X..x..xx', 'X.xx..x.X.xx.xxx', 'X.xxX.xxX.xXXXXX')[b], .34 + .10 * b)
    if b: chord('choir', choir, [m + 12 for m in c[1:4]], t, 2.4, .26 + .14 * b, atk=.3, rel=.3)
    for i in range(16): put('tick', tick(i % 9, 6800), t + i * B / 4, .45, (.06 + .04 * b) * (1.5 if i % 4 == 2 else .8))
tune('brass', brass, [(2, 59), (2, 64), (2, 60), (1, 64), (1, 67), (2, 62), (2, 67), (1, 64), (1, 67), (2, 72), (1, 69), (1, 74), (1, 78), (1, 81)], 25, .52, power=.9); tune('str', section, [(2, 72), (2, 76), (1, 74), (1, 78), (1, 81), (1, 86)], 32.5, .50, bright=4200, atk=.05, rel=.2); put('riser', swell(2.5, 620), 35.0, 0, 1.2)
# 6. the tree and its name, 37.5 to 42.5
land(37.5, 630, 1.0); tutti(37.5, P1[:2], HARM1[:2], 0, .95); arp('bell', harp, (67, 71, 74, 79, 83, 86, 91, 86), 37.5, 2.5, .30, sec=1.8); arp('bell', harp, (67, 72, 76, 79, 84, 88, 91, 88), 40, 2.5, .30, sec=1.8); beat(37.5, 'X.....x.X...x...', .62); beat(40, 'X.....x.X...x...', .50)
# 7. towards one leaf, 42.5 to 52.5: the orchestra leaves one by one
tune('str', section, mel(P1[2:]), 42.5, .55, bright=3000, atk=.10, rel=.5); key('piano', mel(P1[2:]), 42.5, .42); chord('str', section, Em, 42.5, 2.45, .70, bright=1800, atk=.12, rel=.5); chord('choir', choir, (64, 67, 71), 42.5, 2.4, .55, atk=.3, rel=.7); chord('str', section, D_, 45, 2.45, .60, bright=1400, atk=.2, rel=.6)
key('piano', [(1, 62), (1, 67), (.5, 69), (1.5, 71), (1, 69), (1, 74)], 47.5, .44, ped=3); chord('choir', choir, (60, 67, 71, 74), 47.5, 2.6, .52, atk=1.0, rel=.8); chord('str', section, (48, 55, 64), 47.5, 2.5, .40, bright=900, atk=.6, rel=.8); chord('choir', choir, (62, 66, 69, 76, 81), 50, 2.5, .85, atk=1.6, rel=.08); chord('str', section, (38, 50, 62, 69, 78), 50, 2.5, .72, bright=2600, atk=2., rel=.06); arp('bell', glass, (86, 90, 93, 98, 102, 105), 50, 2.5, .10, .26, 4, sec=1.4); put('riser', swell(2.4, 640), 50.1, 0, 1.25)
# 8. inside the leaf, 52.5 to 60: green light, a pulse
put('fx', boom(5, 650), 52.5, 0, .70); put('bell', glass(90, 4), 52.5, 0, .4)
for b, c in enumerate(((36, 55, 62, 66, 71), (38, 57, 64, 66, 73), (40, 59, 66, 71, 76))):
    t = 52.5 + b * BAR; chord('choir', choir, c[1:], t, 2.5, .80 + .12 * b, atk=.4, rel=.9, bright=.8); chord('str', section, (c[0], c[0] + 12), t, 2.5, .50, bright=500, atk=.3, rel=.6); arp('bell', harp, up((c[1], c[3], c[4], c[2] + 12, c[4], c[3], c[2], c[4]), 12), t, BAR, .24 + .05 * b, None, 4, sec=1.3); arp('bell', glass, up((c[4], c[3], c[2]), 24), t, BAR, .07 + .02 * b, None, 1, sec=2.)
    for x, g in ((0, .9), (.24, .55), (1.25, .9), (1.49, .55)): put('bass', sub(48, .7, .8), t + x, 0, .52 * g)
tune('flute', flute, [(1, 78), (1, 83), (2, 86), (1, 85), (1, 81), (2, 88), (3.6, 90)], 52.5, .36, pan=-.1)
put('grit', crumbs(6.8, 60, 655, 500, 1700) * fade(int(6.8 * FS), .6, 1.), 52.7, 0, .28); put('riser', swell(2.2, 656), 57.75, 0, 1.1)
# 9. the ladybird, 60 to 67.5: plucked, on tiptoe
put('bell', glass(91, 3), 60, 0, .30)
for i, m in enumerate((67, 71, 74, 71, 76, 74, 71, 67, 69, 72, 76, 72, 78, 76, 72, 69)): put('lead', pizz(m), 60 + i * B / 2, .4 * np.sin(i * 1.3), .55 if i % 4 == 0 else .40)
for i, m in enumerate((43, 50, 43, 50, 45, 52, 38, 45)): put('lead', pizz(m), 60 + i * B, -.3, .60)
tune('flute', flute, [(.5, None), (.5, 83), (.5, 86), (.5, 83), (.75, 88), (.25, 86), (1, 83), (.5, None), (.5, 84), (.5, 88), (.5, 84), (.75, 90), (.25, 88), (.6, 86)], 60, .30, pan=.25); arp('bell', harp, (62, 66, 69, 74, 78, 81, 86, 90, 93, 98), 64.95, .78, .30, .45, 8, sec=1.6)
chord('str', section, (55, 60, 64, 71), 65, 1.4, .50, bright=2200, atk=.3, rel=.5); chord('str', section, (28, 40, 47), 66.1, 1.6, .75, bright=520, atk=1.0, rel=.2); [put('drum', drum(46, 1.2, .5, k), 66.25 + k * B / 4, 0, .10 + .06 * k) for k in range(8)]; put('riser', swell(1.3, 660), 66.2, 0, 1.0)
# 10. the storm, 67.5 to 75: E minor
land(67.5, 670, .9); STORMY = (Em, (36, 48, 55, 60, 64), (38, 50, 57, 62, 65))
for b, c in enumerate(STORMY[:2]):
    t = 67.5 + b * BAR; chug(t, BAR, (c[1], c[2], c[1], c[3], c[1], c[2], c[4], c[3]), .70, .85, 3400); chug(t, BAR, up((c[2], c[3], c[4], c[3]), 12), .40, .55, 4200); chord('brass', brass, c[:4], t, 1.1, .75, power=1.1, rel=.25); chord('brass', brass, up(c[:4], (0, 2)[b]), t + 1.25, 1.1, .80, power=1.2, rel=.2); chord('str', section, c, t, 2.4, .75, bright=2600, atk=.04, rel=.1); chord('choir', choir, up(c[1:4], 12), t, 2.4, .85, atk=.08, rel=.2); beat(t, ('X..x..x.XX.x.xxx', 'X..x..x.XX.xXXXX')[b], .85)
tune('brass', brass, [(1, 59), (1, 64), (.5, 66), (1.5, 67), (1, 66), (1, 64), (2, 60)], 67.5, .85, power=1.2); land(68.75, 672, .75); land(71.25, 674, .75)       # the tune, in the minor
chug(72.5, 1.25, (62, 65, 69, 65), .34, .30, 2600); chord('str', section, (38, 50, 57, 62, 65), 72.5, 1.24, .60, bright=1500, atk=.06, rel=.08); land(73.75, 676, .8); chord('brass', brass, (35, 47, 54, 59, 63), 73.75, .9, .75, power=1.1, rel=.5); key('piano', [(1, 71), (1, 69), (1, 66)], 73.75, .36, ped=2.6); chord('str', section, (47, 54, 59, 63), 74.0, 1.0, .40, bright=900, atk=.4, rel=.5)
# 11. autumn, 75 to 87.5: low strings sing it; then the wind takes it
tune('str', section, [(b, m - 12) for b, m in mel([[(1, 71), (1, 76), (.5, 78), (1.5, 79)], [(1, 76), (1, 74), (2, 72)]])], 75, .95, bright=2400, atk=.12, rel=.45); chord('str', section, (40, 52, 59, 64), 75, 2.45, .62, bright=1300, atk=.5, rel=.5); chord('str', section, (45, 52, 60, 64), 77.5, 2.4, .66, bright=1600, atk=.3, rel=.4); arp('bell', harp, (64, 67, 71, 76, 79, 76, 71, 67), 75, 2.5, .26, sec=1.8); arp('bell', harp, (60, 64, 69, 72, 76, 72, 69, 64), 77.5, 2.5, .28, sec=1.8); key('piano', [(2, None), (2, 83), (2, 81), (2, 76)], 75, .30, ped=3); put('riser', swell(1.6, 680), 78.6, 0, .9)
for b, c in enumerate((C_, G_, D_)):
    t = 80 + b * BAR; chug(t, BAR, (c[2], c[3], c[4], c[3]), .46 + .08 * b, .54 + .08 * b, 3000); chug(t, BAR, up((c[3], c[4], c[2] + 12, c[4]), 12), .24 + .07 * b, .32 + .07 * b, 4200); chord('str', section, c, t, 2.4, .72 + .06 * b, bright=2200, atk=.06, rel=.25); chord('choir', choir, up(c[1:4], 12), t, 2.4, .60 + .15 * b, atk=.25, rel=.35); beat(t, ('X..x..x.X..x..x.', 'X..x..x.X..x..xx', 'X.....x.X.......')[b], .56)
put('cym', crash(684, 4), 80.35, 0, .6); put('cym', crash(686, 4), 85, 0, .7); tune('str', section, [(1, 67), (1, 72), (.5, 74), (1.5, 76), (1, 74), (1, 79), (2, 83), (1, 81), (1, 78), (1, 74), (1, 69)], 80, .75, bright=4600, atk=.05, rel=.4); tune('brass', brass, [(1, 55), (1, 60), (.5, 62), (1.5, 64), (1, 62), (1, 67), (2, 71)], 80, .55, power=.9)
# 12. winter, 87.5 to 92.5: one hand, bare fifths
key('piano', [(1, 62), (1, 67), (2, 66), (1, 62), (1, 59), (2, 57)], 87.5, .52, ped=3.2); key('piano', [(4, (40, 47)), (4, (33, 45))], 87.5, .30, ped=4); chord('str', section, (76, 83), 87.6, 4.4, .20, bright=2200, atk=1.8, rel=.9); chord('choir', choir, (52, 59, 64), 88, 3.8, .40, atk=1.6, rel=1., bright=.35); put('bell', glass(95, 3), 89.4, .4, .16); put('bell', glass(90, 3), 91.3, -.4, .16)
# 13. a flower opens, 92.5 to 100: up a step, to A
A2 = lambda c: up(c, 2)
key('piano', mel(P1[:2], 2), 92.5, .52); key('piano', [(1, 45), (1, 52), (1, 57), (1, 61), (1, 50), (1, 57), (1, 62), (1, 66), (1, 42), (1, 54), (1, 61), (1, 66)], 92.5, .32); chord('str', section, (52, 57, 61, 64), 92.5, 2.5, .40, bright=1200, atk=1., rel=.5); chord('str', section, (50, 57, 62, 66), 95, 2.5, .56, bright=1900, atk=.4, rel=.5); tune('flute', flute, [(2, 76), (1, 78), (1, 81), (3, 78), (1, 81)], 92.5, .28, pan=.2)
chord('str', section, (40, 52, 59, 64, 68), 97.5, 2.45, .95, bright=3200, atk=1.2, rel=.04); chord('choir', choir, (64, 68, 71, 76, 80), 97.5, 2.45, 1.0, atk=1.6, rel=.05); tune('str', section, [(1, 71), (1, 76), (1, 80), (1, 83)], 97.5, .70, bright=4600, atk=.06, rel=.1); tune('brass', brass, [(1, 52), (1, 59), (1, 64), (1, 68)], 97.5, .55, power=1.); arp('bell', harp, (64, 68, 71, 76, 80, 83, 88, 92, 95, 100), 97.5, 2.5, .28, .50, 4, sec=1.5); put('riser', swell(2.5, 700), 97.5, 0, 1.5)
x, k = 0., 0
while x < 2.45: put('drum', drum(56 + (k % 3) * 6, .8, .8, k), 97.5 + x, .4 * np.sin(k * 2), .16 + .22 * x); k += 1; x += B / 2 if x < 1.25 else B / 4 if x < 2.1 else B / 8
# 14. the crown bursts, the valley, 100 to 115: everybody
land(100, 710, 1.25); tutti(100, P1[:3], HARM1[:3], 2, 1.12); land(107.5, 716, 1.15); tutti(107.5, P2[:2] + [[(1, 67), (.5, 69), (.5, 71), (2, 74)]], (G_, C_, D_), 2, 1.18)
for b, c in enumerate((G_, C_, Em, G_, C_, D_)):
    t = 100 + b * BAR; c = A2(c); chug(t, BAR, (c[2], c[3], c[4], c[3]), .32, .36, 3000); chug(t, BAR, up((c[3], c[4], c[2] + 12, c[4]), 12), .20, .24, 4200); arp('bell', harp, up((c[2], c[3], c[4], c[2] + 12, c[3] + 12, c[4] + 12, c[3] + 12, c[4]), 12), t, BAR, .30, sec=1.5, div=4); beat(t, ('X.xxX.x.X.xxX.xx', 'X.xxX.x.X.xxXxXX')[b % 2], .78); put('cym', crash(720 + b, 4), t, 0, (0, .5, .7, 0, .6, .6)[b])
    for i in range(16): put('tick', tick(i % 9, 6800), t + i * B / 4, .45, .20 * (1.5 if i % 4 == 2 else .8))
put('riser', swell(1.6, 730), 105.9, 0, 1.0)
# 15. the twig again, 115 to 120: home, and quiet
put('fx', boom(4, 740), 115, 0, .45); chord('str', section, (33, 45, 52, 57, 61, 64, 69), 115, 1.6, .85, bright=2600, atk=.05, rel=1.3); chord('choir', choir, (64, 69, 73, 76), 115, 1.4, .80, atk=.06, rel=1.2); key('piano', [(1, 64), (1, 69), (.5, 71), (1.4, 73)], 115, .60, ped=2.0); key('piano', [(4, (45, 52))], 115, .34, ped=2.4)
key('piano', [(2.6, (33, 45, 57)), ], 118.125, .60, ped=1.8); key('piano', [(.5, None), (2, (69, 73, 76))], 118.125, .40, ped=1.5); put('bell', glass(88, 1.7), 118.75, .2, .20)

# ---------------- rooms and mix ----------------
print('score', round(time.time() - T0), 's', flush=True)
def hall(sec, bright, seed): n = int(sec * FS); u = np.arange(n) / FS; return np.vstack([filt(noise(n, seed + c) * np.exp(-u * 6.9 / sec) * np.minimum(u / .018, 1), lambda f: low(bright, 1)(f) * high(140, 2)(f)) for c in (0, 1)]) / np.sqrt(FS * sec / 14)
def conv(x, h): n = quick(x.shape[1] + h.shape[1]); return np.vstack([np.fft.irfft(np.fft.rfft(a, n) * np.fft.rfft(b, n), n)[:x.shape[1]] for a, b in zip(x, h)]).astype('f4')
R1, R2 = hall(2.6, 5200, 300).astype('f4'), hall(4.6, 2600, 310).astype('f4')
G = {'air': (.68, .05, 0), 'leaf': (.52, .07, 0), 'rain': (.34, .04, 0), 'thunder': (.60, .14, .22), 'drip': (.85, .34, .34), 'grit': (1.0, .16, .06), 'life': (1.35, .50, .48), 'wing': (.70, .10, 0), 'fx': (.50, .14, .09), 'piano': (1.05, .34, .30), 'str': (1.1, .42, .17), 'brass': (.60, .27, .13), 'choir': (.95, .37, .42), 'flute': (.8, .35, .45), 'bell': (.95, .3, .5), 'lead': (.9, .30, .15), 'bass': (.42, 0, 0), 'drum': (.52, .16, .05), 'cym': (.50, .2, .1), 'tick': (.7, .2, 0), 'riser': (.52, .15, .12)}      # dry, room, big hall
GROUP = {'air': 'weather', 'leaf': 'weather', 'rain': 'weather', 'thunder': 'weather', 'drip': 'small sounds', 'grit': 'small sounds', 'life': 'small sounds', 'wing': 'small sounds', 'fx': 'effects', 'riser': 'effects', 'tick': 'drums', 'drum': 'drums', 'cym': 'drums'}
memo.clear(); mix = np.zeros((2, N), 'f4'); ST = {}
for k, (d, r1, r2) in G.items():
    if k not in BUS: continue
    x = np.array(BUS.pop(k))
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
