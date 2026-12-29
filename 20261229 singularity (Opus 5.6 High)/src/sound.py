"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/events.json (node src/render.mjs events WORKDIR), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   120 beats a minute, the grid the picture is cut to: one beat = 12 frames, one bar = 2 seconds. D minor until the singularity, D major after the big bang.
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; E = json.load(open(os.path.join(work, 'events.json'))); FS = 48000; FPS = E['fps']
S = {s['id']: s['start'] / FPS for s in E['shots']}; T = sum(s['n'] for s in E['shots']) / FPS; N = int(T * FS); M = E['marks']; B = .5; BAR = 2.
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
STOPS = ((.5, .9), (1, 1.), (2, .75), (3, .32), (4, .42), (6, .12), (8, .16))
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
MOTIF = [(2, 69), (1, 74), (1, 72), (2, 70), (2, 69)]; MAJOR = [(2, 69), (1, 74), (1, 73), (2, 71), (2, 69), (3, 78), (1, 76), (4, 74)]
def arp(bus, inst, ch, when, sec, step, g, up=12, a0=1., a1=1., **k):    # running figure over a chord
    ns = [ch[1], ch[2], ch[3], ch[2] + 12, ch[3], ch[2]]; n = int(round(sec / step))
    for i in range(n): put(bus, inst(ns[i % 6] + up, step * .95, **k), when + i * step, .5 * np.sin(i * .9), g * (a0 + (a1 - a0) * i / n) * (1.25 if i % 4 == 0 else .85))
def hits(when, pat, g=1., f0=58):                       # low drums, sixteenths
    for i, c in enumerate(pat):
        if c != '.': put('drum', drum(f0 + (i % 3) * 5, 1.2, .7, i), when + i * .125, .35 * np.sin(i * 2.1), g * {'x': .6, 'X': 1., 'o': .35}[c])

# ---------------- 1. the watcher ----------------
for k in range(9): put('heart', heart(.9), .35 + k * 1.05 + (0 if k < 4 else .03 * k), 0, .75)
put('air', rumble(20, 5, 48) * sm(0, 4, U(20)) * (1 - sm(17, 20, U(20))), 0, 0, .30); put('fx', swell(1.6, 21)[:, ::-1] * .5, M['open'] + .1, 0, .5); put('fx', tick(4, 900), M['blink'], 0, .5)
chord('str', section, (50, 57, 64), S['a2'] + .4, 6.4, .55, bright=900, atk=2.5, rel=1.5); put('bell', glass(86, 5), S['a2'] + 1., .3, .30); put('bell', glass(81, 5), S['a2'] + 3.6, -.3, .25); put('riser', swell(2.2, 30), S['a3'] - 2.2, 0, .5)
t = S['a3']; put('fx', boom(6, 40), t, 0, .9)
for i, c in enumerate((Dm, Bb, F_, C_)): chord('organ', organ, (c[0] - 12,) + c, t + i * 2, 2.0 if i < 3 else 2.9, 1.0, full=.75, rel=.9); chord('str', section, c, t + i * 2, 2.1 if i < 3 else 3, .8, bright=1500, atk=.5, rel=.8)
arp('organ', organ, Dm, t, 2, .25, .30, full=.3, rel=.15); arp('organ', organ, Bb, t + 2, 2, .25, .32, full=.3, rel=.15); arp('organ', organ, F_, t + 4, 2, .25, .34, full=.3, rel=.15); arp('organ', organ, C_, t + 6, 3, .25, .36, full=.3, rel=.15); put('choir', choir(74, 7, 2.5, 1.5), t + 1.5, 0, .5)
t = S['a4']; [put('breath', breath(1.35, k % 2, 60 + k), t + .25 + k * 1.5, .05, .55) for k in range(4)]; tune('bell', glass, [(2, 81), (1, 86), (1, 84), (2, 82), (4, 81)], t + .5, .42); chord('str', section, (50, 57, 65, 69), t, 6, .55, bright=1000, atk=1., rel=1.); [put('heart', heart(), t + .5 + k, 0, .45) for k in range(6)]
for k in range(12): put('tick', tick(k, 2600 if k % 2 else 3400), t + k * B, .2 if k % 2 else -.2, .32)
for x in (1.8, 1.95, 4.6): u = U(.09); put('fx', np.sin(2 * np.pi * 1750 * u) * fade(len(u), .004, .02), t + x, -.5, .035)
# ---------------- 2. the approach ----------------
def drive(t, ch, bars, g, br, pat):
    for b in range(bars): c = ch[b % len(ch)]; w = t + b * BAR; arp('spic', bow, c, w, 2, .125, g, 0, bright=br); arp('organ', organ, c, w, 2, .25, .22 * g, full=.5, rel=.12); chord('organ', organ, (c[0] - 12, c[0]) + c[1:], w, 1.95, .75 * g, full=.6 + .3 * g, rel=.3); [put('bass', pulse(c[0] - 12, .22, 420), w + i * .25, 0, .8 * g) for i in range(8)]; hits(w, pat, .85 * g)
