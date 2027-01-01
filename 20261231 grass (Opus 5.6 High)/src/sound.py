"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     writes WORKDIR/sound.wav (48 kHz, 24 bit)
   96 beats a minute: one beat = 15 frames, one bar = 2.5 seconds, and every cut of the film falls on a bar.
   One tune in D: single piano notes, the orchestra for the valley, B minor for the storm, one flute at dusk, everybody a step higher when the meadow lets go.
   The instruments, rooms and final mix come from the earlier films in this repository, last used in One Cherry; the score, the grass, the crickets and the effects are new.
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

cricket = lambda sec, f, rate, seed: (lambda u: np.sin(2 * np.pi * f * u) * np.clip(np.sin(2 * np.pi * rate * 3 * u), 0, 1) ** 2 * ((u * rate) % 1 < .55 + .1 * np.sin(u)) * slowly(.5, seed, .3, 1, u) * fade(len(u), 1.2, 1.2))(U(sec))
def swish(t, pan, g, seed, sec=.55): put('leaf', whoosh(sec, 1800, 4600, seed, 1.1, .4), t, pan, g); put('fx', whoosh(sec, 380, 700, seed + 1, .9, .4), t, pan, g * .5)

# air and grass across the whole film: (second, loudness, pitch)
bed(0, 30.2, [(0, .05, 420), (6.3, .06, 430), (7.6, .34, 620), (9.5, .42, 720), (12.4, .22, 520), (12.6, .08, 420), (17.4, .10, 460), (18.8, .50, 820), (19.6, .62, 900), (22.4, .22, 520), (25, .30, 460), (30.2, .34, 520)], 400)
bed(30, 60.2, [(30, .60, 700), (33.7, .74, 860), (37.4, .62, 740), (37.7, .12, 460), (42.4, .14, 480), (42.6, .24, 560), (47.4, .22, 540), (47.6, .08, 460), (49.6, .09, 500), (50.6, .30, 640), (54.8, .28, 600), (55.2, .75, 520), (57.5, .95, 640), (60.2, .30, 460)], 410)
bed(60, 82.6, [(60, .05, 340), (66, .07, 360), (67.4, .5, 420), (67.6, .70, 400), (72.4, .74, 440), (72.6, .42, 420), (77.2, .34, 420), (77.7, .16, 460), (82.6, .14, 460)], 420)
bed(82.4, 120, [(82.4, .06, 420), (85.2, .08, 440), (85.9, .34, 640), (87.4, .14, 460), (92, .10, 380), (95.2, .04, 340), (99.8, .03, 330), (100.2, .04, 420), (109.5, .06, 440), (110.4, .12, 480), (111.8, .75, 640), (115, .62, 560), (118.4, .22, 460), (120, .02, 400)], 430)
rustle(7.4, 17.6, [(7.4, .5), (12.4, .45), (12.7, .06), (17.6, .08)], 440, 3600); rustle(17.5, 37.6, [(17.5, .06), (19, .30), (22.5, .3), (30, .34), (30.2, 1.0), (37.3, 1.05), (37.6, .1)], 444, 3600); rustle(37.5, 60.2, [(37.5, .10), (42.6, .24), (47.5, .10), (50, .22), (55, .5), (57.5, .95), (60.2, .2)], 450, 3800)
rustle(66.4, 82.6, [(66.4, .05), (67.5, .9), (72.4, .9), (72.6, .35), (77.4, .25), (82.6, .12)], 460); rustle(85, 120, [(85, .05), (86, .22), (88, .10), (95, .05), (109.8, .05), (111.6, .85), (114.5, .8), (118, .25), (120, 0)], 480, 3600)
for i, t in enumerate(np.arange(7.7, 12.3, .37)): swish(t + .07 * np.sin(i * 3.1), .85 * (-1) ** i, .50, 600 + 2 * i)
for i, t in enumerate(np.arange(30.1, 37.3, .33)): swish(t + .06 * np.sin(i * 2.7), .9 * (-1) ** i, .55, 640 + 2 * i, .42)
for t, k, p, g in ((.9, 2, -.7, .16), (2.1, 0, .7, .12), (3.7, 1, -.4, .11), (5.1, 0, .8, .12), (13.2, 0, .6, .10), (14.6, 2, -.6, .10), (16.2, 1, .7, .09), (24.0, 2, -.6, .10), (38.2, 1, .7, .12), (39.7, 0, -.7, .12), (41.4, 2, .4, .10), (43.3, 0, .8, .11), (45.2, 2, -.7, .11), (46.4, 1, .5, .09), (48.3, 0, -.6, .10), (52.1, 1, .7, .08), (61.2, 2, -.8, .10), (63.4, 0, .8, .09), (78.6, 0, .7, .13), (79.7, 1, -.7, .12), (80.9, 2, .5, .12), (82.0, 0, -.5, .10), (83.7, 2, .7, .08), (104.4, 0, -.7, .09), (106.3, 1, .7, .09), (108.0, 2, -.4, .09), (113.6, 0, .8, .09), (115.8, 2, -.7, .10), (117.9, 0, .5, .11)): put('life', bird(k, int(t * 10)), t, p, g)
# dew: single drops, then the big one
for t, f, p in ((1.4, 900, -.5), (3.9, 760, .6), (5.4, 1040, -.2)): put('drip', plink(f, f * 2.1, .4), t, p, .16)
put('drip', plink(520, 1750, .6), 6.62, 0, .75); put('fx', whoosh(.9, 300, 1200, 610, .8, .85), 6.55, 0, .7)
# the clock lets go
for i in range(26): t = 18.3 + 2.6 * (i / 26) ** .8; put('grit', snap(620 + i) * .3, t, .6 * np.sin(i * 1.9), .22)
put('drip', snap(650), 19.22, .1, .75); put('fx', whoosh(2.4, 380, 1700, 651, .9, .45), 18.3, .1, 1.5); put('fx', whoosh(3.2, 240, 1300, 652, .9, .8), 22.4, 0, 1.4)
# butterflies
put('wing', wingbeat(.9, 26, 653) * np.interp(U(.9), [0, .12, .9], [0, 1, .1]), 49.66, .2, .8)
for i in range(16): put('wing', wingbeat(1.1, 20 + 9 * np.sin(i * 2.3) ** 2, 660 + i) * np.interp(U(1.1), [0, .4, 1.1], [0, 1, 0]), 50 + i * .28, .9 * np.sin(i * 1.7), .55)
for k in range(3): put('fx', whoosh(2.6, 260, 900 + 200 * k, 680 + k, 1., .5), 55 + 1.45 * k, (-.6, .6, 0)[k], 1.5)
# the lake: water at the reeds, a breath
for i in range(11): t = 60.5 + .62 * i + .2 * np.sin(i * 2.9); put('drip', plink(330 + 90 * np.sin(i * 1.7), 520 + 120 * np.sin(i * 2.6), .5), t, .8 * np.sin(i * 2.1), .10)
put('life', whoosh(.8, 900, 480, 690, .9, .25), 64.1, -.3, .32); put('life', whoosh(1.1, 800, 420, 691, .9, .25), 65.4, -.3, .26)
# storm, and rain falling on one seed
def rain(t0, t1, g, seed): n = int((t1 - t0) * FS); put('rain', np.vstack([filt(noise(n, seed + c), lambda f: band(f, 5200, 1.5) + .5 * band(f, 900, 1.2)) for c in (0, 1)]) * fade(n, .5, .6) * g + crumbs(t1 - t0, 900, seed + 4, 900, 4200) * fade(n, .4, .6) * g * 2.2, t0)
rain(67.9, 72.55, .26, 490); rain(72.45, 78.3, .24, 495)
for t, g, s, near in ((66.0, .5, 500, .1), (68.82, 1.5, 501, 1.), (71.32, 1.3, 503, .9), (74.6, .35, 505, 0.), (78.4, .20, 507, 0.)): put('thunder', thunder(4.4, s, near), t, .3 * np.sin(s), g)
for i, t in enumerate(np.arange(72.6, 78.0, .21)): put('drip', plink(500 + 300 * np.sin(i * 2.3), 1300 + 500 * np.sin(i * 1.7), .3), t, .8 * np.sin(i * 1.9), .12 if t < 77 else .07)
for i, t in enumerate((73.45, 74.45, 75.05, 75.85, 76.25)): put('drip', thud(96 + 12 * i, .55, 700 + i), t, .15 * (-1) ** i, .75); put('drip', plink(420, 1500 + 80 * i, .4), t + .03, .2, .38)
# dusk, night, the landing
for i, (f, r, p) in enumerate(((4300, 2.3, -.8), (4620, 2.7, .75), (3900, 1.9, .2), (5050, 3.1, -.35))): put('life', cricket(15.6, f, r, 710 + i), 84.4, p, .040 if i < 2 else .026)
put('fx', whoosh(1.6, 420, 1500, 715, .9, .6), 85.0, .1, 1.1); put('drip', snap(716) * .5, 85.55, 0, .5)
for i in range(34): put('bell', glass((86, 90, 93, 97, 88, 95, 98)[i * 3 % 7], 1.8), 88 + 6.7 * (i / 34) ** .8, .9 * np.sin(i * 2.4), .05 + .02 * (i % 3 == 0))
put('drip', thud(130, .22, 720), 97.9, 0, .7); put('grit', crumbs(.5, 160, 721), 97.92, 0, .30)
# a year in ten seconds
put('grit', crumbs(3.2, 90, 730, 700, 2600) * sm(0, 1.2, U(3.2)), 100.7, 0, .45); put('fx', filt(np.sin(2 * np.pi * np.cumsum(80 + 34 * U(4.6)) / FS) ** 5 * slowly(26, 732, 0, 1, U(4.6)), lambda f: band(f, 700, 1.)) * fade(int(4.6 * FS), .5, .8), 102.0, 0, .20)
for k in range(8): put('fx', whoosh(1.05, 420, 1400 + 90 * k, 740 + k, 1., .5), 100.7 + 1.087 * k - .5, .6 * (-1) ** k, .75)
put('leaf', whoosh(1.1, 1500, 4200, 750, 1., .6), 105.25, 0, .7); put('leaf', whoosh(1.0, 1800, 6000, 751, 1., .7), 108.4, 0, .8)
# everything lets go
put('fx', whoosh(4.2, 240, 1500, 760, .9, .5), 110.3, -.3, 1.8); put('fx', whoosh(4.0, 300, 1100, 762, .9, .4), 112.6, .4, 1.4)
r = np.random.default_rng(77)
for i in range(150): put('grit', snap(800 + i % 12) * .3, 111.1 + 4.6 * r.beta(1.6, 2.4), r.uniform(-.95, .95), r.uniform(.05, .15))
print('weather and effects', round(time.time() - T0), 's', flush=True)

