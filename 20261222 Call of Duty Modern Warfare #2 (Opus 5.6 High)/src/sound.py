# The complete soundtrack of "Dead Tonnage", synthesised with numpy: weather, effects, voices' radio treatment and score.
#   python sound.py WORKDIR     synthesises every part into WORKDIR/stems.npy (about 2 to 3 minutes)
#   python mix.py WORKDIR       balances them into WORKDIR/sound.wav (48 kHz stereo)
import numpy as np, sys, os, wave, time
from numpy.fft import rfft, irfft, rfftfreq
import voices as V
SR = 48000; HERE = os.path.dirname(os.path.abspath(__file__)); WORK = sys.argv[1]
SH = [('01', 11.5), ('02', 6.5), ('03', 5.5), ('04', 6.5), ('05', 6), ('06', 6.5), ('07', 8), ('08', 7), ('09', 6), ('10', 8.5), ('11', 6.5), ('12', 4.5), ('13', 5.5), ('14', 3.2), ('15', 4), ('16', 5.2), ('17', 5), ('18', 5.5), ('19', 4.6), ('20', 5.2), ('21', 3), ('22', 8.5), ('23', 7.5), ('24', 8), ('25', 11.5), ('26', 10), ('27', 8.5)]
T = {}; _t = 0
for k, d in SH: T[k] = _t; _t += round(d * 24) / 24
DUR = _t; N = int(DUR * SR); rng = np.random.default_rng(9)
def at(s, u): return T[s] + u
F = np.float32
# ---------- tools
def good(n):  # next length made of 2, 3 and 5 only: fast transforms
    b = 1 << int(np.ceil(np.log2(n))); 
    for p5 in (1, 5, 25, 125):
        for p3 in (1, 3, 9, 27, 81):
            q = p5 * p3; k = 1 << max(1, int(np.ceil(np.log2(n / q)))); b = min(b, q * k) if q * k >= n else b
    return b
_c = [time.time()]
def lap(s): print(f'{s:12s} {time.time() - _c[0]:6.1f} s', flush=True); _c[0] = time.time()
def nz(n): return rng.standard_normal(int(n)).astype(F)
def tt(d): return np.arange(int(d * SR), dtype=F) / SR
def shape(x, fn):
    n = len(x); m = good(n + 2000)
    X = rfft(x, m); f = rfftfreq(m, 1 / SR); return irfft(X * fn(np.maximum(f, 1)), m)[:n].astype(F)
def lp(x, fc, o=4): return shape(x, lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * o)))
def hp(x, fc, o=4): return shape(x, lambda f: 1 / np.sqrt(1 + (fc / f) ** (2 * o)))
def bp(x, a, b, o=3): return shape(x, lambda f: 1 / np.sqrt((1 + (a / f) ** (2 * o)) * (1 + (f / b) ** (2 * o))))
def norm(x, p=1.): return x * (p / (np.abs(x).max() + 1e-9))
def fade(x, a=.005, b=.02):
    x = x.copy(); i, j = max(1, int(a * SR)), max(1, int(b * SR)); x[:i] *= np.linspace(0, 1, i, dtype=F)[:len(x[:i])]; x[-j:] *= np.linspace(1, 0, len(x[-j:]), dtype=F); return x
def curve(pts, n=N, t0=0.): p = np.array(pts, dtype=float); return np.interp(np.arange(0, n, 256) / SR + t0, p[:, 0], p[:, 1]).repeat(256)[:n].astype(F) if n > 200000 else np.interp(np.arange(n) / SR + t0, p[:, 0], p[:, 1]).astype(F)
class Bus:
    def __init__(s): s.b = np.zeros((2, N + SR * 8), F)
    def add(s, x, t, g=1., pan=0.):
        i = int(t * SR); 
        if i < 0: x = x[-i:]; i = 0
        n = min(len(x), s.b.shape[1] - i)
        if n <= 0: return
        a = (pan + 1) * np.pi / 4; s.b[0, i:i + n] += x[:n] * (g * np.cos(a) * 1.414); s.b[1, i:i + n] += x[:n] * (g * np.sin(a) * 1.414)
    def rev(s, ir, wet, dry=1.):
        m = good(s.b.shape[1] + ir.shape[1])
        for c in range(2): w = irfft(rfft(s.b[c], m) * rfft(ir[c], m), m)[:s.b.shape[1]].astype(F); s.b[c] = s.b[c] * dry + w * wet
        return s.b
def space(d, lo, hi, pre=.01, early=(), damp=2.5, seed=1):
    r = np.random.default_rng(seed); n = int(d * SR); t = np.arange(n) / SR; o = np.zeros((2, n + int(pre * SR)), F)
    for c in range(2):
        x = r.standard_normal(n).astype(F); a = bp(x, lo, 900) * np.exp(-6.9 * t / d) + bp(r.standard_normal(n).astype(F), 900, hi) * np.exp(-6.9 * t / d * damp); o[c, int(pre * SR):] = a / np.sqrt((a ** 2).sum())
        for e, g in early: k = int(e * (1 + .06 * c) * SR); o[c, k:k + 90] += (r.standard_normal(90) * np.exp(-np.arange(90) / 25) * g * .35)[:max(0, min(90, o.shape[1] - k))]
    return o
YARD, HOLD, CORR, MUS, DRY = Bus(), Bus(), Bus(), Bus(), Bus()
def modal(freqs, d, dec, g=None, seed=0):
    t = tt(d); r = np.random.default_rng(seed); o = np.zeros(len(t), F)
    for i, f in enumerate(freqs): a = (g[i] if g is not None else 1 / (1 + i * .35)); o += (a * np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t * dec * (1 + (f / freqs[0]) * .06))).astype(F)
    return norm(o)