t = S['b1']; drive(t, (Dm, Bb, F_), 2, .62, 2000, 'X..x..x.X..x..x.'); arp('spic', bow, F_, t + 4, 1, .125, .7, 0, bright=2400); chord('organ', organ, (41,) + F_, t + 4, .95, .6, full=.8, rel=.2); hits(t + 4, 'XxxXxxXX', .8)
put('fx', whoosh(2.6, 260, 90, 71, 1.4, .52), M['pass'] - 1.35, .5, 3.2); put('fx', rumble(3.6, 72, 80) * np.exp(-U(3.6) / 1.6) * sm(0, .12, U(3.6)), M['burn'], 0, .9); put('fx', boom(3, 73), M['burn'], 0, .55)
t = S['b2']; put('cym', crash(80), t); put('fx', boom(4, 81), t, 0, .7); drive(t, (Dm, Bb, Gm), 3, .92, 3200, 'X..xX..xX..xX.xx'); arp('spic', bow, A_, t + 6, 1, .125, .95, 0, bright=3600); hits(t + 6, 'XxXxXXXX', .95); chord('organ', organ, (33,) + A_, t + 6, .95, .9, full=.9, rel=.2)
tune('brass', brass, [(4, 69), (2, 74), (2, 72), (3, 70), (1, 69), (2, 67), (1, 69)], t, .75); tune('brass', brass, [(4, 57), (2, 62), (2, 60), (3, 58), (1, 57), (2, 55), (1, 57)], t, .6); put('fx', rumble(7.2, 82, 90) * fade(int(7.2 * FS), .5, 1.), t, 0, .55)
t = S['b3']; put('cym', crash(90), t); drive(t, (Dm, Bb), 2, 1., 3800, 'X.xxX.xxX.xxXxXx'); chord('choir', choir, (62, 69, 74, 77), t, 2, .9, atk=.2, rel=.3); chord('choir', choir, (62, 70, 74, 77), t + 2, 2, 1., atk=.2, rel=.2); chord('brass', brass, (50, 57, 62), t, 1.9, .7); chord('brass', brass, (46, 58, 65), t + 2, 1.9, .8)
t = S['b4']; w = M['snap']; put('fx', boom(6, 100), w, 0, 1.15); put('cym', crash(101), w); chord('organ', organ, (26, 38, 50, 51, 56, 62, 63), t, 4.9, 1.05, full=1., rel=.25); chord('str', section, (74, 75, 80, 81), t + .5, 4.4, .7, bright=4200, atk=1.5, rel=.2)
for k, (x, f, d) in enumerate(((.55, 90, 1.6), (1.4, 140, 1.2), (2.1, 70, 1.8), (3., 190, 1.1), (3.6, 110, 1.3))): put('fx', groan(d, f, 110 + k), t + x, .6 * np.sin(k * 2.2), .55); put('fx', boom(2.5, 120 + k), t + x + .1, .5 * np.cos(k * 3), .5)
for k in range(8): u = U(.28); put('fx', np.sign(np.sin(2 * np.pi * (740 if k % 2 else 590) * u)) * fade(len(u), .01, .05), t + .8 + k * .5, -.2, .045)
hits(t, 'X...X...X...X...X..xX..xX.xXXxXXXxXXXXXX', .9); put('riser', swell(3, 130), t + 2, 0, .8)
# ---------------- 3. alone ----------------
t = S['c1']; put('air', rumble(7, 140, 42) * fade(7 * FS, .5, 2), t, 0, .55); [put('breath', breath(1.5, k % 2, 150 + k), t + .5 + k * 1.6, 0, .75) for k in range(4)]; [put('heart', heart(), t + .4 + k * .98, 0, .8) for k in range(7)]
tune('str', section, [(3, 69), (1.5, 74), (1.5, 72), (3, 70), (4.5, 69)], t + .6, .75, 0, bright=1900, atk=.35, rel=.9); chord('str', section, (50, 57, 62), t + .3, 6.4, .42, bright=700, atk=2., rel=1.)
t = S['c2']; X = M['cross']; d = X - t; put('riser', endless(d) * sm(0, d, U(d)) ** 1.3, t, 0, 1.3); chord('organ', organ, (26, 38, 45, 50, 57), t, d - .02, .8, full=.8, atk=2.4, rel=.02); chord('choir', choir, (62, 65, 69, 76), t + .5, d - .52, .9, atk=2.8, rel=.02); put('riser', swell(d, 160), t, 0, 1.1)
[put('heart', heart(), t + x, 0, .9) for x in (.2, 1.0, 1.7, 2.3, 2.8, 3.2, 3.55)]; hits(t + 2, 'o.o.oooooxoxxxxx', .9)
u = U(5.8); put('fx', np.tanh(1.8 * np.sin(2 * np.pi * (52 * u - 3.2 * u * u + .1 * u ** 3))) * np.exp(-u / 1.9), X, 0, .85)                         # the crossing: everything stops, one tone sinks
put('bell', glass(98, 6), X + .9, .5, .22); put('bell', glass(93, 6), X + 2.2, -.5, .20); put('bell', glass(105, 6), X + 3.4, .2, .16); put('breath', breath(2.2, 1, 170), X + 1.2, 0, .55); put('heart', heart(), X + 3., 0, .6); put('heart', heart(), X + 5., 0, .5)
chord('choir', choir, (57, 64, 69, 76), X + 1.5, 5.2, .8, atk=3., rel=1.5, bright=.7)
t = S['c3']; chord('choir', choir, (62, 66, 69, 74, 81), t, 4.9, 1.15, atk=3.6, rel=.8, bright=1.3); chord('organ', organ, (38, 50, 57, 62, 66), t + 1, 3.9, .8, full=.5, atk=3., rel=.6); put('riser', swell(4.8, 180), t + .1, 0, .9); [put('bell', glass(86 + (0, 4, 7, 12, 16)[k % 5], 3), t + .5 + k * .42, .7 * np.sin(k * 2), .12 + .02 * k) for k in range(10)]
# ---------------- 4. the singularity ----------------
t = S['d1']; put('fx', boom(5, 190), t, 0, .6); chord('choir', choir, (55, 62, 67, 71, 74), t, 3, .8, atk=.4, rel=1.); chord('choir', choir, (57, 61, 64, 69, 76), t + 3, 3, .9, atk=.6, rel=.6); r = np.random.default_rng(5)
for k in range(110): x = r.random() ** .7 * 5.4 + .5; put('bell', harp(int(r.choice((79, 81, 83, 86, 88, 90, 93, 95, 98))), 1.2), t + x, r.random() * 1.6 - .8, .10 + .10 * x / 6)
chord('str', section, (43, 55, 62), t, 3, .6, bright=1400, atk=.8, rel=.6); chord('str', section, (45, 57, 64), t + 3, 3, .7, bright=1900, atk=.5, rel=.4)
BRm, G_, Dj, Aj = (47, 59, 62, 66), (43, 59, 62, 67), (50, 57, 62, 66), (45, 57, 61, 64)
t = S['d2']
for b in range(3): c = (BRm, G_, Dj)[b]; w = t + b * 2; arp('lead', pulse, c, w, 2, .125, .55 + .12 * b, 12, bright=1400 + 1100 * b); [put('bass', pulse(c[0] - 12, .2, 500), w + i * .25, 0, .75) for i in range(8)]; [(put('kick', drum(50, .8, .4, 3), w + i * .5, 0, .8), KICKS.append(w + i * .5)) for i in range(4)]; chord('str', section, c, w, 2, .5, bright=2200, atk=.2, rel=.3)
arp('lead', pulse, Aj, t + 6, 1, .125, .95, 12, bright=5200); [(put('kick', drum(50, .8, .4, 3), t + 6 + i * .25, 0, .8), KICKS.append(t + 6 + i * .25)) for i in range(4)]; put('riser', swell(3, 200), t + 4, 0, .7); put('fx', whoosh(2., 300, 2400, 201, 1.2, .8), t + 5, 0, 1.4)
t = S['d3']; put('cym', crash(210), t); put('fx', boom(6, 211), t, 0, .8)
for i, (c, x, d) in enumerate(((G_, 0, 2), (Dj, 2, 2), (BRm, 4, 2), (Aj, 6, 1))): chord('organ', organ, (c[0] - 12, c[0]) + c[1:] + (c[2] + 12,), t + x, d * .99, 1.25, full=1., rel=.6); chord('choir', choir, [m + 12 for m in c[1:]] + [c[1]], t + x, d, 1.1, atk=.15, rel=.6); chord('str', section, c + (c[3] + 12,), t + x, d, .9, bright=3000, atk=.08, rel=.5); arp('organ', organ, c, t + x, d, .125, .26, 24, full=.3, rel=.1); hits(t + x, 'X...x...X...x.xx'[:int(d * 8)], .7)
t = S['d4']; Eb, Fj = (51, 58, 63, 67), (53, 57, 60, 65)
for c, x, d in ((Eb, 0, 2), (Fj, 2, 2), (Gm, 4, 1)): chord('organ', organ, (c[0] - 12, c[0]) + c[1:] + (c[2] + 12,), t + x, d * .99, 1.25, full=1., rel=.5); chord('choir', choir, [m + 12 for m in c[1:]] + [c[1]], t + x, d, 1.1, atk=.15, rel=.5); chord('brass', brass, c, t + x, d * .97, .7); arp('spic', bow, c, t + x, d, .125, .8, 12, bright=4200); arp('lead', pulse, c, t + x, d, .125, .5, 24, bright=3800); hits(t + x, 'X..xX..xX..xXxxx'[:int(d * 8)], .9)
put('cym', crash(220), t)
t = S['d5']; P = M['point']; d = P - t; put('riser', endless(d, 1, .55, 60) * sm(0, d, U(d)), t, 0, 2.); put('riser', swell(d, 230), t, 0, 1.3); chord('organ', organ, (33, 45, 52, 57, 61, 67), t, d - .02, 1., full=1., atk=.05, rel=.02); chord('choir', choir, (69, 73, 76, 79), t, d - .02, 1., atk=1.5, rel=.02)
x, k = 0., 0
while x < d - .03: put('drum', drum(60 + 25 * x / d, .7, .8, k), t + x, .4 * np.sin(k), .45 + .5 * x / d); k += 1; x += .5 * (1 - x / d) ** .8 + .042
u = U(.8); put('fx', np.sin(2 * np.pi * (900 * .12 * (1 - np.exp(-u / .12)))) * np.exp(-u / .16), P, 0, .4)                                              # everything folds into one point
# ---------------- 5. the other side ----------------
t = S['e1']; put('heart', heart(), t + .72, 0, .55); put('riser', swell(.95, 240), t + 1.03, 0, .8)
t = M['bang']; put('fx', boom(9, 250), t, 0, 1.6); put('fx', boom(7, 251), t + .03, 0, 1.); put('cym', crash(252, 6), t, 0, 1.6); put('fx', rumble(8, 253, 60) * np.exp(-U(8) / 2.6), t, 0, 1.4); G2, D2, A2, B2 = (43, 55, 62, 67, 71), (38, 57, 62, 66, 69), (45, 57, 64, 69, 73), (47, 59, 62, 66, 71)
for c, x, d in ((D2, 0, 3), (A2, 3, 2), (B2, 5, 2), (G2, 7, 2)): chord('organ', organ, (c[0] - 12,) + c + (c[3] + 12,), t + x, d * .99, 1.3, full=1., rel=.8); chord('choir', choir, [m + 12 for m in c[2:]] + list(c[1:3]), t + x, d, 1.3, atk=.1, rel=.8); chord('str', section, c + (c[4] + 12,), t + x, d, 1., bright=3400, atk=.06, rel=.6); chord('brass', brass, c[:4], t + x, d * .97, .75)
tune('brass', brass, [(2, 69), (2, 74), (2, 73), (2, 71), (2, 69), (4, 78), (2, 76), (2, 74)], t, .7); hits(t, 'X.......X...x...X...x...X..xX..xX...x...X..xX..xX..xXxxxX..xX.xxX..', .8)
t = S['e3']
for c, x, d in ((D2, 0, 2), (G2, 2, 2), (B2, 4, 2), (A2, 6, 1)): chord('str', section, c, t + x, d, .75, bright=1900, atk=.4, rel=.8); chord('choir', choir, c[2:], t + x, d, .5, atk=.6, rel=.8); [put('bell', harp(c[1 + i % 4] + 12, 1.6), t + x + i * .25, .6 * np.sin(i * 1.3), .34) for i in range(int(d * 4))]
tune('str', section, [(3, 78), (1, 76), (4, 74), (3, 74), (1, 73), (2, 73)], t, .8, bright=2600, atk=.15, rel=.5)
t = S['e4']; put('fx', boom(5, 260), M['sun'] - .1, 0, .35); chord('str', section, (38, 50, 57, 62), t, 3, .8, bright=1600, atk=1., rel=.8); chord('str', section, (43, 55, 59, 62), t + 3, 3, .9, bright=2400, atk=.6, rel=.8); tune('brass', brass, [(2, 57), (1, 62), (1, 61), (2, 59), (2, 57), (4, 66)], t + .1, .5, power=.55); chord('choir', choir, (66, 69, 74), t + .7, 2.3, .7, atk=.8, rel=.8); chord('choir', choir, (67, 71, 74, 79), t + 3, 3, .9, atk=.6, rel=1.); chord('organ', organ, (31, 43, 50, 59), t + 3, 2.9, .6, full=.3, atk=1., rel=1.)
t = S['e5']; [put('heart', heart(), t + .5 + k * 1.05, 0, .7) for k in range(6)]; tune('bell', glass, [(2, 81), (1, 86), (1, 85), (2, 83), (2, 81), (4, 90)], t + .4, .40); chord('str', section, (50, 57, 64, 66), t, 6.6, .55, bright=1100, atk=1.2, rel=1.5); chord('choir', choir, (62, 69, 74), t + 3, 3.6, .4, atk=2., rel=1.)
t = S['e6']; put('fx', boom(7, 270), M['title'], 0, .55); chord('organ', organ, (26, 38, 50, 57, 62, 66), t + .3, 4.4, 1., full=.7, atk=.25, rel=2.); chord('choir', choir, (62, 66, 69, 74, 78), t + .3, 4.2, 1., atk=.6, rel=2.); chord('str', section, (50, 57, 62, 69, 74), t + .3, 4.2, .8, bright=1800, atk=.5, rel=2.); put('heart', heart(), t + 5.7, 0, .75)