# ================ the score ================
D_, G_, Bm, A_, Em = (38, 50, 57, 62, 66), (43, 55, 59, 62, 67), (47, 54, 59, 62, 66), (45, 52, 57, 61, 64), (40, 52, 59, 64, 67)
P1 = [[(1.5, 78), (.5, 76), (2, 81)], [(1.5, 79), (.5, 78), (2, 74)], [(1, 71), (1, 74), (1.5, 76), (.5, 78)], [(3, 76), (1, 73)]]           # the seed goes up on the air and comes down a little further on
P2 = [[(1.5, 78), (.5, 76), (2, 81)], [(1.5, 83), (.5, 81), (1, 78), (1, 74)], [(1, 71), (1, 74), (1, 79), (1, 78)], [(1.5, 76), (2.5, 74)]]
HARM1, HARM2 = (D_, G_, Bm, A_), (D_, Bm, G_, D_)
up = lambda c, k: tuple(m + k for m in c)
mel = lambda bars, k=0: [(b, m + k if m else None) for x in bars for b, m in x]
def land(t, seed, g=1.): put('fx', boom(6, seed), t, 0, 1.1 * g); put('cym', crash(seed + 1, 5), t, 0, 1.0 * g)
def tutti(t, tun, harm, k, g=1., high=True):
    n = mel(tun, k); L = len(harm) * BAR; tune('brass', brass, [(b, m - 12 if m else None) for b, m in n], t, .66 * g, power=1.05); tune('str', section, n, t, .60 * g, bright=4200, atk=.05, rel=.35); tune('str', section, [(b, m + 12) for b, m in n], t, .36 * g, pan=.2, bright=5200, atk=.06, rel=.35); key('piano', n, t, .30 * g); key('piano', [(b, m + 12) for b, m in n], t, .26 * g)
    for i, c in enumerate(harm): c = up(c, k); chord('choir', choir, [m + (12 if m < 60 else 0) for m in c[1:]], t + i * BAR, 2.45, .90 * g, atk=.10, rel=.6); chord('str', section, c, t + i * BAR, 2.45, .85 * g, bright=2600, atk=.05, rel=.35); chord('brass', brass, c[:4], t + i * BAR, 2.35, .42 * g, power=.65); put('bass', sub(hz(c[0]) if c[0] < 44 else hz(c[0] - 12), 2.4, 1.), t + i * BAR, 0, .50 * g)