def hull(d=4, f0=61, seed=1): r = np.random.default_rng(seed); f = f0 * np.cumprod(np.concatenate([[1], r.uniform(1.13, 1.42, 13)])); x = modal(f, d, 1.6, seed=seed); k = nz(len(x)) * np.exp(-tt(d) * 60); return fade(norm(x + .5 * lp(k, 2500)), .001, .2)
def groan(d=4, f=48, seed=1, bright=700):  # metal under load: stick-slip pulses through moving resonances
    r = np.random.default_rng(seed); t = tt(d); k = np.interp(t, np.linspace(0, d, 9), r.uniform(.6, 1.7, 9)); ph = np.cumsum(f * k * (1 + .04 * lp(nz(len(t)), 9, 2) * 20) / SR); x = ((ph % 1) ** 6).astype(F) - .14; x += .25 * nz(len(t)) * (ph % 1) ** 3
    y = sum(bp(x, c * .93, c * 1.07, 2) * g for c, g in [(f * 2.1, 1), (f * 3.7, .9), (f * 6.3, .8), (f * 10.9, .55), (bright, .5), (bright * 1.9, .22)]); return fade(norm(y.astype(F)), .3, .5)
# ---------- weather and beds over the whole film
outside = curve([(0, .0), (4, .10), (6, .55), (at('02', 0), .8), (at('03', 0), 1), (at('06', 6), 1), (at('07', 0), .34), (at('08', 0), .10), (at('09', 0), .05), (at('12', 0) - .02, .05), (at('12', 0), .75), (at('13', 0), .42), (at('17', 0) - .02, .42), (at('17', 0), 1), (at('22', 0), .9), (at('22', 7), .5), (at('23', 0), .30), (at('24', 0) - .5, .28), (at('24', 1.5), 0), (DUR, 0)])
def bed(fn, g):
    for c in (0, 1): DRY.b[c, :N] += norm(shape(nz(N), fn), 1) * g * outside
