"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/shots.json (written by node src/render.mjs film), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   96 beats a minute, the grid the picture is cut to: one beat = 15 frames, one bar = 2.5 seconds. D major with few notes, like a garden.
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; FS = 48000; FPS = 24; L = json.load(open(os.path.join(work, 'shots.json'))); S = {}; T = 0
for i, n in L: S[i] = T / FPS; T += n
T /= FPS; N = int(T * FS); B = .625; BAR = 2.5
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
def heart(g=1.): u = U(.9); a = np.sin(2 * np.pi * (46 * u + 1.0 * (1 - np.exp(-u / .03)))) * np.exp(-u / .085); v = np.maximum(u - .27, 0); return g * np.tanh(1.7 * (a + .72 * np.where(u > .27, np.sin(2 * np.pi * (41 * v + .8 * (1 - np.exp(-v / .03)))) * np.exp(-v / .10), 0)))
def rumble(sec, seed, c=70): n = int(sec * FS); return np.vstack([filt(noise(n, seed + q), lambda f: band(f, c, .9) + .25 * band(f, c * 3, .8)) for q in (0, 1)]) * 1.6
def boom(sec=6., seed=1): u = U(sec); return np.vstack([np.tanh(2.6 * np.sin(2 * np.pi * (27 * u + 9 * (1 - np.exp(-u / .22)))) * np.exp(-u / 1.5)) * 1.1 + filt(noise(len(u), seed + c), lambda f: band(f, 160, 1.6)) * np.exp(-u / .7) * 2.2 + filt(noise(len(u), seed + 9 + c), lambda f: high(1800, 1)(f)) * np.exp(-u / .35) * .35 for c in (0, 1)]) * np.minimum(u / .002, 1)
def endless(sec, up=1, rate=.16, f0=55.):                      # tones that seem to rise for ever: each octave fades in at the bottom and out at the top
    u = U(sec); x = np.zeros((2, len(u)))
    for k in range(8):
        p = (k / 8 + up * rate * u / 8 * (1 + .9 * u / sec)) % 1; f = f0 * 2 ** (p * 7); a = np.sin(np.pi * p) ** 2; ph = 2 * np.pi * np.cumsum(f) / FS; x[0] += a * np.sin(ph) + .3 * a * np.sin(2 * ph); x[1] += a * np.sin(ph * 1.003) + .3 * a * np.sin(2.006 * ph)
    return x * .22
def swell(sec, seed): n = int(sec * FS); u = np.arange(n) / n; return np.vstack([shaped(seed + c, lambda f, k: band(f, 300 * 14 ** np.clip(k * FS / n, 0, 1), 1.3), n) for c in (0, 1)]) * u ** 3.2
def crash(seed, sec=3.5): u = U(sec); return np.vstack([filt(noise(len(u), seed + c), lambda f: high(2600, 1)(f) * low(12000, 1)(f)) for c in (0, 1)]) * np.exp(-u / .8) * np.minimum(u / .002, 1) * .5

def chord(bus, inst, ms, when, sec, g=1., **k):
    for i, m in enumerate(ms): put(bus, inst(m, sec, **k), when, (i / max(1, len(ms) - 1) - .5) * .5, g / np.sqrt(len(ms)))
def tune(bus, inst, notes, when, g=1., pan=0., **k):       # notes: (beats, midi number or None)
    for b, m in notes:
        if m: put(bus, inst(m, b * B * .98, **k), when, pan, g)
        when += b * B
def koto(m, sec=2.2, bend=0., hard=1.):                    # plucked string: a burst of noise runs round a loop as long as the note, and dulls on the way
    key = ('t', m, sec, bend, hard)
    if key not in memo:
        f = hz(m); n = int(sec * FS); u = np.arange(n) / FS; x = np.zeros(n); r = np.random.default_rng(m)
        for h in range(1, 22):
            if f * h > 11000: break
            a = abs(np.sin(np.pi * h * .13)) / h ** .75; ff = f * h * np.sqrt(1 + .00012 * h * h); x += a * np.sin(2 * np.pi * ff * (u + bend * .02 * (1 - np.exp(-u / .06))) + r.random() * .4) * np.exp(-u * (1.1 + .42 * h * hard ** -1) * (f / 330) ** .55)
        memo[key] = (x * .42 + filt(noise(n, m) * np.exp(-u / .004), lambda q: band(q, 2600, .9)) * .5 * hard) * np.minimum(u / .0008, 1) * fade(n, 0, .15)
    return memo[key]