air4 = lambda c, k=12: up((c[2], c[3], c[4], c[2] + 12, c[4], c[3], c[2] + 12, c[4]), k)          # a harp figure over any chord
# 1. a drop, 0 to 7.5: single notes far apart, as wide as the morning
key('piano', [(2, 78), (2, 81), (2, 74), (2, 76), (1.5, 78), (.5, 76), (2, 81)], 0, .46, ped=4); key('piano', [(4, (50, 57)), (4, (43, 50)), (4, (47, 54))], 0, .28, ped=4.6)
chord('str', section, (57, 62, 66, 69), .2, 6.0, .34, bright=900, atk=2.6, rel=.8); chord('choir', choir, (62, 69, 74), 3.5, 3.2, .30, atk=1.8, rel=.5, bright=.4)
for t, m in ((1.25, 93), (3.75, 90), (5.0, 95)): put('bell', glass(m, 3), t, .4 * np.sin(m), .16)
# 2. through the wet grass, 7.5 to 12.5
arp('bell', harp, air4(D_), 7.5, 2.5, .26, .32, 4, sec=1.5); arp('bell', harp, air4(G_), 10, 2.5, .30, .36, 4, sec=1.5); chord('str', section, D_, 7.5, 2.45, .50, bright=1500, atk=.4, rel=.4); chord('str', section, G_, 10, 2.45, .58, bright=1900, atk=.3, rel=.4)
tune('flute', flute, mel(P1[:2]), 7.5, .42, pan=.15); chug(10, 2.5, (67, 71, 74, 71), .08, .20, 2800)
# 3. the clock, 12.5 to 17.5: a music box
for i, m in enumerate((90, 86, 81, 86, 88, 86, 81, 78, 86, 83, 79, 83, 85, 81, 76, 73)): put('bell', glass(m, 2.2), 12.5 + i * B / 2, .5 * np.sin(i * 1.4), .22); put('lead', pizz(m - 24), 12.5 + i * B / 2, -.4 * np.sin(i * 1.4), .28)
chord('str', section, (54, 59, 62, 66), 12.5, 2.4, .36, bright=1000, atk=.8, rel=.5); chord('str', section, (55, 59, 62, 64), 15, 2.4, .42, bright=1200, atk=.6, rel=.4)
# 4. letting go, 17.5 to 22.5: held breath, release at 19.2
chord('str', section, (57, 62, 64, 69), 17.5, 1.7, .52, bright=1700, atk=1.2, rel=.10); arp('bell', harp, (69, 74, 78, 81, 86, 90, 93, 98, 102, 98, 93, 90), 19.22, 1.4, .24, .16, 8, sec=2.0); chord('choir', choir, (62, 66, 69, 74), 19.22, 3.0, .62, atk=.5, rel=.6); chord('str', section, (47, 54, 62, 69), 19.22, 3.0, .56, bright=1800, atk=.3, rel=.4)
tune('flute', flute, [(1.5, 78), (.5, 76), (3, 81)], 19.375, .40, pan=.1)
# 5. up out of the grass, 22.5 to 30: the valley, the title
chug(22.5, 2.5, (57, 61, 64, 69), .20, .62, 2600); chug(22.5, 2.5, (69, 73, 76, 81), .08, .40, 3400); chord('str', section, A_, 22.5, 2.45, .85, bright=2600, atk=1.4, rel=.06); chord('choir', choir, (57, 61, 64, 69, 76), 22.5, 2.45, .85, atk=1.5, rel=.06); tune('brass', brass, [(1, 57), (1, 61), (1, 64), (1, 69)], 22.5, .55, power=.95); put('riser', swell(2.4, 801), 22.6, 0, 1.2)
for k in range(12): put('drum', drum(54 + (k % 3) * 6, .8, .8, k), 23.75 + k * B / 6, .4 * np.sin(k * 2), .10 + .035 * k)
land(25, 803, 1.05); tutti(25, P1[:2], HARM1[:2], 0, 1.0); arp('bell', harp, air4(D_), 25, 2.5, .30, sec=1.8, div=4); arp('bell', harp, air4(G_), 27.5, 2.5, .28, sec=1.8, div=4); beat(25, 'X.....x.X...x...', .62); beat(27.5, 'X.....x.X..xxxxx', .55)
# 6. the chase, 30 to 37.5: everything runs
for b, c in enumerate((Bm, G_, A_)):
    t = 30 + b * BAR; chug(t, BAR, (c[2], c[3], c[4], c[3]), .52 + .06 * b, .60 + .08 * b, 3000); chug(t, BAR, up((c[3], c[4], c[2] + 12, c[4]), 12), .28 + .06 * b, .34 + .08 * b, 4200); chord('str', section, c[:3], t, 2.4, .62, bright=1600, atk=.05, rel=.2); chord('brass', brass, c[1:4], t, 1.0, .40 + .1 * b, power=.8); beat(t, ('X..x..x.X..x..x.', 'X..x..x.X..x..xx', 'X.xx.x.xX.xxxxxx')[b], .74)
    for i in range(16): put('tick', tick(i % 9, 6800), t + i * B / 4, .45, .16 * (1.5 if i % 4 == 2 else .8))
