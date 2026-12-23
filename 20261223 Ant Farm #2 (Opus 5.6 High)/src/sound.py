# The complete soundtrack of "Grain by Grain", synthesised with numpy: ambience, effects and score.
#   node src/events.mjs WORKDIR      finds when every foot in the picture touches the ground (WORKDIR/steps.json)
#   python src/sound.py WORKDIR      synthesises everything into WORKDIR/stems.npy (about a minute and a half)
#   python src/mix.py WORKDIR        balances it into WORKDIR/sound.wav (48 kHz, 24 bit, stereo) and prints the levels
import numpy as np, sys, os, json, time
from functools import lru_cache
from numpy.fft import rfft, irfft, rfftfreq
SR = 48000; WORK = sys.argv[1]; F = np.float32
SH = [('01', 11), ('02', 9), ('03', 10), ('04', 9.5), ('05', 8), ('06', 9), ('07', 8.5), ('08', 8.5), ('09', 8), ('10', 14.5), ('11', 8.5), ('12', 9.5), ('13', 7.5), ('14', 9), ('15', 9), ('16', 11), ('17', 21)]
T = {}; DUR = 0.
for k, d in SH: T[k] = DUR; DUR += round(d * 24) / 24
D = dict(SH); N = int(round(DUR * SR)); rng = np.random.default_rng(11)
def at(s, u=0.): return T[s] + u
# ---------- tools
def good(n):
    b = 1 << int(np.ceil(np.log2(n)))
    for q in (3, 5, 9, 15, 25, 27, 45, 75, 81, 125): k = q << max(1, int(np.ceil(np.log2(n / q)))); b = min(b, k) if k >= n else b
    return b
_c = [time.time()]
def lap(s): print(f'{s:10s} {time.time() - _c[0]:5.1f} s', flush=True); _c[0] = time.time()
def nz(n): return rng.standard_normal(int(n)).astype(F)
def tt(d): return np.arange(int(d * SR), dtype=F) / SR
def shape(x, fn): n = len(x); m = good(n + 2000); f = rfftfreq(m, 1 / SR); return irfft(rfft(x, m) * fn(np.maximum(f, 1)), m)[:n].astype(F)
def lp(x, fc, o=2): return shape(x, lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * o)))
def bp(x, a, b, o=2): return shape(x, lambda f: 1 / np.sqrt((1 + (a / f) ** (2 * o)) * (1 + (f / b) ** (2 * o))))
def norm(x, p=1.): return x * (p / (np.abs(x).max() + 1e-9))
def fade(x, a=.005, b=.02): x = np.array(x, F); i, j = max(1, int(a * SR)), max(1, int(b * SR)); i = min(i, len(x)); j = min(j, len(x)); x[:i] *= np.linspace(0, 1, i, dtype=F); x[-j:] *= np.linspace(1, 0, j, dtype=F); return x
def env(pts): p = np.array(pts, float); return np.interp(np.arange(0, N, 256) / SR, p[:, 0], p[:, 1]).repeat(256)[:N].astype(F)
class Bus:
    def __init__(s): s.b = np.zeros((2, N + SR * 8), F)
    def add(s, x, t, g=1., pan=0.):
        i = int(t * SR)
        if i < 0: x = x[-i:]; i = 0
        n = min(len(x), s.b.shape[1] - i)
        if n > 0: a = (pan + 1) * np.pi / 4; s.b[0, i:i + n] += x[:n] * (g * np.cos(a) * 1.414); s.b[1, i:i + n] += x[:n] * (g * np.sin(a) * 1.414)
    def st(s, x, t, g=1.):
        i = int(t * SR); n = min(x.shape[1], s.b.shape[1] - i); s.b[:, i:i + n] += x[:, :n] * g
    def rev(s, ir, wet, dry=1.):
        m = good(s.b.shape[1] + ir.shape[1]); return np.stack([s.b[c] * dry + wet * irfft(rfft(s.b[c], m) * rfft(ir[c], m), m)[:s.b.shape[1]].astype(F) for c in (0, 1)])[:, :N]