def flute(m, sec, slide=-.6, breath_=1., vib=1.):                 # bamboo flute: a nearly pure tone that arrives from below, wrapped in breath
    n = int((sec + .25) * FS); u = np.arange(n) / FS; f = hz(m) * 2 ** ((slide * np.exp(-u / .055) + vib * .16 * np.sin(2 * np.pi * (4.9 + .3 * np.sin(u)) * u) * sm(.25, .9, u)) / 12); p = 2 * np.pi * np.cumsum(f) / FS; e = sm(0, .07, u) * np.clip((sec + .25 - u) / .25, 0, 1) ** 1.3 * (.85 + .15 * np.sin(2 * np.pi * 4.9 * u) * sm(.3, 1, u))
    return (np.sin(p) + .22 * np.sin(2 * p) + .10 * np.sin(3 * p) + filt(noise(n, m), lambda q: band(q, hz(m) * 2, .7) + .25 * band(q, 5200, .8)) * breath_ * (.10 + .5 * np.exp(-u / .05))) * e * .42
def taiko(f0=58, sec=1.3, hard=1., seed=1): return drum(f0, sec, hard, seed)

# ---------------- water, birds, insects ----------------
def plink(f, sec=.12, rise=.8, seed=0):                    # a drop: the bubble it drags down rings, and its note rises as the bubble nears the surface
    u = U(sec * 5); return np.sin(2 * np.pi * f * (u + rise * u * u / (sec * 6))) * np.exp(-u / sec) * np.minimum(u / .0012, 1)
def drop(f=900, seed=0, deep=1.): u = U(.7); x = np.zeros(len(u)); y = filt(noise(480, seed), lambda q: band(q, 3500, 1.)) * np.exp(-np.arange(480) / 60) * .35; x[:480] += y; z = plink(f, .055, .9); i = int(.022 * FS); x[i:i + len(z)] += z[:len(x) - i]; w = plink(f * 1.52, .03, .7); i = int(.075 * FS); x[i:i + len(w)] += w * .4; return x * deep
def bubbles(sec, rate, seed, lo=400, hi=2600, env=None):          # many small bubbles make a brook
    r = np.random.default_rng(seed); n = int(sec * FS); x = np.zeros((2, n + FS)); env = env or (lambda t: 1.)
    for _ in range(int(rate * sec)):
        t = r.random() * sec; f = lo * (hi / lo) ** r.random(); z = plink(f, r.uniform(.008, .035) * (900 / f) ** .4, r.uniform(.2, 1.4)) * r.random() ** 2 * env(t); i = int(t * FS); a = r.random(); x[0, i:i + len(z)] += z[:n + FS - i] * np.sqrt(1 - a); x[1, i:i + len(z)] += z[:n + FS - i] * np.sqrt(a)
    return x[:, :n]
def splash(sec, seed, bright=1., slow=1.):                        # a body through the surface: a slap, a sheet, then rain
    n = int(sec * FS); u = np.arange(n) / FS / slow; a = np.vstack([shaped(seed + c, lambda f, k: band(f, (900 + 2600 * np.exp(-k / slow / .25)) / slow ** .5 * bright, 1.3) + .5 * band(f, 260 / slow ** .5, .8), n) for c in (0, 1)]) * (np.exp(-u / .10) * 1.3 + .55 * np.exp(-((u - .28) / .22) ** 2) + .20 * np.exp(-u / .8)) * np.minimum(u / .004, 1)
    return a + bubbles(sec, 160 / slow ** .5, seed + 5, 300 / slow ** .4, 2400 / slow ** .4, lambda t: .9 * np.exp(-t / slow / .9)) * .8
def bird(kind, seed):
    r = np.random.default_rng(seed); out = np.zeros(int(2.6 * FS)); t = 0.
    for k in range((5, 9, 3)[kind]):
        d = (.13, .055, .34)[kind] * r.uniform(.8, 1.2); u = U(d); q = u / d; f = ((3300 + 900 * np.sin(np.pi * q * (1 + k % 2)) + 260 * k % 700), (5200 - 1400 * q), (2500 + 420 * np.sin(2 * np.pi * (1.2 * q + .2 * k))))[kind]; z = np.sin(2 * np.pi * np.cumsum(f * np.ones(len(u))) / FS + .4 * np.sin(2 * np.pi * 31 * u)) * np.sin(np.pi * q) ** 1.2; i = int(t * FS); z = z[:len(out) - i]; out[i:i + len(z)] += z * r.uniform(.6, 1.); t += d + (.07, .035, .12)[kind]
    return out