tune('flute', flute, [(.5, 78), (.5, 76), (1, 81), (.5, 78), (.5, 83), (1, 81), (.5, 79), (.5, 78), (1, 74), (.5, 79), (.5, 83), (1, 86), (.5, 85), (.5, 83), (1, 81), (.5, 85), (.5, 88), (1, 93)], 30, .34, pan=.2); tune('str', section, [(b, m) for b, m in mel(P1[2:])] , 32.5, .46, bright=4600, atk=.05, rel=.2); put('riser', swell(1.5, 805), 35.9, 0, .9)
# 7. flowers through a long lens, 37.5 to 42.5
chord('str', section, (43, 55, 62, 66, 71), 37.5, 2.45, .62, bright=1500, atk=.25, rel=.6); chord('str', section, (42, 54, 62, 69), 40, 2.45, .58, bright=1400, atk=.4, rel=.6); key('piano', mel(P2[:2]), 37.5, .52); arp('bell', harp, air4(G_), 37.5, 2.5, .22, sec=1.8); arp('bell', harp, air4(D_), 40, 2.5, .22, sec=1.8); chord('choir', choir, (66, 71, 74), 38, 4.0, .36, atk=1.4, rel=.8, bright=.5)
# 8. poppies, 42.5 to 47.5
tune('str', section, mel(P2[2:]), 42.5, .62, bright=3400, atk=.08, rel=.4); tune('flute', flute, [(b, m + 12) for b, m in mel(P2[2:])], 42.5, .20, pan=.3); chord('str', section, Em, 42.5, 2.4, .60, bright=1700, atk=.15, rel=.4); chord('str', section, A_, 45, 2.4, .60, bright=1800, atk=.15, rel=.3); arp('bell', harp, air4(Em), 42.5, 2.5, .26, sec=1.6); arp('bell', harp, air4(A_), 45, 2.5, .28, sec=1.6)
# 9. the butterfly, 47.5 to 50: on tiptoe; then hundreds
for i, m in enumerate((62, 69, 74, 69, 66, 74, 78)): put('lead', pizz(m), 47.5 + i * B / 2, .3 * np.sin(i * 1.3), .55)
tune('flute', flute, [(.5, None), (.5, 86), (.5, 90), (.5, 88), (.75, 93)], 47.5, .26, pan=.2); arp('bell', harp, (74, 78, 81, 86, 88, 90, 93, 98), 49.66, .34, .30, .5, 14, sec=1.6)
for b, c in enumerate((D_, G_)):
    t = 50 + b * BAR; arp('bell', harp, air4(c), t, BAR, .34, sec=1.4, div=4); chug(t, BAR, up((c[3], c[4], c[2] + 12, c[4]), 12), .24, .34, 3800); chord('str', section, c, t, 2.4, .62, bright=2000, atk=.08, rel=.3); chord('choir', choir, up(c[2:], 12), t, 2.4, .50 + .1 * b, atk=.3, rel=.4); beat(t, 'x...x...x..xx...', .45)
    for i in range(8): put('lead', pizz(c[(1, 3, 4, 3)[i % 4]] + 12), t + i * B / 2, .4 * np.sin(i), .42)