def space(d, lo, hi, pre=.01, damp=2.5, seed=1):
    r = np.random.default_rng(seed); n = int(d * SR); t = np.arange(n) / SR; o = np.zeros((2, n + int(pre * SR)), F)
    for c in (0, 1): a = bp(r.standard_normal(n).astype(F), lo, 900) * np.exp(-6.9 * t / d) + bp(r.standard_normal(n).astype(F), 900, hi) * np.exp(-6.9 * t / d * damp); o[c, int(pre * SR):] = a / np.sqrt((a ** 2).sum())
    return o
AIR, NEST, MUS, AMB = Bus(), Bus(), Bus(), Bus()   # effects outdoors, effects in the ground, score, ambience
OUT = ('01', '02', '09', '12', '13', '14')
def bus(s): return AIR if s in OUT else NEST

# ---------- ambience: a mild breeze and birds above; close, dull air below; a quiet room at the end
def shots(v, x=.35): P = []; [P.extend([(T[k] + (x if T[k] else 0), v.get(k, 0)), (T[k] + d - .02, v.get(k, 0))]) for k, d in SH]; return P
up = env([(0, 0), (1.5, 1)] + shots({k: 1 for k in OUT} | {'03': .42, '10': .12, '17': .05})[1:]); up *= np.clip((DUR - np.arange(N) / SR) / 3, 0, 1)
down = env(shots({'03': .5, '04': 1, '05': 1, '06': 1, '07': 1, '08': .9, '10': .5, '11': 1, '15': 1, '16': 1, '17': .5}))
w = np.clip(.55 + lp(nz(N // 256 + 2), 30) * 1.4, .12, 1.5).repeat(256)[:N].astype(F)
for c in (0, 1):
    AMB.b[c, :N] += norm(bp(nz(N), 180, 900, 1)) * w * up * .050 + norm(bp(nz(N), 2200, 7000, 1)) * w ** 2 * up * .016     # breeze, grass
    AMB.b[c, :N] += norm(bp(nz(N), 45, 210, 1)) * down * .060 + norm(bp(nz(N), 500, 1500, 1)) * down * .0035
room = env([(at('17', 5), 0), (at('17', 13), 1), (DUR - 1.5, 1), (DUR, 0)])
for c in (0, 1): AMB.b[c, :N] += norm(bp(nz(N), 60, 420, 1)) * room * .026
def chirp(fs, ds, br=.0):   # a bird's phrase: gliding whistles
    o = []
    for (a, b), d in zip(fs, ds): t = tt(d); u = t / d; f = a + (b - a) * u + br * np.sin(2 * np.pi * 38 * t) * a; o += [np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * u) ** .7, np.zeros(int(rng.uniform(.02, .07) * SR))]
    return np.concatenate(o).astype(F)
def bird(k):
    if k == 0: b = rng.uniform(2300, 3000); return chirp([(b * rng.uniform(.8, 1.2), b * rng.uniform(.8, 1.25)) for _ in range(rng.integers(3, 6))], rng.uniform(.09, .24, 6))          # blackbird-like
    if k == 1: b = rng.uniform(4200, 4900); return chirp([(b, b * .97), (b * .78, b * .77)] * int(rng.integers(2, 5)), [.10, .13] * 5)                                                       # tit-like, two notes
    b = rng.uniform(5200, 6200); return chirp([(b * 1.1, b * .8)] * int(rng.integers(5, 10)), [.045] * 10)
bt = .8
while bt < DUR - 2.5:
    g = float(up[int(bt * SR)]) + .55 * float(room[int(bt * SR)])
    if g > .3: x = lp(bird(int(rng.integers(3))), 5200, 1); AIR.add(x, bt, .020 * g * rng.uniform(.35, 1), rng.uniform(-.9, .9))
    bt += rng.uniform(.7, 2.6)
for s, u, l in [('01', 7, 3.5), ('09', 1, 5), ('13', 4, 3)]:   # an insect passing in the garden
    t = tt(l); f = 168 * (1 + .07 * np.sin(1.3 * t + 1) + .03 * np.sin(5 * t)); x = np.sin(2 * np.pi * np.cumsum(f) / SR); x = lp(np.sign(x) * np.abs(x) ** .5, 900) * np.sin(np.pi * t / l) ** 3; q = np.linspace(0, 1, len(x)); AMB.b[0, int(at(s, u) * SR):][:len(x)] += (x * (1 - q) * .008).astype(F); AMB.b[1, int(at(s, u) * SR):][:len(x)] += (x * q * .008).astype(F)
lap('ambience')

# ---------- small things, close to the microphone
@lru_cache(None)
def foot(v, q):   # a clawed foot on a grain; q: 0 worker, 1 queen
    r = np.random.default_rng(100 * q + v); t = tt(.07); f = r.uniform(1500, 3000) * (.62 if q else 1); n = r.standard_normal(len(t)).astype(F)
    y = bp(n, f, f * 3.2) * np.exp(-t * r.uniform(150, 280)) * 2.2 + np.sin(2 * np.pi * f * 1.1 * t) * np.exp(-t * 330) * .35 + lp(n, 420 if q else 650) * np.exp(-t * 120) * (4.5 if q else 2.4); j = int(r.uniform(.006, .016) * SR); y[j:] += y[:-j] * r.uniform(.2, .5); return fade(norm(y), .0006, .02)
@lru_cache(None)
def grain(v, big=0): r = np.random.default_rng(900 + v); t = tt(.09 if big else .045); f = r.uniform(1900, 5200) * (.45 if big else 1); y = sum(np.sin(2 * np.pi * f * k * t + r.uniform(0, 6)) * np.exp(-t * d) * a for k, d, a in [(1, 190, 1), (1.73, 260, .6), (2.61, 380, .4)]) + .7 * r.standard_normal(len(t)) * np.exp(-t * 420); return fade(norm(y.astype(F)), .0004, .01)
STEPS = json.load(open(os.path.join(WORK, 'steps.json')))
for s, L in STEPS.items():
    k = {'01': .34, '02': .3, '14': .13, '17': .16, '16': .15, '06': .24, '13': .3, '03': .26}.get(s, .22)
    for t, g, p, z in L:
        if s == '17' and t > 6: g *= max(0, 1 - (t - 6) / 6)
        if g > .02: bus(s).add(foot(int(rng.integers(14)), int(z > 1.5)), at(s, t), k * g * rng.uniform(.55, 1), p * .8)
def rattle(s, ts, g, pan=0., big=0): [bus(s).add(grain(int(rng.integers(20)), big), at(s, u), g * rng.uniform(.4, 1), pan + rng.uniform(-.25, .25)) for u in ts]
def fall(t0, n=9, a=.16, q=.78): o = []; t = t0; [o.append(t := t + a * q ** i) for i in range(n)]; return o
def crunch(d=.5, lo=700, hi=5200, seed=0):   # jaws working in packed soil: a stream of little fractures
    n = int(d * SR); x = np.zeros(n + 6000, F)
    for _ in range(int(90 * d)): i = int(rng.beta(1.6, 2.4) * n); y = grain(int(rng.integers(20)), int(rng.random() < .4)) * rng.random() ** 2.5; x[i:i + len(y)] += y[:len(x) - i]
    return fade(norm(bp(x, lo, hi)), .002, .05)
def rub(d, lo, hi): t = tt(d); return fade(norm(bp(nz(len(t)), lo, hi) * np.clip(.4 + lp(nz(len(t)), 26, 2) * 26, 0, 1.4)), d * .3, d * .4)
# 01 the shed wings stir   02 the first bite
for u, g in [(1.2, .5), (2.9, .8), (4.1, .55), (5.4, .4)]: AIR.add(rub(rng.uniform(.5, .9), 2600, 9000), at('01', u), .030 * g, -.25)
AIR.add(crunch(.55), at('02', 3.02), .17, .1); [AIR.add(crunch(.22), at('02', u), .10, .1) for u in (3.62, 3.95, 4.28)]; AIR.add(crunch(.3, 400, 4200), at('02', 4.6), .22, .1); rattle('02', [4.7, 4.76, 4.84, 4.9, 5.02, 5.1, 5.31], .12, .1)
# 03 crumbs run down the shaft   07 digging at the tunnel's end
rattle('03', [x for i in range(20) for x in fall(.36 + i * .2, 4, .13)], .075); [NEST.add(crunch(.3), at('03', u), .085, -.05) for u in np.arange(.25, 4.2, .59)]; NEST.add(crunch(.35, 400, 4000), at('03', 4.1), .16)
NEST.add(crunch(.5), at('07', 1.6), .17, .15); [NEST.add(crunch(.24), at('07', u), .11, .15) for u in (2.5, 2.9, 3.28, 3.66, 4.0)]; rattle('07', [x for i in range(13) for x in fall(2.44 + i * .15, 4, .1)], .07, .1)
# 04, 05, 06, 16: brood being turned and licked; the queen shifting her weight
def lick(): t = tt(.16); f = 520 + 900 * np.exp(-t * 30); return fade(norm(.5 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 55) + bp(nz(len(t)), 900, 3800) * np.exp(-((t - .03) / .02) ** 2) * .8), .002, .03)
for s, n, g in [('04', 7, .035), ('05', 10, .045), ('06', 6, .03), ('16', 16, .035), ('12', 0, 0)]: [bus(s).add(lick(), at(s, u), g * rng.uniform(.4, 1), rng.uniform(-.4, .4)) for u in np.sort(rng.uniform(.8, D[s] - .8, n))]
for s, u in [('04', 2.2), ('05', 1.4), ('06', 3.0), ('16', 4.0), ('16', 8.1)]: NEST.add(rub(1.1, 160, 900), at(s, u), .045, rng.uniform(-.2, .2))
# 08 grains knock against the shaft's wall   09 the grain is let go
rattle('08', [.9, 1.7, 2.8, 3.1, 4.4, 5.5, 5.9, 7.2], .06, .1, 1); rattle('09', [3.99, *fall(4.05, 8, .17)], .20, -.05, 1); rattle('09', fall(4.2, 9, .12), .06, 0)
# antennae: 11 the meeting, 15 the begging stroke on the giver's head
for s, a, b, f, g in [('11', 2.5, 4.9, 6.2, .055), ('15', 1.9, 8.6, 6.8, .04)]: [NEST.add(foot(int(rng.integers(14)), 0)[:1600], at(s, u), g * rng.uniform(.4, 1), rng.uniform(-.35, .35)) for u in np.arange(a, b, 1 / f) + rng.uniform(-.02, .02, len(np.arange(a, b, 1 / f)))]
# 12 mouth to the drop, then drinking   13 the gaster dabs   15 the shared drop
def plip(f=430, g=9): t = tt(.35); return fade(norm(np.sin(2 * np.pi * np.cumsum(f * (1 + g * t)) / SR) * np.exp(-t * 26) * (1 - np.exp(-t * 300))), .001, .05)
AIR.add(plip(330, 7), at('12', 5.05), .10, -.05); [AIR.add(lick(), at('12', u), .05 * rng.uniform(.5, 1), -.05) for u in np.arange(5.5, 9.3, .455)]
[AIR.add(lp(foot(3, 1), 1500), at('13', (k + .25) / .72), .11, -.15) for k in range(6)]; [AIR.add(plip(900, 6), at('13', (k + .25) / .72 + .02), .018, -.15) for k in range(6)]
NEST.add(plip(260, 5), at('15', 2.6), .07); [NEST.add(lick(), at('15', u), .04 * rng.uniform(.5, 1)) for u in np.arange(3, 8.7, .62)]
# the colony's murmur: thousands of feet, thicker as the nest grows; the whole summer rushes past in shot 10
grow = env([(0, 0), (at('06'), 0), (at('06', 4), .05), (at('07'), .16), (at('08', 8), .22), (at('09') - .02, .22), (at('09'), .07), (at('10') - .02, .07), (at('10', .3), .3), (at('10', 11.5), 1), (at('10', 14), .5), (at('11'), .42), (at('12') - .02, .42), (at('12'), 0), (at('15') - .02, 0), (at('15'), .32), (at('16'), .5), (at('17', 2), .55), (at('17', 9), .25), (at('17', 14), 0), (DUR, 0)])
p = grow[::480] ** 1.3
for c in (0, 1):
    x = np.zeros(N + 6000, F); k = np.nonzero(rng.random(len(p)) < 0)[0]
    n = rng.poisson(p * 3.4)
    for i in np.nonzero(n)[0]:
        for _ in range(n[i]): y = foot(int(rng.integers(14)), 0); j = int(i * 480 + rng.integers(480)); m = min(len(y), len(x) - j); x[j:j + m] += y[:m] * rng.random() ** 2
    NEST.b[c, :N] += lp(x, 5200, 1)[:N] * .042
t = np.arange(N) / SR; day = env([(0, 0)] + [(at('10', u), .5 - .5 * np.cos(2 * np.pi * (7 * np.interp(u, [0, 1.2, 12, 14.5], [0, .02, 1, 1.01]) + .28))) for u in np.arange(.1, 14.4, .05)] + [(at('11'), 0), (DUR, 0)])
for c in (0, 1): AMB.b[c, :N] += norm(bp(nz(N), 300, 2600, 1)) * day ** 2 * .030      # each day passes like a breath
# 17 the room: a clock, once the box is seen to stand on a table
for i in range(9):
    u = 11.6 + i; x = tt(.05); y = fade(norm(np.sin(2 * np.pi * (2350 if i % 2 else 2050) * x) * np.exp(-x * 160) + .5 * bp(nz(len(x)), 900, 5000) * np.exp(-x * 260)), .0004, .01)
    AMB.add(y, at('17', u), .016 * min(1, (u - 10.6) / 3) * min(1, max(0, (20.6 - u) / 1.5)), .45)
lap('effects')

# ---------- score. D major seen from B minor. The motif gains one note each time it returns, grain by grain
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def saw(f, n, det=0., vib=0., seed=0):
    r = np.random.default_rng(seed); t = np.arange(n) / SR; fr = f * 2 ** (det / 1200) * (1 + vib * .0045 * np.sin(2 * np.pi * r.uniform(4.6, 5.6) * t + r.uniform(0, 6)) * np.minimum(1, t / .8)); p = (np.cumsum(fr) / SR + r.random()) % 1; d = fr / SR; y = 2 * p - 1
    a = p < d; y[a] -= (2 * (p / d) - (p / d) ** 2 - 1)[a]; b = p > 1 - d; q = (p - 1) / d; y[b] -= (q * q + 2 * q + 1)[b]; return y.astype(F)
@lru_cache(None)
def strings(m, d, a=1.2, r=1.4, cut=1400, v=5, swell=0):
    n = int((d + r) * SR); f = hz(m); o = np.zeros((2, n), F)
    for i in range(v): y = saw(f, n, (i - (v - 1) / 2) * 5.5, 1, m * 7 + i); g = i / max(1, v - 1); o[0] += y * (1 - .7 * g); o[1] += y * (.3 + .7 * g)
    bow = 1 + .1 * bp(nz(n), 1500, 4500, 1); t = np.arange(n) / SR; e = np.minimum(1, t / a) ** 1.5 * np.clip((d + r - t) / r, 0, 1) ** 1.6 * (1 if not swell else .3 + .7 * np.clip(t / d, 0, 1) ** 1.7)
    fn = lambda q: (1 + .7 * np.exp(-((q - 480) / 260) ** 2) + .4 * np.exp(-((q - 1150) / 350) ** 2)) / np.sqrt(1 + (q / cut) ** 4) / np.sqrt(1 + (f * .6 / q) ** 6)
    return np.stack([shape(o[c] * bow, fn) * e.astype(F) / v * 1.2 for c in (0, 1)])
def chord(ms, t, d, g=.05, **k): [MUS.st(strings(m, round(d, 3), **k), t, g) for m in ms]
@lru_cache(None)
def _felt(m, d):
    x = tt(d); f = hz(m); r = np.random.default_rng(m); y = 0
    for det in (-.6, .7): y = y + sum(np.sin(2 * np.pi * f * 2 ** (det / 1200) * h * np.sqrt(1 + .0003 * h * h) * x + r.uniform(0, 6)) * np.exp(-x * (.55 + .5 * h) * (f / 220) ** .4) * a for h, a in [(1, 1), (2, .5), (3, .2), (4, .1), (5, .05), (6, .025)])
    k = lp(r.standard_normal(len(x)).astype(F), 500) * np.exp(-x * 45) * .9; return fade(norm((y * (1 - np.exp(-x * 420)) + k).astype(F)), .002, .6)
def felt(m, t, g=.15, d=5.): MUS.add(_felt(m, d), t + rng.uniform(-.012, .012), g * rng.uniform(.9, 1.05), np.clip((m - 64) / 40, -.45, .45))
@lru_cache(None)
def _pizz(m, v):   # plucked string: a delay line filled with noise
    r = np.random.default_rng(m * 9 + v); L = int(round(SR / hz(m))); n = int(1.1 * SR); y = np.zeros(n + L, F); y[:L] = lp(r.standard_normal(L).astype(F), 2600, 1); i = L
    while i < n + L: j = min(L, n + L - i); s = y[i - L:i - L + j]; q = np.concatenate([[y[i - L - 1] if i > L else 0], s[:-1]]); y[i:i + j] = .4965 * (s + q); i += j
    x = np.arange(n) / SR; return fade(norm(y[:n] * np.exp(-x * 4.2)), .001, .2)
def pizz(m, t, g=.1, pan=0.): MUS.add(_pizz(m, int(rng.integers(3))), t + rng.uniform(-.006, .006), g * rng.uniform(.85, 1.1), pan)
@lru_cache(None)
def _marimba(m): x = tt(1.2); f = hz(m); return fade(norm(np.sin(2 * np.pi * f * x) * np.exp(-x * 5.5) + .28 * np.sin(2 * np.pi * f * 3.93 * x) * np.exp(-x * 17) + .1 * np.sin(2 * np.pi * f * 9.6 * x) * np.exp(-x * 45) + .12 * lp(nz(len(x)), 900) * np.exp(-x * 70)), .001, .2)
def mar(m, t, g=.1, pan=0.): MUS.add(_marimba(m), t + rng.uniform(-.005, .005), g * rng.uniform(.8, 1.1), pan)
def drone(t, d, m, g): x = tt(d); y = sum(np.sin(2 * np.pi * hz(m) * k * x) * a for k, a in [(1, 1), (1.0016, .8), (2.001, .3), (3.003, .08)]) * (1 + .2 * np.sin(2 * np.pi * .11 * x)); MUS.add(fade(norm(y), min(3.5, d / 3), min(3.5, d / 3)), t, g)
def boom(t, g, f=46): x = tt(2.2); MUS.add(fade(norm(np.sin(2 * np.pi * np.cumsum(f * (1 + .9 * np.exp(-x * 26))) / SR) * np.exp(-x * 2.6)), .004, .3), t, g)
GRAINS = [62, 69, 71, 66, 74, 73, 69, 78]      # the motif in full
def motif(t, n, step=.8, g=.15, o=0, fn=felt): [fn(GRAINS[i] + o, t + i * step, g * (1 if i == 0 else .82)) for i in range(n)]
# I. one queen
drone(.3, 19, 38, .06); motif(at('01', 2.7), 1, g=.17); chord([74, 81], at('01', 2.9), 6.5, .010, a=3, cut=2600); motif(at('01', 5.6), 2, g=.16); felt(50, at('01', 8.6), .10); chord([50, 57, 62], at('01', 7.4), 3.4, .030, a=2, r=2.4)
motif(at('02', 1.2), 3, g=.15); chord([47, 54, 62], at('02', 2.2), 4.4, .036, a=2, r=2); felt(47, at('02', 4.62), .15); chord([43, 50, 59, 66], at('02', 6.4), 3.6, .036, a=1.6, r=2)
motif(at('03', .8), 4, .72, .14); chord([50, 57, 66], at('03', .6), 4.2, .034, a=1.6); chord([45, 52, 61, 64], at('03', 4.9), 4.2, .036, a=1.6, r=2.2); felt(57, at('03', 5.4), .1); felt(64, at('03', 6.4), .1)
drone(at('04', -.5), 11, 35, .07); chord([59, 66], at('04', .8), 7.5, .020, a=3, r=2.5); [felt(m, at('04', u), .11) for m, u in [(71, 1.6), (66, 3.1), (62, 4.9), (61, 7.2)]]
motif(at('05', .5), 5, .74, .13); chord([43, 50, 62, 66], at('05', .4), 3.6, .036); chord([45, 52, 61, 69], at('05', 4.3), 3.2, .038, r=2); motif(at('06', .6), 6, .74, .14); chord([47, 54, 62, 69], at('06', .3), 3.8, .040); chord([43, 50, 59, 66, 74], at('06', 4.2), 3.4, .042, a=1, r=2.4); felt(43, at('06', 4.4), .13); felt(74, at('06', 6.2), .10)
# II. the nest grows: a pulse to which one voice after another is added
BAR = 14.5 / 6; B = BAR / 4; P0 = at('10') - 10 * BAR; PROG = [(47, (59, 62, 66)), (43, (59, 62, 67)), (50, (57, 62, 66)), (45, (57, 61, 64))]
def pulse(b0, b1, lay):
    for b in range(b0, b1):
        r, c = PROG[b % 4]; t = P0 + b * BAR; L = lay(b); last = L >= 7
        if t < at('07'): continue
        for k in range(8):
            if L >= 1: pizz((r if k == 0 else r + 12 if k in (3, 6) else c[k % 3]), t + k * B / 2, .085 if k in (0, 3, 6) else .05, -.3)
            if L >= 3: mar(c[(k * 2 + 1) % 3] + 12, t + k * B / 2 + (B / 4 if L >= 6 else 0), .040, .35)
            if L >= 5: mar(c[(k + 1) % 3] + 24 if k % 2 else c[k % 3] + 12, t + k * B / 2, .030, -.55)
            if L >= 6: pizz(c[(k * 2) % 3] + 12, t + k * B / 2 + B / 4, .040, .15)
        if L >= 2: chord([r, c[0]], t, BAR * .92, .026 + .004 * L, a=.5, r=.6)
        if L >= 4: chord([c[1], c[2]], t, BAR * .92, .016 + .004 * L, a=.6, r=.6, cut=1800); boom(t, .10 + .012 * L)
        if L >= 6: boom(t + 2.5 * B, .10); chord([c[0] + 12, c[2] + 12], t, BAR * .92, .020, a=.7, r=.6, cut=2400)
pulse(0, 16, lambda b: 1 if b < 2 else 2 if b < 4 else 3 if b < 7 else 2 if b < 10 else b - 7 if b < 14 else 7)
[felt(GRAINS[i], P0 + (4 + i * .5) * BAR, .12) for i in range(6)]; motif(P0 + 7 * BAR, 7, B, .12)
for i in range(16): m = [74, 74, 78, 76, 74, 71, 69, 71, 74, 78, 81, 79, 78, 76, 74, 73][i]; MUS.st(strings(m, round(B * 1.5 * .95, 3), .18, .5, 2300, 4), P0 + 12 * BAR + i * B * 1.0, .045 + .0015 * i)
boom(at('11'), .16); chord([47, 54, 62, 66], at('11', 0), 3.6, .040, a=.08, r=2.4); [felt(m, at('11', u), .12) for m, u in [(74, .1), (71, 1.2), (69, 2.6), (74, 2.95), (69, 3.6), (74, 3.95), (66, 5.4), (62, 6.6)]]; chord([43, 50, 59], at('11', 4.2), 3.6, .034, r=2.4)
# III. the trail
chord([74, 81], at('12', .4), 5, .010, a=3, cut=2800); felt(62, at('12', 1.0), .10); felt(69, at('12', 2.6), .10); chord([50, 57, 66, 73], at('12', 5.0), 4.2, .032, a=1.4, r=1.8); [felt(m, at('12', 5.1 + u), .11) for m, u in [(66, 0), (69, .35), (73, .7), (78, 1.05), (81, 1.6)]]
def trail(s, u0, n, lay, prog):
    for b in range(n):
        r, c = prog[b % len(prog)]; t = at(s, u0) + b * BAR
        for k in range(8):
            pizz(r + 12 if k in (0, 3, 6) else c[k % 3], t + k * B / 2, .06, -.25)
            if lay + b >= 2: mar(c[(k * 2) % 3] + 12, t + k * B / 2 + B / 4, .032, .35)
        chord([r + 12, c[0]] + ([c[1], c[2]] if lay + b > 2 else []), t, BAR * .92, .026, a=.6, r=.7)
TP = [(43, (59, 62, 67)), (45, (57, 61, 64)), (47, (59, 62, 66)), (43, (59, 62, 67)), (50, (57, 62, 66)), (45, (57, 61, 64)), (43, (59, 62, 67))]
trail('13', .1, 7, 0, TP); motif(at('13', 2.5), 7, B, .11); motif(at('14', .1 + 1.9), 8, B, .12); chord([62, 66, 69, 74], at('14', 7.3), 1.2, .03, a=.5, r=1.6)
# IV. the colony: strings alone, then everything in its simplest form
for ms, u, d in [([43, 50, 59, 62], .3, 3.8), ([45, 52, 57, 61], 4.3, 2.2), ([42, 50, 57, 62], 6.6, 2.4)]: chord(ms, at('15', u), d, .038, a=1.2, r=1.6)
for m, u, d in [(66, .8, 1.6), (69, 2.6, 1.5), (71, 4.3, 1.1), (69, 5.5, .9), (66, 6.6, 2.0)]: MUS.st(strings(m, d, .5, .9, 1900, 3), at('15', u), .050)
for ms, u, d in [([47, 54, 59, 62], .2, 3.4), ([43, 50, 59, 66], 3.8, 3.4), ([45, 52, 61, 64], 7.4, 3.2)]: chord(ms, at('16', u), d, .042, a=1.3, r=1.7)
motif(at('16', .9), 8, .86, .13); felt(35, at('16', .3), .12, 6); felt(45, at('16', 7.5), .11)
E = at('17', .5)
for i, (ms, d) in enumerate([([38, 50, 57, 66], 2.3), ([37, 49, 57, 64], 2.3), ([35, 47, 54, 62, 66], 2.3), ([43, 50, 59, 62, 67], 2.3), ([42, 50, 57, 66, 69], 2.3), ([43, 50, 59, 67, 71], 2.3), ([45, 52, 57, 61, 69], 2.3), ([38, 45, 54, 62, 66, 74], 4.0)]): chord(ms, E + i * 2.0, d if i < 7 else 4.2, .030 + .0045 * min(i, 6), a=.7 if i < 7 else .5, r=.9 if i < 7 else 2.6, cut=1300 + 130 * i); felt(ms[0] + (12 if ms[0] < 40 else 0), E + i * 2.0, .11)
for i, (m, u, d) in enumerate([(74, 0, 1.8), (76, 2, 1.8), (78, 4, 1.3), (81, 5.4, .5), (83, 6, 1.8), (81, 8, 1.8), (79, 10, .9), (78, 11, .9), (76, 12, 1.8), (74, 14, 3.6)]): MUS.st(strings(m, d, .35, .9, 2500, 5), E + u, .032 + .0025 * i)
for i in range(28): r = [(62, 69, 74), (61, 69, 76), (59, 66, 74), (62, 67, 71), (62, 69, 78), (62, 71, 79), (61, 69, 76)][i // 4]; mar(r[(i * 2) % 3], E + i * .5, .022 + .0008 * i, .4); pizz(r[i % 3] - 12, E + i * .5 + .25, .028 + .0008 * i, -.4)
[boom(E + u, g) for u, g in [(4, .08), (8, .11), (12, .13), (14, .17)]]; motif(E + 14.6, 3, .62, .12, 12); felt(62, at('17', 18.4), .13, 2.6)
lap('score')

# ---------- rooms: open garden, tight tunnel, warm hall for the music
a = AIR.rev(space(.9, 250, 7000, .008, seed=1), .10); n = NEST.rev(space(.34, 160, 3800, .002, 1.6, 2), .42, .9); m = MUS.rev(space(3.0, 110, 6500, .025, seed=4), .32)
np.save(os.path.join(WORK, 'stems.npy'), np.stack([m, a, n, AMB.b[:, :N]]).astype(F)); lap('stems')