bed(lambda f: (1 / (1 + (f / 5200) ** 4)) * (1 / (1 + (420 / f) ** 2)) * (f / 1000) ** -.35, .30)      # rain
bed(lambda f: 1 / (1 + (f / 260) ** 3) / (1 + (38 / f) ** 4), .16)                                          # heavy rain on plate and mud
gust = (.45 + .55 * np.clip(lp(nz(N // 256 + 1), 90, 2) * 18 + .5, 0, 1)).repeat(256)[:N].astype(F)
for c in (0, 1): DRY.b[c, :N] += norm(bp(nz(N), 170, 620, 2)) * gust * .11 * np.maximum(outside, curve([(0, .05), (8, .3), (at('24', 0), .1), (at('24', 3), .4), (at('26', 8), .4), (DUR - 6, 0)]))
drop = [fade(norm(bp(nz(900), f, f * 1.8) * np.exp(-np.arange(900) / 110).astype(F)), .0005, .004) for f in (1700, 2400, 3300, 4700, 6200)]
for _ in range(5200):
    t = rng.uniform(5, DUR - 40); g = float(np.interp(t, np.arange(0, N, 24000) / SR, outside[::24000]))
    if rng.random() < g: DRY.add(drop[rng.integers(5)], t, .02 + .07 * rng.random() ** 3, rng.uniform(-1, 1))
def drip(f): t = tt(.12); return norm(np.sin(2 * np.pi * np.cumsum(f * (1 + 5 * t)) / SR) * np.exp(-t * 45)).astype(F)
for a, b, n, bus in [(at('07', 0), at('08', 0), 14, HOLD), (at('08', 0), at('12', 0), 24, CORR), (at('13', 0), at('17', 0), 14, HOLD), (at('23', 0), at('24', 0), 5, YARD)]:
    for _ in range(n): bus.add(drip(rng.uniform(500, 1300)), rng.uniform(a, b), .07 * rng.random(), rng.uniform(-.8, .8))
roomtone = lp(nz(int(29 * SR)), 180) * 1.; hum = sum(np.sin(2 * np.pi * 50 * k * tt(29)) * g for k, g in [(1, .5), (2, 1), (3, .3), (4, .35), (6, .12)])
CORR.add(fade(norm(roomtone) * .05 + (hum * .012).astype(F), 1, .1), at('08', 0) - .6, 1)
def water(d, g=1): x = nz(d * SR); e = np.clip(.35 + lp(nz(d * SR), 1.1, 2) * 120, .05, 1); return fade(norm(bp(x, 300, 2600, 2) * e + .8 * lp(nz(d * SR), 240) * np.roll(e, 9000)), 2, 3) * g
for p in (-.8, .8): DRY.add(water(at('27', 5) - at('24', 0)), at('24', 0), .12, p)
lap('beds')
# ---------- one-shot effects
def thunder(d=7, s=1): t = tt(d); r = np.random.default_rng(s); e = np.interp(t, np.linspace(0, d, 40), r.uniform(.2, 1, 40)) * np.exp(-t * .75) * (1 - np.exp(-t * 30)); return norm(lp(nz(len(t)), 130, 2) * e * 1.2 + bp(nz(len(t)), 200, 1500, 2) * e * np.exp(-t * 2.6) * .9)
YARD.add(thunder(7, 3), at('02', 3.95), .85, .2); YARD.add(thunder(6, 8), 6.2, .22, -.6); YARD.add(thunder(6, 5), at('05', 4), .2, .7); YARD.add(thunder(7, 6), at('18', 1), .3, -.5)
def step(wet=1.):
    d = .32; t = tt(d); a = lp(nz(len(t)), 190) * np.exp(-t * 34) * 5; b = bp(nz(len(t)), 500, 3600, 2) * (np.exp(-((t - .035) / .03) ** 2) + .55 * np.exp(-((t - .15) / .05) ** 2)); return fade(norm(a + b * wet * 1.7), .002, .04)
def boots(s, t0, t1, rate, g, n=4, bus=YARD, wet=1.):
    for i in range(n):
        x = at(s, t0) + rng.random() / rate
        while x < at(s, t1): bus.add(step(wet), x, g * rng.uniform(.5, 1) * (1 if i == 0 else .6), rng.uniform(-.5, .5) * (.4 + i * .3)); x += rng.uniform(.93, 1.07) / rate
boots('03', 0, 5.5, 1.75, .30); boots('04', 0, 6.5, 1.75, .10, 3); boots('05', 0, 6, 1.7, .24, 2); boots('06', 1.4, 5.6, 1.5, .13, 1); boots('07', 0, 8, 1.7, .10, 3, HOLD, .5); boots('08', 0, 6.6, 1.7, .16, 2, CORR, .35)
boots('12', 0, 4.5, 2.5, .17, 6); boots('18', 0, 5.5, 2.9, .36, 4); boots('20', 0, 1.2, 2.6, .2, 2); boots('23', 0, 7.5, 1.45, .2, 5)
def cloth(): d = .22; t = tt(d); return fade(norm(bp(nz(len(t)), 900, 5200, 2) * np.sin(np.pi * t / d) ** 2), .01, .03)
for s in ('03', '05', '08', '13', '18', '20'):
    for u in np.arange(.2, dict(SH)[s], .37): (CORR if s == '08' else HOLD if s == '13' else YARD).add(cloth(), at(s, u) + rng.uniform(-.1, .1), .025, rng.uniform(-.4, .4))
clank = lambda f0, d=1.2, dec=7, seed=0: fade(modal(f0 * np.array([1, 1.48, 2.13, 2.76, 3.51, 4.9, 6.3]), d, dec, seed=seed), .0005, .05)
# cutting torches, far off
def torch(d): e = np.clip(.5 + lp(nz(d * SR), 6, 2) * 40, 0, 1); return fade(norm(hp(nz(d * SR), 2600) * e + .8 * bp(nz(d * SR), 380, 900) * .6), .4, .5)
YARD.add(torch(8), 5.5, .05, .45); YARD.add(torch(6), at('02', 0), .05, -.4); YARD.add(torch(5.5), at('05', 0), .06, .5)
for t, g, p, s in [(8.6, .3, .5, 1), (at('02', 5.4), .25, -.5, 2), (at('05', 2.9), .3, .7, 3), (at('07', 3.3), .32, -.6, 4), (at('07', 7.4), .3, .5, 5), (at('10', 7.7), .16, .3, 6), (at('26', 4), .06, .6, 7)]: (HOLD if t > at('07', 0) and t < at('08', 0) else YARD).add(hull(5, 48 + 9 * s, s), t, g, p)
for t, d, f, g, p, s in [(7, 4.5, 44, .16, .3, 1), (at('04', .8), 5, 40, .34, -.1, 2), (at('07', .8), 5, 52, .2, .3, 3), (at('08', 2.6), 4, 66, .13, -.4, 4), (at('20', 3.2), 2.4, 46, .34, 0, 5)]: YARD.add(groan(d, f, s), t, g, p)
# guard torch pass in 06: gravel, breath held, keys
for u in np.arange(1.2, 5.4, .62): YARD.add(step(.9), at('06', u), .16 + .12 * np.exp(-((u - 4.4) / 1.2) ** 2), .8 - u * .3)
lap('steps')
# ---------- morse
CODE = dict(A='.-', B='-...', C='-.-.', D='-..', E='.', F='..-.', G='--.', H='....', I='..', J='.---', K='-.-', L='.-..', M='--', N='-.', O='---', P='.--.', Q='--.-', R='.-.', S='...', T='-', U='..-', V='...-', W='.--', X='-..-', Y='-.--', Z='--..')
def morse(text, dit=.072, t=.25):
    o = []
    for c in text:
        if c == ' ': t += dit * 4; continue
        for e in CODE[c]: l = dit if e == '.' else dit * 3; o.append((t, l)); t += l + dit
        t += dit * 2
    return o
def tone(l, f=690): t = tt(l + .012); return fade((np.sin(2 * np.pi * f * t) + .12 * np.sin(6 * np.pi * f * t)).astype(F), .006, .006)
def key(t0, t1, text, g, bus, pan=0, f=690, dit=.072, click=0, start=.25):
    for a, l in morse(text, dit, start):
        if t0 + a > t1: break
        bus.add(tone(l, f), t0 + a, g, pan)
        if click: bus.add(fade(clank(1900, .05, 90) + .5 * lp(step(0)[:2400], 900), .0005, .02), t0 + a, click, pan); bus.add(clank(1500, .04, 110, 3), t0 + a + l, click * .6, pan)
key(.3, 9.8, 'ORSOLA BELL', .10, CORR, 0, 640); key(at('07', 6.4), at('08', 0), 'ELI WARD', .02, HOLD, .2)
key(at('08', 0), at('08', 7), 'MARA QUILL  TOM', .05, CORR, .1); key(at('09', 0), at('10', .75), 'ANNA HOLT  IVO MARSH  PETER ROOK', .11, CORR, .05, click=.30)
stat = bp(nz(int(10.5 * SR)), 500, 3000, 2); DRY.add(fade(norm(stat) * np.clip(.4 + lp(nz(len(stat)), 3, 2) * 50, .1, 1), 1, 3), .1, .035)
lap('morse')
# ---------- weapons
def shot(kind, seed):
    r = np.random.default_rng(seed); d = .55; t = tt(d); k = r.uniform(.92, 1.08); a, b, c, lo = dict(op=(1.0, .9, .45, 95), gd=(.8, 1.1, .5, 80), mg=(1, 1.4, 1.2, 58))[kind]
    crack = hp(nz(len(t)), 1400) * np.exp(-t * 190 * k); body = bp(nz(len(t)), 160, 1500 * k, 2) * np.exp(-t * 34 * k); f = lo * k * (1 + 2.2 * np.exp(-t * 45)); sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 20)
    air = bp(nz(len(t)), 700, 5000, 2) * np.exp(-t * 13) * .12; x = norm(crack) * a + norm(body) * b + sub * c + norm(air) * .13; x = np.tanh(x * 2.4); return fade(norm(x), .0004, .1)
SHOTS = {k: [shot(k, i) for i in range(9)] for k in ('op', 'gd', 'mg')}
mech = [clank(2100 + 260 * i, .07, 60, i) for i in range(5)]
brass = [clank(3100 + 420 * i, .3, 22, i) for i in range(5)]
def bursts(l, rpm=750): return [a + i * 60 / rpm for a, n in l for i in range(n)]
def ric(): d = .7; t = tt(d); f0 = rng.uniform(1700, 3600); f = f0 * np.exp(-t * rng.uniform(.8, 2.2)) * (1 + .02 * np.sin(2 * np.pi * 27 * t)); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5.5) + .5 * bp(nz(len(t)), 1500, 5000) * np.exp(-t * 16) * 2; return fade(norm(x.astype(F)), .001, .1)
def whizz(): d = .16; t = tt(d); return fade(norm(bp(nz(len(t)), 1300, 7000, 2) * np.exp(-((t - .05) / .022) ** 2)), .002, .02)
def fire(s, l, kind, g, pan, bus, close=0, hits=.3):
    for i, u in enumerate(l):
        if u > dict(SH)[s]: continue
        x = SHOTS[kind][rng.integers(9)]; bus.add(x, at(s, u), g * rng.uniform(.85, 1), pan)
        if close: DRY.add(x, at(s, u), g * .55, pan * .5); DRY.add(mech[i % 5], at(s, u) + .03, .10 * close, pan); DRY.add(brass[rng.integers(5)], at(s, u) + rng.uniform(.4, .75), .035 * close, pan + .3)
        if rng.random() < hits: bus.add(ric() if rng.random() < .5 else hull(1.5, rng.uniform(150, 330), int(rng.integers(99))), at(s, u) + .06, .10 * rng.uniform(.5, 1.3), rng.uniform(-1, 1))
B1 = bursts([(.2, 5), (1.1, 4), (2.0, 6), (3.2, 5), (4.1, 4)]); B2 = bursts([(.55, 4), (1.5, 6), (2.7, 4), (3.6, 6)], 680); B3 = bursts([(.05, 3), (.9, 7), (2.3, 5), (3.9, 7)], 800)
G1 = bursts([(.35, 6), (1.7, 5), (2.9, 7), (4.2, 5)], 600); G2 = bursts([(.8, 5), (2.2, 6), (3.5, 6)], 640); G3 = bursts([(.1, 4), (1.3, 7), (3.0, 5)], 560)
for l, k, g, p in [(B1, 'op', .55, -.5), (B2, 'op', .5, .35), (B3, 'op', .42, .7), (G1, 'gd', .24, -.2), (G2, 'gd', .22, .1), (G3, 'gd', .2, .3)]: fire('13', l, k, g, p, HOLD)
P1 = bursts([(.25, 6), (1.15, 5), (1.95, 9)], 780); PV = bursts([(.45, 4), (1.15, 5), (2.15, 4), (2.75, 6)], 760)
fire('14', P1, 'op', .8, .15, HOLD, 1, .1); fire('14', [u + .07 for u in G2], 'gd', .2, .7, HOLD, 0, .2); fire('15', PV, 'op', .85, 0, HOLD, 1, .3); fire('15', G3, 'gd', .25, .4, HOLD, 0, .4); fire('16', [.1, .2, .3, .4, .62], 'gd', .25, .1, HOLD)
for s, a, b, n in [('13', 0, 5.5, 12), ('14', 0, 3.2, 7), ('15', 0, 4, 9), ('18', 0, 5.5, 14), ('20', 0, 5, 7)]:
    for _ in range(n): DRY.add(whizz(), at(s, rng.uniform(a, b)), .16, rng.uniform(-1, 1))
MG = bursts([(.2, 9), (1.3, 12), (2.6, 10), (3.7, 14)], 640); TG = bursts([(2.0, 10), (3.2, 12), (4.2, 9)], 620)
fire('18', MG, 'mg', .5, -.3, YARD, 0, .15); fire('19', TG, 'mg', .62, .1, YARD, 0, .3); fire('20', bursts([(.3, 8), (1.6, 7), (3.3, 9), (4.5, 6)], 620), 'mg', .5, -.5, YARD, 0, .6); fire('21', [.15, .35, .5, .62, .74, .84, .95], 'op', .5, -.5, YARD, 0, 0)
SPL = [fade(norm(bp(nz(.4 * SR), 350, 4200, 2) * np.exp(-((tt(.4) - .06) / .07) ** 2)), .004, .05) for _ in range(8)]; splash = lambda: SPL[rng.integers(8)]
for u in MG: YARD.add(splash(), at('18', u) + .13, .14, rng.uniform(-.7, .7))
def boomx(d=6, size=1., seed=0):
    t = tt(d); f = (26 + 60 * np.exp(-t * 7)) / size ** .3; sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.7 / size); x = sub * 1.5
    for a, b, k, g in [(30, 160, 1.3, 1.6), (160, 600, 2.4, 1.2), (600, 2400, 5.5, .9), (2400, 9000, 13, .7)]: x += norm(bp(nz(len(t)), a, b, 2)) * np.exp(-t * k / size) * g * (1 - np.exp(-t * 900))
    x += norm(bp(nz(len(t)), 60, 420, 2)) * np.exp(-((t - .5) / .5) ** 2) * .5; return fade(np.tanh(x * 1.5).astype(F), .0008, .6)
def debris(d, n, g, bus, t0, spread=1.):
    for _ in range(n): u = rng.random() ** 1.6 * d; bus.add(clank(rng.uniform(260, 2600), .7, rng.uniform(8, 25), int(rng.integers(999))) if rng.random() < .5 else splash(), t0 + .25 + u, g * rng.uniform(.2, 1) * (1 - u / d * .7), rng.uniform(-spread, spread))
def ring(d, f=3150): t = tt(d); return fade((np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 1.007 * t)).astype(F) * np.exp(-t * .7), .15, .4)
EXPL = at('16', .9); HOLD.add(boomx(7, 1.25), EXPL, 1.15); DRY.add(boomx(4, 1.1), EXPL, .75); debris(3.6, 40, .10, HOLD, EXPL + .3); DRY.add(ring(4), EXPL + .12, .030)
lap('weapons')
# ---------- alarm
def horn(l, f): t = tt(l); ph = f * t + .012 * np.sin(2 * np.pi * 5 * t); x = np.tanh(3 * np.sin(2 * np.pi * ph)) + .6 * np.tanh(3 * np.sin(2 * np.pi * ph * 1.335)); return fade(bp(x.astype(F), 250, 2400, 2), .05, .12)
x = at('12', 0) - .35
while x < at('16', .5): (YARD if x < at('13', 0) else HOLD).add(horn(.72, 311), x, .16 if x < at('13', 0) else .055, .3); (YARD if x < at('13', 0) else HOLD).add(horn(.6, 247), x + .78, .16 if x < at('13', 0) else .055, .3); x += 1.7
YARD.add(horn(1.1, 311), at('11', 5.7), .07, .3)
# ---------- helicopter (17 to 20), truck (19 to 20), boat (24 to 27)
def heli(d):
    t = tt(d); ph = (17.5 * t + .1 * np.sin(2 * t)) % 1; e = np.exp(-ph * 7) + .5 * np.exp(-((ph - .5) % 1) * 9); x = norm(lp(nz(len(t)), 420, 2)) * e * 1.3 + norm(bp(nz(len(t)), 700, 3000, 2)) * e ** 2 * .35 + .7 * np.sin(2 * np.pi * 52 * np.minimum(ph, .5) / 17.5 * 1) * np.exp(-ph * 5)
    return (norm(x.astype(F)) + .035 * np.sin(2 * np.pi * 1130 * t) + .03 * norm(bp(nz(len(t)), 3000, 6500))).astype(F)