tune('flute', flute, [(1.5, 90), (.5, 88), (2, 93), (1.5, 91), (.5, 90), (2, 86)], 50, .24, pan=-.2); tune('str', section, mel(P1[:2]), 50, .40, bright=4200, atk=.08, rel=.3); put('riser', swell(1.6, 807), 53.3, 0, 1.0)
# 10. waves over the hill, 55 to 60
land(55, 809, 1.1); tutti(55, P2[:2], HARM2[:2], 0, 1.05); [(chug(55 + b * BAR, BAR, (c[2], c[3], c[4], c[3]), .32, .36, 3000), arp('bell', harp, air4(c), 55 + b * BAR, BAR, .30, sec=1.5, div=4)) for b, c in enumerate(HARM2[:2])]; beat(55, 'X..x..x.X.x.X.xx', .74); beat(57.5, 'X..x..x.X.......', .70)
# 11. the lake, 60 to 67.5: a horn over still water
put('bass', sub(37, 3.2, 1.0), 60, 0, .30); chord('str', section, (50, 57, 64, 69), 60, 5.0, .40, bright=800, atk=1.4, rel=.8); chord('choir', choir, (57, 62, 64, 69), 60.4, 4.4, .42, atk=1.6, rel=1.0, bright=.35); tune('brass', brass, [(1.5, 66), (.5, 64), (2, 69), (1.5, 67), (.5, 66), (2, 62)], 60.3, .40, power=.45, rel=.6); put('bell', glass(93, 3), 62.4, .4, .16)
chord('str', section, (35, 47, 54, 59, 62), 65, 2.45, .62, bright=700, atk=1.4, rel=.08); [put('drum', drum(46, 1.2, .5, k), 65.9 + k * B / 4, 0, .10 + .05 * k) for k in range(10)]; put('riser', swell(1.7, 811), 65.75, 0, 1.1)
# 12. the storm, 67.5 to 77.5: B minor
land(67.5, 813, .85); STORMY = (Bm, (43, 55, 59, 62, 66))
for b, c in enumerate(STORMY):
    t = 67.5 + b * BAR; chug(t, BAR, (c[1], c[2], c[1], c[3], c[1], c[2], c[4], c[3]), .70, .85, 3400); chug(t, BAR, up((c[2], c[3], c[4], c[3]), 12), .40, .55, 4200); chord('brass', brass, c[:4], t, 1.1, .75, power=1.1, rel=.25); chord('brass', brass, up(c[:4], (-1, 2)[b]), t + 1.25, 1.1, .80, power=1.2, rel=.2); chord('str', section, c, t, 2.4, .75, bright=2600, atk=.04, rel=.1); chord('choir', choir, up(c[1:4], 12), t, 2.4, .8, atk=.1, rel=.15); beat(t, 'X.xxX.x.X.xxX.xx', .85)