# ---------------- rooms and mix ----------------
def hall(sec, bright, seed): n = int(sec * FS); u = np.arange(n) / FS; return np.vstack([filt(noise(n, seed + c) * np.exp(-u * 6.9 / sec) * np.minimum(u / .018, 1), lambda f: low(bright, 1)(f) * high(140, 2)(f)) for c in (0, 1)]) / np.sqrt(FS * sec / 14)
def conv(x, h): n = quick(x.shape[1] + h.shape[1]); return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:, :x.shape[1]]
R1, R2 = hall(2.6, 5200, 300).astype('f4'), hall(4.6, 2600, 310).astype('f4')
G = {'air': (1., .2, 0), 'fx': (.62, .16, .16), 'heart': (.85, .08, 0), 'breath': (.42, .10, 0), 'str': (1.25, .5, .15), 'spic': (1.05, .28, 0), 'brass': (.80, .35, .1), 'choir': (1.2, .5, .5), 'organ': (1.05, .3, .55), 'bell': (.9, .3, .7), 'lead': (.62, .22, .1), 'bass': (.5, 0, 0), 'kick': (.5, 0, 0), 'drum': (.52, .15, .06), 'cym': (.55, .2, .1), 'tick': (.7, .3, 0), 'riser': (.55, .15, .15)}      # dry, room, big hall
GROUP = {'air': 'space', 'fx': 'space', 'riser': 'space', 'heart': 'body', 'breath': 'body', 'tick': 'drums', 'kick': 'drums', 'drum': 'drums', 'cym': 'drums'}
pump = np.ones(N)
for w in KICKS: i = int(w * FS); u = U(.30); n = min(len(u), N - i); pump[i:i + n] = np.minimum(pump[i:i + n], 1 - .42 * (1 - sm(0, .28, u[:n])))      # the music leans back for each kick
mix = np.zeros((2, N)); ST = {}
for k, (d, r1, r2) in G.items():
    x = BUS.pop(k, None)
    if x is None: continue
    if k == 'heart': x = .75 * x + .3 * np.tanh(5 * x)      # overtones, so small speakers can play the heartbeat too
    y = d * x + (r1 * conv(x, R1) if r1 else 0) + (r2 * conv(x, R2) if r2 else 0); y = y[:, :N]; n = GROUP.get(k, 'score'); y = y * (pump if n == 'score' else 1); ST[n] = ST.get(n, 0) + y; mix += y