def cricket(sec, f, seed, rate=2.1): u = U(sec); g = (np.sin(2 * np.pi * rate * u + seed) > .1) * 1.; g = np.convolve(g, np.ones(480) / 480, 'same'); return np.sin(2 * np.pi * f * u) * (.5 + .5 * np.sin(2 * np.pi * 38 * u)) ** 2 * g * slowly(.5, seed, .4, 1, u) * 2.2
def swish(sec, seed, c=700, g=1.): n = int(sec * FS); q = np.arange(n) / n; x = shaped(seed, lambda f, k: band(f, c * (.6 + .9 * np.sin(np.pi * np.clip(k * FS / n, 0, 1))), .9), n) * np.sin(np.pi * q) ** 2; return x * g        # a tail pushes water
def env(pts): return np.interp(np.arange(N) / FS, [p[0] for p in pts], [p[1] for p in pts])
def stereo(seed, shape, n): return np.vstack([shaped(seed + c, shape, n) for c in (0, 1)])

W_, LIP_, FALL, SPL, BEL, TOP, SWIM, EYE, LEAF, KISS, R1_, R2_, R3_, LEAP, CRASH, NIGHT = (S[k] for k in ('wide', 'lip', 'fall', 'splash', 'below', 'top', 'swim', 'eye', 'leaf', 'kiss', 'race1', 'race2', 'race3', 'leap', 'crash', 'night'))
OUT = LEAP + 22 / 24; APEX = LEAP + 106 / 24; HIT = CRASH + 11 / 24          # frames where the fish leaves, turns and lands
e = .02
# ---------------- the garden, all the way through; under water it is cut off ----------------
air = env([(0, 0), (.8, 1), (LIP_, 1), (LIP_ + .5, .6), (FALL, .35), (FALL + .6, .06), (SPL, .05), (SPL + 2, .10), (BEL - e, .2), (BEL, 0), (TOP - e, 0), (TOP, .9), (SWIM - e, .9), (SWIM, 0), (LEAF - e, 0), (LEAF, .9), (KISS - e, .8), (KISS, 0), (R2_ - e, 0), (R2_, .7), (R3_ - e, .7), (R3_, 0), (LEAP - e, 0), (LEAP, .8), (OUT, .7), (OUT + .5, .10), (APEX, .05), (HIT, .12), (HIT + 1.2, .8), (NIGHT, .9), (NIGHT + 4, .5), (T - .6, .45), (T, 0)])
put('air', stereo(11, lambda f, k: .5 * band(f, 480 + 180 * np.sin(k * .7), 1.) + .35 * band(f, 2600 + 700 * np.sin(k * .5 + 1), 1.) + .10 * band(f, 6200, .7), N) * air * (.8 + .2 * slowly(.6, 12, 0, 1, np.arange(N) / FS)), 0, 0, .34)
brook = bubbles(T, 34, 20, 500, 3200); put('air', brook * air, 0, 0, .30)
day = [(1, .5, 0), (0, 1.5, .6), (2, 2.9, -.7), (1, 4.3, -.2), (0, 5.6, -.6), (2, TOP + .5, .7), (1, TOP + 2.3, -.5), (0, TOP + 3.6, .3), (2, LEAF + .4, -.7), (0, LEAF + 2.2, .6), (1, LEAF + 3.6, .1), (1, LEAP + .15, .6), (0, HIT + 1.9, -.5), (2, HIT + 2.6, .6), (1, NIGHT + .8, .2)]
for i, (k, t, p) in enumerate(day): put('birds', bird(k, 30 + i), t, p, (.13, .08, .10)[k])
under = env([(0, 0), (BEL - e, 0), (BEL, 1), (TOP - e, 1), (TOP, 0), (SWIM - e, 0), (SWIM, 1), (LEAF - e, 1), (LEAF, 0), (KISS - e, 0), (KISS, 1), (R2_ - e, 1), (R2_, 0), (R3_ - e, 0), (R3_, 1), (LEAP - e, 1), (LEAP, 0), (T, 0)])
put('water', stereo(41, lambda f, k: band(f, 110, .9) + .45 * band(f, 330 + 90 * np.sin(k * 1.1), .7) + .05 * band(f, 1500, .8), N) * under * (.75 + .25 * slowly(1.1, 43, 0, 1, np.arange(N) / FS)), 0, 0, .62); put('water', bubbles(T, 9, 44, 240, 900) * under, 0, 0, .30)
night = env([(0, 0), (NIGHT + 2.6, 0), (NIGHT + 5.4, 1), (T - .7, .9), (T, 0)]); [put('birds', cricket(T, f, i + 1, r) * night, 0, p, g) for i, (f, r, p, g) in enumerate(((4350, 1.9, -.7, .030), (4720, 2.3, .6, .026), (3900, 1.4, .1, .018)))]
# drips of the spout, on the picture's own clock
[put('drops', drop(700 + 260 * (k % 3), 50 + k), t, .0, .34) for k, t in enumerate((2.45, 4.15))]          # wide: every 1.7 s from .75
put('drops', drop(820, 49), .75, 0, .34); [put('drops', drop(760 + 140 * (k % 2), 60 + k), t, -.2, .20) for k, t in enumerate((TOP + .9, TOP + 2.6, TOP + 4.3, LEAF + 1.4, LEAF + 3.1, NIGHT + 1.15, NIGHT + 2.85, NIGHT + 4.55, NIGHT + 6.25, NIGHT + 7.95))]