tune('brass', brass, [(1.5, 66), (.5, 64), (2, 71), (1.5, 69), (.5, 67), (2, 61)], 67.5, .85, power=1.2); land(68.75, 815, .75); land(71.25, 817, .8)
chord('str', section, (35, 47, 54, 62), 72.5, 4.8, .46, bright=700, atk=.3, rel=.4); key('piano', [(1.52, 78), (1.6, 76), (.96, 74), (1.28, 73), (.64, 71), (2, 66)], 72.5, .42, ped=2.6)      # the tune, dropped a note at a time
chord('choir', choir, (54, 59, 62), 73, 4.0, .34, atk=1.4, rel=.6, bright=.3); put('riser', swell(1.8, 819), 75.7, 0, .8); chord('str', section, (57, 61, 64, 69, 73), 76.25, 1.2, .55, bright=2200, atk=1.0, rel=.05)
# 13. the sun again, 77.5 to 82.5
put('cym', crash(821, 5), 77.5, 0, .8); put('fx', boom(5, 822), 77.5, 0, .5); chord('str', section, D_, 77.5, 2.45, .90, bright=2600, atk=.10, rel=.5); chord('str', section, G_, 80, 2.45, .80, bright=2200, atk=.2, rel=.6); chord('choir', choir, (62, 66, 69, 74, 78), 77.5, 2.4, .85, atk=.2, rel=.6); chord('choir', choir, (62, 67, 71, 74), 80, 2.4, .66, atk=.3, rel=.8)
tune('str', section, mel(P2[:2]), 77.5, .66, bright=4400, atk=.07, rel=.5); tune('brass', brass, [(b, m - 12) for b, m in mel(P2[:2])], 77.5, .42, power=.8); arp('bell', harp, air4(D_), 77.5, 2.5, .34, sec=1.8, div=4); arp('bell', harp, air4(G_), 80, 2.5, .26, sec=1.8, div=4)
# 14. dusk, 82.5 to 87.5: one flute
chord('str', section, (47, 54, 62, 66), 82.5, 2.5, .40, bright=1000, atk=.8, rel=.6); chord('str', section, (43, 55, 62, 69), 85, 2.5, .44, bright=1200, atk=.6, rel=.8); tune('flute', flute, mel([P2[2], [(1.5, 76), (2.3, 74)]]), 82.5, .44, pan=-.1); arp('bell', harp, (62, 66, 69, 74, 78, 81, 86, 90), 85.55, 1.2, .22, .30, 6, sec=2)
# 15. fireflies, 87.5 to 95: a bright fourth, G sharp over D
for b, c in enumerate(((38, 57, 62, 68, 73), (40, 59, 64, 68, 71), (45, 57, 64, 69, 73))):
    t = 87.5 + b * BAR; chord('choir', choir, c[1:], t, 2.5, .72 + .12 * b, atk=.6, rel=1.0, bright=.7); chord('str', section, (c[0], c[0] + 12, c[2]), t, 2.5, .44 + .05 * b, bright=700, atk=.4, rel=.7); arp('bell', harp, up((c[1], c[3], c[4], c[2] + 12, c[4], c[3]), 12), t, BAR, .20 + .04 * b, None, 3, sec=1.8)