hx = heli(26) * curve([(0, 0), (2.5, .12), (5, .65), (7.4, 1), (10, .75), (13, .5), (18, .5), (22, .45), (25, .1), (26, 0)], 26 * SR); YARD.add(hx, at('17', 0) - 2.5, .34, -.15); DRY.add(lp(hx, 170), at('17', 0) - 2.5, .30)
def engine(d, rpm, cyl=3, rough=.4): t = tt(d); f = np.interp(t, *zip(*rpm)) / 60 * cyl; ph = np.cumsum(f * (1 + .02 * lp(nz(len(t)), 20, 2) * 15)) / SR; p = (ph % 1); x = np.exp(-p * 6) * (1 + rough * nz(len(t)) * .6) - .17; x = lp(x.astype(F), 900, 2) + .7 * bp(x.astype(F), 60, 190, 2) + .25 * bp(nz(len(t)) * (1 - p).astype(F), 500, 2500, 2); return norm(np.tanh(x * 2.5).astype(F))
tr = engine(10.4, [(0, 1500), (1.2, 2300), (1.6, 1700), (2.7, 2500), (3.0, 1500), (3.6, 750), (10.4, 720)]) * curve([(0, .1), (2.6, 1), (3.6, .55), (10, .4), (10.4, 0)], int(10.4 * SR)); YARD.add(tr, at('19', 0), .40, .15)
t = tt(1.0); sq = norm(np.sin(2 * np.pi * np.cumsum(1250 - 260 * t + 40 * np.sin(2 * np.pi * 31 * t)) / SR).astype(F) * .5 + .8 * bp(nz(SR), 300, 1500, 2) * 2) * np.sin(np.pi * t) ** .7; YARD.add(fade(sq.astype(F), .1, .2), at('19', 2.35), .22, .1); YARD.add(splash(), at('19', 2.7), .4, 0); YARD.add(clank(210, 1.4, 6, 4), at('19', 3.1), .25, 0)
bt = engine(at('27', 1) - at('24', 0), [(0, 2100), (30, 2000)], 2, .25) * curve([(0, 0), (2, .8), (at('25', 0) - at('24', 0) - .05, .8), (at('25', 0) - at('24', 0), 1), (at('26', 0) - at('24', 0) - .05, 1), (at('26', 0) - at('24', 0), .32), (at('26', 8) - at('24', 0), .12), (at('27', 1) - at('24', 0), 0)], int((at('27', 1) - at('24', 0)) * SR)); DRY.add(lp(bt, 620, 2), at('24', 0), .085)
lap('engines')
# ---------- chains and the fall of the bow
def chainrun(t0, d, n, g, pan=0):
    for i in range(n): YARD.add(clank(rng.uniform(340, 900), .5, rng.uniform(12, 26), int(rng.integers(999))), t0 + d * (i / n) ** .9 + rng.uniform(-.01, .01), g * rng.uniform(.4, 1), pan + rng.uniform(-.3, .3))