print({k: round(float(20 * np.log10(np.sqrt((x ** 2).mean()))), 1) for k, x in ST.items()})
mix = np.vstack([filt(m, lambda q: high(28, 2)(q) * (1 - .32 / (1 + (q / 110) ** 2)) * (1 + .75 / (1 + (2200 / np.maximum(q, 1)) ** 2))) for m in mix])   # a little less bass, a little more air
def glue(x, thr, ratio, atk, rel):                        # gentle compressor on both channels together
    hop = 240; e = np.sqrt((x ** 2).mean(0)[:N // hop * hop].reshape(-1, hop).mean(1)) + 1e-9; g = np.zeros(len(e)); s = 0.
    for i, v in enumerate(20 * np.log10(e)): c = max(0, v - thr) * (1 - 1 / ratio); k = np.exp(-hop / FS / (atk if c > s else rel)); s = k * s + (1 - k) * c; g[i] = s
    return x * 10 ** (-np.interp(np.arange(N), np.arange(len(g)) * hop, g) / 20)
mix = mix / np.sqrt((mix ** 2).mean()) * .15; mix = glue(mix, -17, 2.0, .02, .25)
def limit(x, top=.80):                          # looks 5 ms ahead, so peaks are turned down and not cut off
    k = 240; p = np.abs(x).max(0); m = p.copy(); w = 1
    while w < k: m[:-w] = np.maximum(m[:-w], m[w:]); m[w:] = np.maximum(m[w:], m[:-w]); w *= 2
    g = np.minimum(1, top / np.maximum(m, 1e-9)); c = np.cumsum(np.pad(g, (k, k), 'edge')); return x * np.minimum((c[2 * k - 1:2 * k - 1 + N] - np.pad(c, (1, 0))[:N]) / (2 * k), top / np.maximum(p, 1e-9))
mix = limit(mix * float(os.environ.get('GAIN', 1.4))) * .89; mix[:, -int(.15 * FS):] *= np.linspace(1, 0, int(.15 * FS))
def save(name, x):
    y = (np.clip(x.T, -1, 1) * 8388607).astype('<i4'); raw = y.reshape(-1, 1).view('u1').reshape(-1, 4)[:, :3].tobytes(); w = wave.open(os.path.join(work, name), 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(FS); w.writeframes(raw); w.close()
save('sound.wav', mix); print('sound.wav', round(T, 2), 's, peak', round(float(np.abs(mix).max()), 3))
# loudness of each group ten times a second, for the page
db = lambda x: [round(float(v), 1) for v in np.maximum(-60, 10 * np.log10((x[:, :N // 4800 * 4800] ** 2).mean(0).reshape(-1, 4800).mean(1) + 1e-9))]
json.dump({'step': .1, 'all': db(mix), **{k: db(x) for k, x in ST.items()}}, open(os.path.join(work, 'levels.json'), 'w'))
if os.environ.get('STEMS'):
    for k, x in ST.items(): save(f'stem-{k}.wav', x / max(1e-9, np.abs(x).max()) * .7)