tune('str', section, [(3, 85), (1, 86), (2, 83), (2, 80), (3, 81), (1, 80)], 87.5, .24, bright=3000, atk=.5, rel=.6); put('fx', boom(6, 825), 87.5, 0, .28)
# 16. the landing, 95 to 100: the piano comes down and stops
key('piano', [(1.5, 78), (.5, 76), (1.5, 74), (.62, 69), ], 95, .46, ped=3); key('piano', [(4, (43, 55))], 95, .24, ped=3.6); key('piano', [(4, (38, 50, 62))], 97.9, .46, ped=2.6); chord('str', section, (55, 62, 66), 95, 2.7, .28, bright=800, atk=1.2, rel=.5); put('bell', glass(90, 3), 98.6, .2, .18)
# 17. a year in ten seconds, 100 to 110: each bar more
YEARS = (Bm, G_, D_, up((45, 57, 61, 64, 69), 2))          # the last chord leads up a step, to E
for b, c in enumerate(YEARS):
    t = 100 + b * BAR; g = .26 + .13 * b; q = (c[1], c[2], c[3], c[2]); chug(t, BAR, q, g, g + .12, 2000 + 450 * b); chug(t, BAR, up((c[3], c[4], c[3] + 12, c[4]), 0), .10 + .12 * b, .20 + .12 * b, 2800 + 450 * b); chord('str', section, (c[0], c[1], c[3]), t, 2.45, .44 + .12 * b, bright=900 + 450 * b, atk=.08, rel=.15); arp('piano', piano, (c[1], c[2], c[3], c[4], c[3] + 12, c[4], c[3], c[2]), t, BAR, .20 + .06 * b, None, 4, sec=1.2, v=.5)
    if b: chord('choir', choir, [m + 12 for m in c[1:4]], t, 2.4, .24 + .20 * b, atk=.3, rel=.12); beat(t, ('', 'x.......x.......', 'X...x...X...x.x.', 'X..x..x.xxxxxxxx')[b], .35 + .15 * b)
    for i in range(16): put('tick', tick(i % 9, 6800), t + i * B / 4, .45, (.06 + .04 * b) * (1.5 if i % 4 == 2 else .8))