# ---------------- music ----------------
D_, Bm, G_, A_, Em, Fs = (50, 57, 62, 66), (47, 54, 62, 66), (43, 55, 62, 66), (45, 57, 61, 64), (52, 55, 59, 66), (42, 54, 61, 64)
# 1. the basin
chord('str', section, (38, 50, 57, 64), W_ + .6, 4.6, .42, bright=700, atk=1.6, rel=1.2); [put('koto', koto(m, 3.2, b), W_ + t, p, g) for m, t, p, g, b in ((62, 1.25, -.3, .55, 0), (69, 1.875, .1, .5, 0), (76, 2.5, .3, .5, .3), (74, 3.125, .2, .42, 0), (69, 3.75, -.1, .4, 0), (66, 4.375, -.3, .4, 0))]; put('flute', flute(81, 1.7), W_ + 3.3, .25, .30)
# 2. a drop makes up its mind
t = LIP_; chord('str', section, (57, 64, 69), t, 2.7, .30, bright=1500, atk=1.2, rel=.3); put('glass', glass(88, 4), t + .3, -.4, .16); put('glass', glass(93, 4), t + 1.55, .4, .16); [put('low', heart(.55 + .1 * k), t + .1 + k * 1.25, 0, .55) for k in range(2)]; put('riser', swell(1.5, 70), t + 1.12, 0, .30)
put('drops', plink(1500, .05, 1.2), t + 2.62, 0, .30); put('fx', whoosh(1.9, 2400, 260, 71, .8, .25), t + 2.6, 0, .30)
# 3. and falls
t = FALL; put('riser', endless(2.5, -1, .45, 60)[:, ::1] * sm(0, .6, U(2.5)) * 1., t, 0, .55); put('glass', glass(86, 3), t + .1, .3, .22); put('glass', glass(93, 3), t + .9, -.3, .20); put('glass', glass(98, 3), t + 1.7, .2, .18); put('riser', swell(2.45, 72), t, 0, .42); [put('low', heart(.7), t + k * 1.25, 0, .6) for k in range(2)]
# 4. the crown, the jet
t = SPL; put('fx', boom(5, 80), t, 0, .85); put('fx', plink(120, .5, 1.1), t + .06, 0, 1.0); put('fx', plink(236, .30, 1.2), t + .16, .1, .40); put('fx', splash(3.2, 81, .55, 5.), t, 0, .55)
chord('choir', choir, (62, 66, 69, 76), t + .02, 2.3, .62, atk=.12, rel=1.2); chord('str', section, (38, 50, 57, 64, 66), t, 2.45, .72, bright=1700, atk=.1, rel=.6); chord('choir', choir, (59, 66, 71, 74), t + 2.5, 2.4, .62, atk=.3, rel=.8); chord('str', section, (35, 47, 54, 62, 66), t + 2.5, 2.45, .72, bright=2100, atk=.15, rel=.5)
[put('koto', koto(m, 2.4), t + k * .3125, .6 * np.sin(k * 1.1), .42) for k, m in enumerate((62, 69, 74, 76, 78, 81, 78, 76, 59, 66, 71, 74, 78, 83, 81, 78))]; put('fx', whoosh(2.2, 160, 520, 82, .9, .7), t + .9, 0, .55); put('fx', plink(310, .20, 1.3), t + 3.14, 0, .85); put('glass', glass(98, 3), t + 3.14, .1, .30); put('fx', plink(210, .32, 1.1), t + 4.35, 0, .65)
# 5. the same from below
t = BEL; w = t + .33; put('fx', filt(drop(420, 83, 1.4), low(900, 2)), w, -.2, 1.3); put('fx', boom(3, 84), w, 0, .35); chord('choir', choir, (55, 62, 66, 69), t, 2.4, .66, atk=.3, rel=.8, bright=.4); chord('choir', choir, (57, 61, 64, 69), t + 2.5, 2.4, .66, atk=.3, rel=.8, bright=.4); chord('str', section, (43, 50, 59), t, 2.45, .5, bright=600, atk=.3); chord('str', section, (45, 52, 57), t + 2.5, 2.4, .5, bright=700, atk=.3)
tune('flute', flute, [(1, None), (2, 74), (1, 78), (2.5, 76), (1.5, 73)], t, .34, .1); [put('water', swish(.9, 85 + k, 420), t + .8 + k * 1.05, (-.6, .5, -.2, .4)[k], 1.1) for k in range(4)]
# 6. the clock of five fish
t = TOP
for i in range(32): c = (D_, D_, Bm, G_)[i // 8]; put('koto', koto((c[1], c[2], c[3], c[2] + 12, c[3], c[2], c[1] + 12, c[3])[i % 8] + 12, 1.3), t + i * .15625, .65 * np.sin(i * .785), .33 * (1.25 if i % 4 == 0 else .85)); put('perc', tick(i % 5, 2600 + 900 * (i % 2)), t + i * .15625, -.65 * np.sin(i * .785), .16 if i % 2 else .26)
for k in range(8): put('low', taiko(66, .7, .35, k), t + k * B, 0, .30 + .03 * k)
for c, x in ((D_, 0), (Bm, 2.5), (G_, 3.75)): chord('str', section, (c[0] - 12 if c[0] > 47 else c[0],) + c[1:], t + x, 2.4 if x == 0 else 1.24, .55, bright=1500, atk=.08, rel=.3)
tune('flute', flute, [(1.5, 81), (.5, 78), (2, 76), (1, 74), (1, 78), (2, 71)], t, .42, .15)
# 7. the red and white one
t = SWIM; [chord('str', section, (c[0],) + c[1:] + (c[2] + 12,), t + x, d, .60, bright=1300, atk=.25, rel=.5) for c, x, d in ((D_, 0, 2.5), (A_, 2.5, 1.25), (G_, 3.75, 2.45))]; chord('choir', choir, (62, 66, 69), t, 2.5, .42, bright=.5); chord('choir', choir, (62, 67, 71), t + 3.75, 2.3, .42, bright=.5)
tune('lead', section, [(3, 78), (1, 81), (2, 76), (1, 74), (1, 71), (2, 74)], t, .62, .05, bright=2600, atk=.12, rel=.4); [put('koto', koto(m, 1.8), t + k * .3125, .5 * np.sin(k), .26) for k, m in enumerate((62, 66, 69, 74, 78, 74, 69, 66, 57, 61, 64, 69, 55, 62, 67, 71, 74, 71, 67, 62))]; [put('water', swish(.8, 90 + k, 380), t + k * 1.0, .4 * (-1) ** k, .9) for k in range(6)]
# 8. it looks back
t = EYE; chord('str', section, (54, 61, 66, 73), t, 2.45, .42, bright=1000, atk=.4, rel=.4); [put('low', heart(1.), t + .15 + k * 1.25, 0, .85) for k in range(2)]; put('glass', glass(90, 3), t + .62, .2, .28); put('glass', glass(85, 3), t + 1.87, -.2, .24); put('water', bubbles(2.4, 14, 95, 500, 1500), t, .3, .7)
# 9. a leaf
t = LEAF
for k in range(22): x = .15 + 3.1 * (k / 22) ** .92; put('koto', koto((90, 88, 86, 83, 81, 78, 76, 74, 71, 69, 66, 64, 62, 64, 66, 69, 71, 69, 66, 64, 62, 57)[k], 1.8), t + x, .7 * np.sin(k * .55), .30)
chord('str', section, (43, 55, 62, 66, 69), t, 2.45, .46, bright=1500, atk=.6, rel=.6); chord('str', section, (45, 57, 62, 64), t + 2.5, 2.4, .46, bright=1200, atk=.4, rel=.5); tune('flute', flute, [(1, None), (2, 83), (1, 81), (2.6, 78)], t, .34, -.15); put('fx', whoosh(3.2, 900, 1500, 96, .8, .5), t + .1, .2, .22); w = t + 3.35; put('drops', drop(520, 97), w, .0, .55); put('glass', glass(86, 4), w, 0, .42); put('glass', glass(93, 4), w + .02, .2, .22); put('low', taiko(60, 1., .3, 98), w, 0, .30)
# 10. what is it?
t = KISS; pz = [(0, 62), (.625, 66), (1.25, 69), (1.5625, 71), (1.875, 74), (2.1875, 76)]; [put('koto', koto(m, .9, 0, 1.4), t + x, .3 * (-1) ** k, .46) for k, (x, m) in enumerate(pz)]; chord('str', section, (50, 57, 62), t, 2.2, .30, bright=700, atk=.4, rel=.2); w = t + 2.35; put('fx', plink(640, .06, 1.6), w, 0, .85); put('fx', plink(980, .04, 1.6), w + .20, .1, .40); put('glass', glass(90, 3), w, 0, .36); put('glass', glass(95, 3), w + .2, .1, .20)
[put('water', swish(.6, 100 + k, 420), t + k * .5, .3 * (-1) ** k, .8) for k in range(4)]; [put('low', taiko(54, .9, .6, k), t + 2.8125 + k * .15625, .2 * (-1) ** k, .30 + .09 * k) for k in range(6)]; put('riser', swell(1.3, 104), t + 2.45, 0, .75)
# 11-13. the chase
t = R1_; put('fx', boom(3, 110), t, 0, .55); put('cym', crash(111, 2.5), t, 0, .5); SEQ = (Bm, G_, D_, A_, Bm, A_); fig = (0, 0, 7, 0, 12, 0, 7, 10)
for i in range(48):
    c = SEQ[i // 8]; w = t + i * .15625; g = .55 + .45 * i / 48; r = c[0] + (12 if c[0] < 45 else 0); put('spic', spic(r + (0, 0, 12, 0, 7, 0, 12, 7)[i % 8], 1700 + 40 * i), w, -.25, .62 * g * (1.3 if i % 4 == 0 else .8)); put('spic', spic((c[1], c[2], c[3], c[2])[i % 4] + 12, 2300 + 45 * i), w, .35, .50 * g); put('koto', koto((c[2], c[3], c[1] + 12, c[2] + 12)[i % 4] + 12, .7, 0, 1.3), w, .6 * np.sin(i), .22 * g)
    p = 'X..xX.x.X.xxX.xX'[i % 16]
    if p != '.': put('low', taiko(56 + 5 * (i % 3), 1.1, .8, i), w, .3 * np.sin(i * 2.1), (.95 if p == 'X' else .55) * g)
    if i % 2 or i > 31: put('perc', tick(i % 7, 3800), w, .5 * np.sin(i * 1.7), .30 * g)
[chord('brass', brass, (c[0] + 12 if c[0] < 45 else c[0], c[1], c[2]), t + k * 1.25, 1.1, .32 + .09 * k, power=.45 + .1 * k) for k, c in enumerate(SEQ)]; [chord('str', section, c[1:] + (c[2] + 12,), t + k * 1.25, 1.24, .50 + .05 * k, bright=1700 + 300 * k, atk=.05, rel=.2) for k, c in enumerate(SEQ)]
tune('lead', section, [(1.5, 78), (.5, 76), (1.5, 74), (.5, 71), (1.5, 74), (.5, 76), (2, 78), (1, 78), (1, 81), (1, 83), (1, 85)], t, .62, .05, bright=3600, atk=.04, rel=.2)
[put('water' if u else 'fx', swish(d, 120 + k, c, 1.), t + x, p, g) for k, (x, d, c, p, g, u) in enumerate(((.5, .9, 500, -.7, 1.5, 1), (.95, .9, 520, .6, 1.6, 1), (1.45, 1., 560, -.3, 1.8, 1), (2.6, .8, 1500, -.3, .6, 0), (3.3, .8, 1700, .3, .6, 0), (4., .8, 1600, 0, .6, 0), (5.3, 1., 480, -.4, 1.4, 1), (5.7, 1.3, 620, .4, 2.4, 1)))]
put('riser', endless(2.5, 1, .8, 62) * sm(-.2, 2.5, U(2.5)), R3_, 0, 1.2); put('riser', swell(3.3, 130), OUT - 3.32, 0, 1.25)
t = LEAP; [put('low', taiko(60 + 3 * k, .6, .9, k), t + x, .3 * (-1) ** k, .45 + .06 * k) for k, x in enumerate((0, .15625, .3125, .46875, .546875, .625, .703125, .78125))]; chord('str', section, (45, 57, 64, 69, 73, 76), t, .88, .85, bright=3600, atk=.05, rel=.04); chord('brass', brass, (45, 57, 64, 69), t, .86, .7, power=1., rel=.05)
# 14. out of the water: the beat stops, everything floats
t = OUT; put('fx', boom(6, 140), t, 0, 1.25); put('fx', splash(1.6, 141, 1.), t, -.3, 1.0); put('fx', splash(4.6, 142, .6, 6.), t + .1, -.2, .75); put('cym', crash(143, 5), t, 0, .9); chord('choir', choir, (62, 66, 69, 74, 78, 81), t, 2.7, 1.25, atk=.05, rel=1.6); chord('str', section, (38, 50, 57, 62, 66, 74, 78), t, 2.6, 1.05, bright=3400, atk=.04, rel=1.4); chord('brass', brass, (50, 57, 62, 66), t, 1.6, .65, power=.8, rel=1.2)
[put('koto', koto((62, 66, 69, 74, 78, 81, 86, 90)[k % 8], 2.5), t + .05 + k * .09, .7 * np.sin(k), .34 * (1 - k / 24)) for k in range(16)]
[put('drops', plink(700 + 1500 * ((k * .618) % 1), .06, .5), t + 1.2 + k * .155 + .06 * np.sin(k * 5), .8 * np.sin(k * 2.4), .10) for k in range(30)]
put('glass', glass(93, 5), APEX - .55, .1, .34); put('glass', glass(98, 5), APEX + .1, -.2, .30); put('glass', glass(102, 5), APEX + .75, .3, .20); [put('low', heart(1.), APEX - .35 + k * 1.25, 0, .85) for k in range(3)]; put('flute', flute(86, 1.9, -1.), APEX - .1, .0, .32); put('str', section(86, 3.0, 2600, .9, .1), APEX + .2, 0, .20)
put('riser', swell(2.9, 145), HIT - 2.92, 0, 1.3); put('riser', endless(1.9, 1, .8, 70) * sm(0, 1.9, U(1.9)), HIT - 1.92, 0, .9); chord('str', section, (45, 57, 61, 64, 69), HIT - 1.7, 1.66, .75, bright=2600, atk=1.2, rel=.03); chord('choir', choir, (61, 64, 69, 73), HIT - 1.7, 1.66, .7, atk=1.2, rel=.03); put('fx', whoosh(1.5, 1600, 300, 146, .9, .8), HIT - 1.3, .1, .55)
# 15. home
t = HIT; put('fx', boom(6, 150), t, 0, 1.55); put('fx', splash(3.0, 151, 1.), t, .15, 1.8); put('fx', splash(3.6, 152, .6, 3.), t + .05, .1, .8); put('cym', crash(153, 5), t, 0, 1.1)
for c, x, d in ((D_, 0, 1.25), (A_, 1.25, .625), (Bm, 1.875, .625), (G_, 2.5, 1.25)): chord('str', section, (c[0] - 12 if c[0] > 47 else c[0],) + c[1:] + (c[2] + 12, c[3] + 12), t + x, d, 1.05, bright=3600, atk=.04, rel=.5); chord('choir', choir, [m + 12 for m in c[1:]] + [c[1]], t + x, d, 1.05, atk=.06, rel=.8); chord('brass', brass, (c[0] + (12 if c[0] < 45 else 0),) + c[1:], t + x, d * .96, .62, power=.8); put('low', taiko(50, 1.5, 1., int(x * 8)), t + x, 0, 1.); put('low', taiko(70, .8, .8, 3), t + x + .3125, .3, .5)
tune('lead', section, [(1.5, 86), (.5, 90), (1, 88), (1, 85), (2, 83)], t, .85, .05, bright=4200, atk=.05, rel=.6); tune('brass', brass, [(1.5, 74), (.5, 78), (1, 76), (1, 73), (2, 71)], t, .55); [put('koto', koto((74, 78, 81, 86, 85, 81, 78, 76, 74, 78, 83, 86, 90, 86, 83, 81, 79, 74, 71, 67)[k], 1.6), t + k * .15625, .7 * np.sin(k), .34) for k in range(20)]
# 16. evening
t = NIGHT + .47; [chord('str', section, c, t + x, d, .50, bright=1100, atk=.7, rel=1.2) for c, x, d in (((43, 50, 59, 66), 0, 2.4), ((45, 52, 57, 64), 2.5, 2.4))]; [put('koto', koto(m, 3.4, b), t + x, p, .44) for x, m, p, b in ((.625, 83, -.2, 0), (1.25, 81, .2, .3), (1.875, 78, 0, 0), (2.8125, 76, -.2, 0), (3.4375, 74, .1, 0), (4.0625, 73, .2, .3), (4.6875, 69, -.1, 0))]; tune('flute', flute, [(1.5, 78), (.5, 81), (2, 74), (1.5, 73), (.5, 76), (1.6, 69)], t + .1, .30, .2)
w = NIGHT + 6.1; chord('choir', choir, (62, 66, 69, 76), w, 2.6, .72, atk=.6, rel=1.3); chord('str', section, (38, 50, 57, 62, 66), w, 2.6, .72, bright=1300, atk=.5, rel=1.3); [put('koto', koto(m, 3.5), w + k * .07, -.4 + .16 * k, .42) for k, m in enumerate((50, 57, 62, 66, 69, 74))]; put('glass', glass(86, 4), w + .02, 0, .36); put('glass', glass(93, 4), w + 1.25, .3, .24); put('drops', drop(620, 160), w + 2.6, 0, .60); put('glass', glass(98, 4), w + 2.62, 0, .16)
[put('glass', glass(m, 2), NIGHT + 4.4 + k * .52, .8 * np.sin(k * 2.2), .07) for k, m in enumerate((98, 102, 105, 100, 107, 98, 102, 110))]          # fireflies
# ---------------- rooms and mix ----------------
def hall(sec, bright, seed): n = int(sec * FS); u = np.arange(n) / FS; return np.vstack([filt(noise(n, seed + c) * np.exp(-u * 6.9 / sec) * np.minimum(u / .018, 1), lambda f: low(bright, 1)(f) * high(140, 2)(f)) for c in (0, 1)]) / np.sqrt(FS * sec / 14)
def conv(x, h): n = quick(x.shape[1] + h.shape[1]); return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:, :x.shape[1]]
R1, R2 = hall(2.6, 5200, 300).astype('f4'), hall(4.6, 2600, 310).astype('f4')
G = {'air': (.85, .05, 0), 'birds': (.75, .5, .2), 'water': (.80, .05, 0), 'drops': (.9, .35, .15), 'fx': (.62, .16, .14), 'riser': (.45, .15, .12), 'str': (1.15, .45, .22), 'lead': (1.0, .4, .2), 'choir': (1.05, .4, .5), 'brass': (.70, .3, .16), 'koto': (1.0, .30, .22), 'flute': (.95, .35, .45), 'glass': (.9, .3, .6), 'spic': (.95, .3, .08), 'low': (.62, .16, .06), 'perc': (.6, .25, 0), 'cym': (.42, .2, .1)}      # dry, room, big hall
GROUP = {'air': 'world', 'birds': 'world', 'water': 'world', 'drops': 'world', 'fx': 'world', 'riser': 'world', 'low': 'drums', 'perc': 'drums', 'cym': 'drums'}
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
mix = limit(mix * float(os.environ.get('GAIN', 1.12))) * .89; mix[:, -int(1.3 * FS):] *= np.linspace(1, 0, int(1.3 * FS)) ** 1.5
def save(name, x):
    y = (np.clip(x.T, -1, 1) * 8388607).astype('<i4'); raw = y.reshape(-1, 1).view('u1').reshape(-1, 4)[:, :3].tobytes(); w = wave.open(os.path.join(work, name), 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(FS); w.writeframes(raw); w.close()
save('sound.wav', mix); print('sound.wav', round(T, 2), 's, peak', round(float(np.abs(mix).max()), 3))
# loudness of each group ten times a second, for the page
db = lambda x: [round(float(v), 1) for v in np.maximum(-60, 10 * np.log10((x[:, :N // 4800 * 4800] ** 2).mean(0).reshape(-1, 4800).mean(1) + 1e-9))]
json.dump({'step': .1, 'all': db(mix), **{k: db(x) for k, x in ST.items()}}, open(os.path.join(work, 'levels.json'), 'w'))