YARD.add(groan(1.4, 72, 21, 1100), at('21', -.3), .30, -.2)
for u, g in [(.95, 1.0), (1.3, .75)]: YARD.add(hull(3.5, 170, 31), at('21', u), .7 * g, -.2); DRY.add(SHOTS['mg'][2], at('21', u), .6 * g); chainrun(at('21', u + .05), 1.5, 26, .15 * g, -.4 + u * .3)
w = tt(.7); YARD.add(fade(norm(bp(nz(len(w)), 250, 1800, 2) * np.exp(-((w - .22) / .1) ** 2)), .01, .1), at('21', 1.0), .5, -.6)
FALLT = at('22', 0); HIT = at('22', 4.2)
YARD.add(groan(4.6, 38, 41, 520), FALLT - .4, .85); YARD.add(groan(3.6, 57, 42, 900), FALLT + .4, .5, .4); chainrun(FALLT + .3, 3.2, 46, .13); 
for u, g in [(.6, .5), (1.4, .6), (1.75, .55)]: YARD.add(hull(4, 90 + 40 * u, int(50 + u * 10)), FALLT + u, g, rng.uniform(-.5, .5)); DRY.add(SHOTS['mg'][4], FALLT + u, .4 * g)
w = tt(3); ws = norm(lp(nz(len(w)), 420, 2) * (w / 3) ** 2.4); YARD.add(ws, HIT - 3, .55)
YARD.add(boomx(8, 2.1), HIT, 1.35); DRY.add(boomx(6, 1.9), HIT, 1.0); YARD.add(hull(8, 33, 61), HIT + .01, 1.0); YARD.add(hull(7, 47, 62), HIT + .12, .7, .4); YARD.add(hull(6, 71, 63), HIT + .55, .45, -.5); debris(4.2, 60, .13, YARD, HIT + .2)
w = tt(5.5); YARD.add(fade(norm(bp(nz(len(w)), 120, 1900, 2) * (1 - np.exp(-w * 3)) * np.exp(-w * .75)), .01, .5), HIT + .2, .42); YARD.add(groan(5, 35, 71, 420), HIT + 1.8, .34, .2)
DRY.add(ring(7, 2790), HIT + .4, .026)
for i, u in enumerate(np.arange(1.0, 8.5, .95)): YARD.add(hull(3, 80 + 17 * (i % 4), 80 + i), at('23', 0) - 1.5 + u, .10 * (1 - u / 10), rng.uniform(-.7, .7))
def breath(d): t = tt(d); return fade(norm(bp(nz(len(t)), 420, 1900, 2) * np.sin(np.pi * t / d) ** 1.6), .05, .1)
for i, u in enumerate(np.arange(.3, 7, .82)): DRY.add(breath(.55), at('23', u), .040 if i % 2 else .028, -.1)
for i, u in enumerate(np.arange(.15, 4, .62)): DRY.add(breath(.4), at('15', u), .03)
lap('fall')
# ---------- voices
VO = np.zeros(N, F); DRYV = Bus()
def vload(i):
    w = wave.open(os.path.join(HERE, 'voices', V.name(i))); x = np.frombuffer(w.readframes(-1), '<i2').astype(F) / 32768; r = w.getframerate(); X = rfft(x); m = int(len(x) * SR / r); Y = np.zeros(m // 2 + 1, complex); k = min(len(X), len(Y)); Y[:k] = X[:k]; return (irfft(Y, m) * m / len(x)).astype(F)
def squelch(l=.07): return fade(norm(bp(nz(l * SR), 700, 3200, 2)), .002, .01)
def comp(x, k=3.): e = np.sqrt(lp(x * x, 12, 1).clip(1e-6)); return norm(x / (e + .06) * np.minimum(1, e * 14))
for i, (s, u, who, pace, text, how) in enumerate(V.LINES):
    x = vload(i); t0 = at(s, u); shout = how == 'shout'
    if how in ('radio', 'shout'):
        y = np.tanh(comp(bp(x, 380, 3300, 4)) * (2.6 if shout else 1.7)); y = bp(y, 330, 3600, 3); y = shape(y, lambda f: 1 + .9 / (1 + ((f - 2300) / 700) ** 2)); y = norm(y) + .02 * bp(nz(len(y)), 500, 3000); g = .50 if shout else .40
        DRYV.add(squelch(), t0 - .09, .10); DRYV.add(fade(y.astype(F), .01, .02), t0, g); DRYV.add(squelch(.1), t0 + len(y) / SR + .02, .09)
        if shout: (YARD if s != '13' else HOLD).add(hp(x, 250), t0, .16, .1)
    else:
        y = comp(hp(x, 90)); y = shape(y, lambda f: 1 + .8 / (1 + (f / 190) ** 2)) if 'old' in how else y; y = norm(y); g = .44
        DRYV.add(fade(y, .01, .03), t0, g, .12 if 'old' in how else -.08)
        if how in ('room', 'old'): CORR.add(y, t0, .10)
    j = int(t0 * SR); VO[j:j + len(x)] = np.maximum(VO[j:j + len(x)], 1)[:N - j]
lap('voices')
# ---------- score. D minor; the ostinato is the ship's name in Morse, the theme is four notes that never resolve until dawn
from functools import lru_cache
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def saw(f, n, det=0., vib=0., seed=0):
    r = np.random.default_rng(seed); t = np.arange(n) / SR; fr = f * 2 ** (det / 1200) * (1 + vib * .0045 * np.sin(2 * np.pi * r.uniform(4.6, 5.6) * t + r.uniform(0, 6)) * np.minimum(1, t / .6)); p = (np.cumsum(fr) / SR + r.random()) % 1; d = fr / SR; y = 2 * p - 1
    a = p < d; y[a] -= (2 * (p / d) - (p / d) ** 2 - 1)[a]; b = p > 1 - d; q = (p - 1) / d; y[b] -= (q * q + 2 * q + 1)[b]; return y.astype(F)
@lru_cache(8)
def strings(m, d, a=.5, r=.9, cut=1500, v=5, swell=0):
    n = int((d + r) * SR); f = hz(m); o = np.zeros((2, n), F)
    for i in range(v): y = saw(f, n, (i - v / 2) * 5.5, 1, m * 7 + i); o[i % 2] += y; o[(i + 1) % 2] += y * .45
    t = np.arange(n) / SR; e = np.minimum(1, t / a) ** 1.4 * np.clip((d + r - t) / r, 0, 1) ** 1.5 * (1 if not swell else (.35 + .65 * np.clip(t / d, 0, 1) ** 1.6))
    fn = lambda q: (1 + .7 * np.exp(-((q - 480) / 260) ** 2) + .4 * np.exp(-((q - 1150) / 350) ** 2)) / np.sqrt(1 + (q / cut) ** 4) / np.sqrt(1 + (f * .6 / q) ** 6); return [shape(o[c], fn) * e.astype(F) / v * 1.3 for c in (0, 1)]
def play(st, t, g): 
    i = int(t * SR)
    for c in (0, 1): n = min(len(st[c]), MUS.b.shape[1] - i); MUS.b[c, i:i + n] += st[c][:n] * g
def chord(ms, t, d, g=.1, **k): [play(strings(m, d, **k), t, g) for m in ms]
def felt(m, t, g=.2, d=4.5, pan=0): x = tt(d); f = hz(m); y = sum(np.sin(2 * np.pi * f * h * np.sqrt(1 + .0004 * h * h) * x) * np.exp(-x * (.7 + .55 * h) * (f / 220) ** .35) * a for h, a in [(1, 1), (2, .42), (3, .16), (4, .09), (5, .04)]); y = y + .06 * lp(nz(len(x)), 700) * np.exp(-x * 40); MUS.add(fade(norm(y.astype(F)), .006, .5), t, g, pan)
@lru_cache(None)
def _brass(m, d, s):
    n = int((d + .5) * SR); x = np.arange(n) / SR; e = np.minimum(1, x / .045) * np.exp(-np.maximum(0, x - d) * 9) * (.6 + .4 * np.exp(-x * 2.5))
    y = sum(saw(hz(m), n, q * 6 - 6, .3, m + q + s) for q in range(3)) / 3; z = lp(y, 420, 2) * .8 + bp(y, 380, 2600, 2) * (np.exp(-x * 2.2) * 1.1).astype(F); return np.tanh(z * 1.6 * e).astype(F)
def brassy(ms, t, d, g=.3): [MUS.add(_brass(m, d, s), t, g / len(ms), c * .55) for m in ms for c, s in ((-1, 0), (1, 50))]
@lru_cache(None)
def _taiko(f, v): x = tt(1.4); y = np.sin(2 * np.pi * np.cumsum(f * (1 + 1.5 * np.exp(-x * 34))) / SR) * np.exp(-x * 5.2) + .5 * norm(bp(nz(len(x)), 120, 900, 2)) * np.exp(-x * 34); return fade(np.tanh(y * 1.7).astype(F), .001, .2)
def taiko(t, g=.5, f=52, pan=0): MUS.add(_taiko(f, int(rng.integers(4))), t, g, pan)
@lru_cache(None)
def _tick(v): return fade(norm(bp(nz(.09 * SR), 2600, 8000, 2) * np.exp(-tt(.09) * 60)), .0005, .01)
def tick(t, g=.1, pan=0): MUS.add(_tick(int(rng.integers(6))), t, g, pan)
PLATE = [hull(1.6, f, 200 + i) for i, f in enumerate((98, 132, 187, 260))]
@lru_cache(None)
def _bass(m, l): n = int((l + .1) * SR); x = np.arange(n) / SR; y = saw(hz(m), n, 0, 0, m) + saw(hz(m), n, 9, 0, m + 1); return fade(np.tanh(lp(y, 520, 2) * 1.4 * np.exp(-x * 7)).astype(F), .003, .08)
def bass(m, t, l=.16, g=.2): MUS.add(_bass(m, round(l, 3)), t, g)
def drone(t, d, m=26, g=.12): x = tt(d); y = sum(np.sin(2 * np.pi * hz(m) * k * x * (1 + .0007 * i)) * a for i, (k, a) in enumerate([(1, 1), (1.002, .8), (2, .35), (3.003, .12)])); MUS.add(fade(norm((y * (1 + .18 * np.sin(2 * np.pi * .13 * x))).astype(F)), min(3, d / 3), min(3, d / 3)), t, g)
OST = morse('ORSOLA', .107, 0); OLEN = OST[-1][0] + OST[-1][1] + .107 * 3
def ostinato(t0, t1, m, g, oct2=0):
    t = t0
    while t < t1:
        for i, (a, l) in enumerate(OST):
            if t + a >= t1: return
            bass(m + (12 if oct2 and i % 5 == 4 else 0), t + a, l, g * (1 if l > .2 else .75))
        t += OLEN
# opening
drone(.5, at('03', 0), 26, .16); chord([74, 81], 3.5, 8, .020, a=3, cut=2600); chord([50, 57], 6.5, 5.2, .08, a=2.5, swell=1); play(strings(38, 5.6, 2.5, .8, 900), at('02', -2), .16)
def hit(t, g=1., ms=(26, 38, 45)): brassy(ms, t, 1.6, .42 * g); taiko(t, .7 * g, 44); MUS.add(PLATE[0], t, .22 * g); MUS.add(boomx(4, 1.5), t, .22 * g)
hit(at('02', 3.75), .75); chord([50, 53, 57], at('02', 3.8), 3, .06, a=.4, r=1.5)
# walking in: pulse, then the title
ostinato(at('03', 0), at('04', .9), 26, .17); chord([62, 65], at('03', .5), 5, .035, a=2, swell=1)
hit(at('04', 1.2), 1.0, (26, 38, 41, 45)); chord([50, 57, 62, 65], at('04', 1.3), 2.4, .06, a=.3); chord([46, 53, 58, 62], at('04', 3.5), 2.8, .065, a=.5); taiko(at('04', 3.5), .4, 44); drone(at('04', 1), 20, 26, .10)
ostinato(at('05', 0), at('06', .4), 26, .10); chord([69, 70], at('05', .5), 5.5, .018, a=2.5, cut=2600, v=4)
chord([57, 58, 63], at('06', 1.6), 3.1, .055, a=2.4, r=.12, swell=1); [taiko(at('06', u), .25 + .03 * u, 40) for u in (.2, 1.2, 2.1, 2.9, 3.6, 4.15, 4.5)]
# the hold: the theme for the first time
def theme(t, step, g=.2, o=0, fn=felt): [fn(m + o, t + step * b, g * k) for b, m, k in [(0, 62, 1), (1, 65, .85), (2, 69, 1), (3, 67, .8), (4, 65, .75), (5.5, 64, .9)]]
drone(at('07', -.5), 9.5, 26, .16); chord([50, 57, 65], at('07', .3), 3.4, .075, a=1.2); chord([46, 58, 65], at('07', 3.9), 3.8, .08, a=1.0); chord([74, 77], at('07', 3.6), 4, .028, a=1.8, cut=2400); hit(at('07', .1), .4)
drone(at('08', 0), 14, 25, .11); chord([73, 74], at('08', 1), 6, .014, a=3, cut=3000, v=4)
theme(at('10', 1.2), 1.02, .15, 0); chord([50, 57], at('10', 1.0), 3.8, .045, a=1.6); chord([48, 55, 64], at('10', 5.0), 3.4, .05, a=1.4)
[felt(m, at('11', u), .15 * k) for u, m, k in [(.2, 57, 1), (1.4, 60, .9), (2.6, 64, .9), (3.8, 63, 1)]]; chord([45, 52, 60], at('11', .1), 3.6, .05, a=1.2); chord([44, 51, 60], at('11', 3.7), 2.6, .06, a=.8, r=.3, swell=1)
lap('score 1')
# alarm and fight: 140 to the minute
BT = 60 / 140
def drive(t0, t1, g=1., roots=(26, 26, 29, 24)):
    i = 0
    while t0 + i * BT / 4 < t1 - .02:
        t = t0 + i * BT / 4; bar = i // 16; m = roots[bar % len(roots)]; k = i % 16
        if k % 2 == 0 or k in (3, 11): bass(m + (12 if k in (6, 14) else 0), t, .10, .20 * g)
        if k in (0, 6, 10): taiko(t, .42 * g, 50)
        if k in (4, 12): taiko(t, .30 * g, 84, .3); MUS.add(PLATE[(bar + k) % 4], t, .13 * g, -.4)
        if k in (2, 7, 15) and bar % 2: MUS.add(PLATE[(k + 1) % 4], t, .06 * g, .5)
        tick(t, (.05 if k % 4 else .085) * g, .3 if k % 2 else -.3); i += 1
ALM = at('12', 0); brassy((38, 39, 45), ALM, 1.2, .40); drive(ALM + 4 * BT, at('16', .85), 1.0)
for i in range(6):
    t = ALM + (4 + 8 * i) * BT
    if t < EXPL - 1.4: brassy([(38, 45, 50), (38, 46, 53), (41, 48, 53), (36, 43, 51)][i % 4], t, .55, .30); brassy([(38, 45, 50), (38, 46, 53), (41, 48, 53), (36, 43, 51)][i % 4], t + 3 * BT, .3, .22)
chord([62, 63], ALM, 4.4, .04, a=3, r=.2, swell=1); chord([74, 77], at('14', 0), 7, .03, a=2, cut=2800, swell=1, r=.2)
chord([50, 56], EXPL + .5, 3.2, .05, a=2.4, swell=1, r=.3)     # slow motion: only a held tritone and the ringing
RUN = at('17', 0); hit(RUN + .02, .8, (26, 38, 44)); drive(RUN + 1.2, at('20', 2.55), 1.05, (26, 26, 22, 24))
for i in range(12):
    t = RUN + 1.2 + 8 * i * BT
    if t < at('20', 2): brassy([(38, 45, 53), (38, 46, 53), (34, 46, 53), (36, 48, 52)][i % 4], t, .7, .30); chord([[62, 65, 69], [62, 65, 70], [58, 65, 70], [60, 64, 67]][i % 4], t, 7.4 * BT, .045, a=.25, r=.25, cut=2400)
hit(at('19', 0), .6); chord([45, 57, 61, 64], at('20', 2.6), 3.6, .075, a=1.8, r=.1, swell=1); [taiko(at('20', 2.6) + i * BT * (1 if i < 4 else .5) + (0 if i < 4 else (4 - i) * 0 + (4 - 4) * BT), .3 + .02 * i, 44) for i in range(4)]; [taiko(at('20', 2.6) + (4 + i / 2) * BT, .34 + .03 * i, 44) for i in range(6)]
# the snap and the fall: one breath of silence, then weight
chord([38, 45, 49], at('21', 1.35), 5.4, .085, a=3.2, r=.08, swell=1); chord([69, 70, 73], at('21', 1.6), 5.2, .035, a=3.4, r=.06, swell=1, cut=3000); hit(HIT, 1.1, (26, 33, 38))
drone(HIT + 1, 13, 26, .12); chord([50, 57], at('23', .8), 5.8, .05, a=3)
lap('score 2')
# dawn: the theme complete, resolving to F major, and the last name in Morse
D0 = at('24', .6); prog = [([41, 53, 60, 69], 0), ([38, 53, 57, 65], 4), ([46, 53, 58, 65], 8), ([43, 50, 58, 67], 12), ([41, 53, 60, 65], 16), ([46, 53, 62, 65], 20), ([48, 55, 60, 64], 24), ([41, 48, 57, 65], 28)]
for ms, u in prog: chord(ms, D0 + u, 4.0 if u < 28 else 6.5, .052 + (.020 if u >= 16 else 0), a=1.3, r=1.6 if u < 28 else 4.5, cut=1300 + u * 45)
[felt(m, D0 + u, .16 * k, 5.5) for u, m, k in [(.0, 62, 1), (1, 65, .9), (2, 69, 1), (3, 67, .8), (4, 65, .9), (5.4, 64, .8), (6.6, 62, .9)]]
[felt(m, D0 + u, .10 * k, 5) for u, m, k in [(8.3, 65, 1), (9.8, 70, .8), (12.2, 67, 1), (13.7, 62, .8)]]
[play(strings(m, l, .5, 1.1, 2300, 5), D0 + u, .075) for u, m, l in [(19, 74, 1.1), (20, 77, 1.1), (21, 81, 1.2), (22.2, 79, 1.5), (24, 77, 1.4), (25.6, 76, 2.1), (28, 77, 5)]]
[felt(m, D0 + u, .15 * k, 6) for u, m, k in [(20, 65, .8), (24, 64, .8), (28, 53, 1), (28.02, 65, .9), (30, 69, .7), (32, 72, .6)]]
hit(at('27', .4), .35, (29, 41, 48)); key(at('27', 3.9), DUR - .6, 'HOLT', .045, CORR, 0, 640)
lap('score 3')
# ---------- mix
yb = YARD.rev(space(3.2, 90, 5000, .03, [(.09, .5), (.17, .45), (.31, .35), (.52, .25)], seed=1), .24)[:, :N]; hb = HOLD.rev(space(4.6, 70, 4200, .02, [(.05, .6), (.11, .5), (.19, .4)], 2.0, 2), .24)[:, :N]; cb = CORR.rev(space(1.1, 140, 5500, .004, [(.012, .8), (.021, .6)], 1.6, 3), .5)[:, :N]; mb = MUS.rev(space(2.8, 110, 6500, .025, seed=4), .30)[:, :N]
lap('reverb')
np.save(os.path.join(WORK, 'stems.npy'), np.stack([*(yb + hb + cb + DRY.b[:, :N]), *mb, *DRYV.b[:, :N], VO, VO]).astype(np.float32)); lap('stems')