tune('brass', brass, [(3, 66), (1, 69), (3, 71), (1, 74), (3, 69), (1, 74), (1, 71), (1, 75), (1.4, 78)], 100, .52, power=.95); tune('str', section, [(2, 78), (2, 81), (1, 83), (1, 87), (1.4, 90)], 105, .52, bright=4400, atk=.05, rel=.12); put('cym', crash(831, 4), 105.3, 0, .5); put('riser', swell(2.4, 833), 107.4, 0, 1.3)
# 18. the whole meadow, 110 to 120: everybody, a step higher
land(110, 835, 1.25); tutti(110, P1[:1] + P2[1:3], (D_, Bm, G_), 2, 1.16)
for b, c in enumerate((D_, Bm, G_)):
    t = 110 + b * BAR; c = up(c, 2); chug(t, BAR, (c[2], c[3], c[4], c[3]), .32, .36, 3000); chug(t, BAR, up((c[3], c[4], c[2] + 12, c[4]), 12), .20, .24, 4200); arp('bell', harp, air4(c), t, BAR, .32, sec=1.5, div=4); beat(t, ('X.xxX.x.X.xxX.xx', 'X.xxX.x.X.xxXxXX', 'X..xX.x.X...x...')[b], .78); put('cym', crash(840 + b, 4), t, 0, (0, .7, .5)[b])
    for i in range(16): put('tick', tick(i % 9, 6800), t + i * B / 4, .45, .18 * (1.5 if i % 4 == 2 else .8))
put('fx', boom(4, 845), 117.5, 0, .5); chord('str', section, (40, 52, 59, 64, 68, 76), 117.5, 1.3, .80, bright=2400, atk=.06, rel=1.1); chord('choir', choir, (64, 68, 71, 76), 117.5, 1.2, .80, atk=.08, rel=1.1); key('piano', [(1.5, 78), (2, 76)], 117.5, .54, ped=2.2); arp('bell', harp, (64, 71, 76, 80, 83, 88, 92, 95), 118.4, .8, .24, .14, 6, sec=1.2); put('bell', glass(88, 1.6), 118.44, .2, .20)

# ---------------- rooms and mix ----------------
print('score', round(time.time() - T0), 's', flush=True)
def hall(sec, bright, seed): n = int(sec * FS); u = np.arange(n) / FS; return np.vstack([filt(noise(n, seed + c) * np.exp(-u * 6.9 / sec) * np.minimum(u / .018, 1), lambda f: low(bright, 1)(f) * high(140, 2)(f)) for c in (0, 1)]) / np.sqrt(FS * sec / 14)
def conv(x, h): n = quick(x.shape[1] + h.shape[1]); return np.vstack([np.fft.irfft(np.fft.rfft(a, n) * np.fft.rfft(b, n), n)[:x.shape[1]] for a, b in zip(x, h)]).astype('f4')
R1, R2 = hall(2.6, 5200, 300).astype('f4'), hall(4.6, 2600, 310).astype('f4')
G = {'air': (.98, .05, 0), 'leaf': (.80, .07, 0), 'rain': (.34, .04, 0), 'thunder': (.60, .14, .22), 'drip': (.85, .34, .34), 'grit': (1.0, .16, .06), 'life': (2.0, .74, .70), 'wing': (.70, .10, 0), 'fx': (.50, .14, .09), 'piano': (1.05, .34, .30), 'str': (1.1, .42, .17), 'brass': (.60, .27, .13), 'choir': (.95, .37, .42), 'flute': (.8, .35, .45), 'bell': (.95, .3, .5), 'lead': (.9, .30, .15), 'bass': (.42, 0, 0), 'drum': (.52, .16, .05), 'cym': (.50, .2, .1), 'tick': (.7, .2, 0), 'riser': (.52, .15, .12)}      # dry, room, big hall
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
