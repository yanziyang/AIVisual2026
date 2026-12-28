"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/events.json (node src/render.mjs events WORKDIR), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   The score runs at 144 beats a minute, the same grid the picture is cut to: one beat = 25 frames.
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; E = json.load(open(os.path.join(work, 'events.json'))); FS = 48000
S = {s['id']: s['start'] for s in E['shots']}; NF = len(E['v']); N = NF * FS // E['fps']; T = N / FS; t = np.arange(N) / FS; rng = np.random.default_rng(3)
B = 60 / 144; BAR = 4 * B; sig = lambda k: np.interp(t, np.arange(NF) / E['fps'], np.array(E[k], float))
sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1))
L = {}
def put(name, x, when, pan=0., g=1.):
    b = L.setdefault(name, np.zeros((2, N))); i = int(round(when * FS)); x = np.atleast_2d(x); x = np.vstack([x, x]) if len(x) == 1 else x; j = max(0, -i); n = min(x.shape[1], N - i); a = (pan + 1) * np.pi / 4
    if n > j: b[0, i + j:i + n] += x[0, j:n] * g * np.cos(a) * 1.414; b[1, i + j:i + n] += x[1, j:n] * g * np.sin(a) * 1.414
def slow(rate, seed, lo=0., hi=1.):
    r = np.random.default_rng(seed); k = r.random(int(T * rate) + 4); x = t * rate; i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f); return lo + (hi - lo) * (k[i] * (1 - f) + k[i + 1] * f)
def lag(x, sec):
    q = x[::800].copy(); a = np.exp(-1 / 60 / sec)
    for i in range(1, len(q)): q[i] = a * q[i - 1] + (1 - a) * q[i]
    return np.interp(t, np.arange(len(q)) / 60, q)
def shaped(seed, shape, n=N, size=2048):       # noise whose colour changes all the time
    hop = size // 4; w = np.hanning(size + 1)[:-1]; x = np.random.default_rng(seed).standard_normal(n + size * 2); out = np.zeros(n + size * 3); f = np.fft.rfftfreq(size, 1 / FS); m = (n + size) // hop
    for a in range(0, m, 512):
        k = np.arange(a, min(a + 512, m)); X = np.fft.rfft(x[(k[:, None] * hop + np.arange(size))] * w, axis=1) * shape(f[None], (k * hop / FS)[:, None]); Y = np.fft.irfft(X, size, axis=1) * w
        for j, q in enumerate(k): out[q * hop:q * hop + size] += Y[j]
    return out[size // 2:size // 2 + n] / 1.5
at = lambda c, k: np.interp(k, t[::200], c[::200]); band = lambda f, c, w: np.exp(-(np.log2(np.maximum(f, 1) / c) / w) ** 2)
def filt(x, g):
    n = 1 << int(np.ceil(np.log2(len(x) + 4096))); return np.fft.irfft(np.fft.rfft(x, n) * g(np.fft.rfftfreq(n, 1 / FS)), n)[:len(x)]
low = lambda c, p=2: (lambda f: 1 / (1 + (f / c) ** (2 * p))); high = lambda c, p=2: (lambda f: 1 - 1 / (1 + (f / c) ** (2 * p)))
hz = lambda m: 440 * 2 ** ((m - 69) / 12); U = lambda sec: np.arange(int(sec * FS)) / FS

# ---- the air ----
v = sig('v'); v = np.where(t < S['a2'], np.interp(t, [0, 4.3, 5], [30, 32, 36]), v); air = lag(v, .10); room = lag(np.minimum(sig('room'), 14), .06); close = np.clip((12 - room) / 10, 0, 1); fog = sm(S['d2'] - .25, S['d2'] + .2, t) * (1 - sm(S['e1'] + .42, S['e1'] + .62, t))
gust = slow(.6, 1, .75, 1.2) * slow(2.1, 2, .85, 1.12); wl = (.06 + .94 * (air / 60) ** 1.3) * gust * (1 + .7 * close) * (1 - .72 * fog); wc = (190 + 9 * air * gust) * (1 + .5 * close) * (1 - .62 * fog)
for c in (0, 1):
    L.setdefault('wind', np.zeros((2, N)))[c] = wl * slow(.8, 20 + c, .85, 1.15) * shaped(10 + c, lambda f, k: band(f, at(wc, k), 1.2) * .8 + band(f, at(wc, k) * 3.8, .9) * .34 * at(np.clip(air / 60, 0, 1), k) + band(f, 60, .8) * .8)
fl = np.clip((air - 14) / 40, 0, 1) * (.55 + .45 * slow(3, 31)) * (1 - .6 * fog); q = np.maximum(0, np.sin(2 * np.pi * np.cumsum(slow(1.4, 41, 19, 31)) / FS)) ** 1.5
L['cloth'] = np.array([fl * q * shaped(44 + c, lambda f, k: band(f, 420, .9) + .4 * band(f, 1500, .7)) for c in (0, 1)])

# ---- events in the picture ----
def whoosh(sec, c0, c1, seed, w=.9, peak=.45):
    n = int(sec * FS); u = np.arange(n) / n; e = np.where(u < peak, (u / peak) ** 2.6, ((1 - u) / (1 - peak)) ** 2.2); return e * shaped(seed, lambda f, k: band(f, c0 * (c1 / c0) ** np.clip(k * FS / n, 0, 1), w), n)
def boom(f0=52, sec=2.2, drive=1.5): u = U(sec); return np.tanh(drive * np.sin(2 * np.pi * (f0 * .55 * u + f0 * .07 * (1 - np.exp(-u / .06)) * 2)) * np.exp(-u / (sec / 4.2))) * np.clip(u / .002, 0, 1)
def passby(when, g=1., pan=0.): put('pass', whoosh(.62, 1500, 260, int(when * 991) % 9973, 1.0, .42), when - .26, pan, g); put('pass', boom(70, .5, 1), when - .02, -pan * .5, .30 * g)
Z = np.array(E['z']); shot_of = np.concatenate([[s['id']] * s['n'] for s in E['shots']])
def when_z(z, ids):                            # moments at which the pilot passes z in the given shots
    out = []
    for i in ids: k = np.where(shot_of == i)[0]; a = Z[k]; j = np.where((a[:-1] < z) & (a[1:] >= z))[0]; out += [(k[0] + q) / E['fps'] for q in j]
    return out
for z, g, p in ((640, 1.3, 0), (722, .9, .2), (806, .9, -.3), (846, .6, .2), (893, 1.1, 0), (930, .9, .4), (960, .7, -.5), (1012, .8, .2), (1085, 1.2, 0), (1400, 1.0, 0)):
    for w in when_z(z, ('b1', 'b2', 'b3', 'c2')): passby(w, g * .8, p)
for w in when_z(262, ('a3',)): passby(w, 2.0, .3); put('pass', whoosh(1.5, 700, 90, 77, 1., .3), w - .4, .3, 1.3)
for w in when_z(1112, ('c1',)): passby(w, 1.6, -.4)
rush = whoosh(1.1, 200, 2600, 81, 1.1, .8)
for w in np.arange(S['b1'] + .3, S['c1'] - .2, .137): put('pass', whoosh(.17, 900 + 900 * rng.random(), 500, int(w * 1000), .7), w, rng.uniform(-.9, .9), .20 * rng.random())   # walls flicking by
def breath(when, sec, out, g): n = int(sec * FS); u = np.arange(n) / n; put('breath', np.sin(np.pi * u ** (.7 if out else 1.4)) ** 1.5 * shaped(int(when * 100) + out, lambda f, k: band(f, 620 if out else 1250, .55) + .6 * band(f, 2100 if out else 2900, .4), n), when, .05, g)
for w, s, o, g in ((.25, 1.0, 0, .30), (1.35, .95, 1, .26), (2.45, .7, 0, .42), (3.2, .45, 1, .34)): breath(w, s, o, g)
for w, s, o, g in ((.15, .7, 0, .50), (.95, .75, 1, .46), (1.75, .62, 0, .60)): breath(S['d2'] + w, s, o, g)
def heart(w, g): u = U(.4); d = lambda f: np.sin(2 * np.pi * (f * u + 1.2 * (1 - np.exp(-u / .02)))) * np.exp(-u / .06); put('heart', filt(d(52), low(170)), w, 0, g); put('heart', filt(d(44), low(150)), w + .17, 0, g * .7)
for i, w in enumerate(np.arange(.4, 4.0, B * 2)): heart(w, .55 + .05 * i)
for w in np.arange(S['d2'] + .1, S['e1'] - .2, B * 1.5): heart(w, .9)
JUMP = S['a1'] + 4.17; put('pass', whoosh(1.4, 160, 1500, 90, 1.1, .85), JUMP - .2, 0, 1.0); snap = S['a2'] + .85
for i in range(7): put('pass', whoosh(.09, 700, 1500, 400 + i, 1.2, .2), snap + i * .035, (-1) ** i * .6, .9 * .8 ** i)
put('pass', boom(80, .5, 2), snap, 0, .6)

# ---- instruments ----
memo = {}
def saws(m, sec, bright, det=(-.11, -.05, .04, .10), atk=.01, rel=.08, seed=0):
    key = (m, round(sec, 4), bright, len(det), atk, rel)
    if key in memo: return memo[key]
    u = U(sec + rel); e = sm(0, atk, u) * (1 - sm(sec, sec + rel, u)); out = np.zeros((2, len(u))); r = np.random.default_rng(int(m * 10) + seed)
    for i, d in enumerate(det):
        f = hz(m + d); y = np.zeros(len(u)); p0 = r.random() * 6.28
        for k in range(1, 40):
            if k * f > min(14000, bright * 5): break
            y += np.sin(2 * np.pi * k * f * u + p0 * k) / k / np.sqrt(1 + (k * f / bright) ** 4)
        a = (i / (len(det) - 1) * 1.6 - .8 + 1) * np.pi / 4 if len(det) > 1 else np.pi / 4; out[0] += y * np.cos(a); out[1] += y * np.sin(a)
    memo[key] = out * e / np.sqrt(len(det)); return memo[key]
def pluck(m, g=1., dec=.16, bright=2600): u = U(dec * 4); f = hz(m); y = sum(np.sin(2 * np.pi * k * f * u) / k * np.exp(-u / dec * (.6 + .22 * k)) / (1 + (k * f / bright) ** 2) for k in range(1, 18) if k * f < 12000); return y * np.clip(u / .002, 0, 1) * g
def horn(m, sec, bright=1., vib=1.):
    u = U(sec + .45); e = sm(0, .09, u) * (1 - sm(sec, sec + .45, u)) * (.8 + .2 * np.sin(np.pi * np.clip(u / sec, 0, 1))); f = hz(m) * (1 + .004 * vib * np.sin(2 * np.pi * 5.2 * u) * sm(.25, .8, u)); ph = 2 * np.pi * np.cumsum(f) / FS
    return sum(np.sin(k * ph + k) * k ** -.75 * np.exp(-(k - 1) * (.72 - .42 * e * bright)) for k in range(1, 14) if k * hz(m) < 11000) * e
def choir(m, sec, atk=.35, rel=1.2, ah=1.):
    u = U(sec + rel); e = sm(0, atk, u) * (1 - sm(sec, sec + rel, u)); r = np.random.default_rng(int(m) + 500); out = np.zeros((2, len(u)))
    for i in range(6):
        f = hz(m + r.normal(0, .07)) * (1 + .005 * np.sin(2 * np.pi * r.uniform(4.6, 5.9) * u + r.random() * 6)); ph = 2 * np.pi * np.cumsum(f) / FS; y = np.zeros(len(u)); F = hz(m)
        for k in range(1, 24):
            if k * F > 5200: break
            y += np.sin(k * ph + r.random() * 6.28) * k ** -.6 * (np.exp(-((k * F - 780) / 260) ** 2) + .7 * np.exp(-((k * F - 1220) / 260) ** 2) + .28 * np.exp(-((k * F - 2900) / 500) ** 2) + .12)
        a = r.random() * np.pi / 2; out[0] += y * np.cos(a); out[1] += y * np.sin(a)
    return out * e / 3
def drum(f0, sec, noise, seed): u = U(sec); r = np.random.default_rng(seed); return np.tanh(1.8 * np.sin(2 * np.pi * (f0 * u + f0 * .05 * (1 - np.exp(-u / .03)) * 2.2)) * np.exp(-u / (sec * .22))) + noise * filt(r.standard_normal(len(u)), lambda f: band(f, 900, 1.3)) * np.exp(-u / .045)
KICK, TOM, LOWT = drum(47, .55, .22, 1), drum(82, .5, .5, 2), drum(60, .9, .5, 3)
u_ = U(.32); SNARE = (filt(np.random.default_rng(5).standard_normal(len(u_)), lambda f: band(f, 2300, 1.3)) * np.exp(-u_ / .075) * 1.6 + .6 * np.sin(2 * np.pi * 185 * u_) * np.exp(-u_ / .05)) * np.clip(u_ / .001, 0, 1)
u_ = U(.09); HAT = filt(np.random.default_rng(6).standard_normal(len(u_)), high(6500, 3)) * np.exp(-u_ / .018)
u_ = U(3.6); CRASH = np.array([filt(np.random.default_rng(70 + c).standard_normal(len(u_)), lambda f: high(2600, 2)(f) * (1 + .5 * np.sin(f / 190))) * (np.exp(-u_ / .85) * .8 + .5 * np.exp(-u_ / .1)) for c in (0, 1)])
def impact(w, g=1.): put('drums', boom(50, 2.6, 2.2), w, 0, .95 * g); put('drums', LOWT, w, 0, .8 * g); put('drums', CRASH, w, 0, .30 * g)
def braam(w, m, sec, g): x = sum(saws(m + d, sec, 900, atk=.03, rel=.5) for d in (0, 12, 19)); put('brass', np.tanh(1.7 * x) * (1 - .35 * sm(0, sec, U(sec + .5)[:x.shape[1]])), w, 0, g * .5)
def riser(w0, w1, g, up=2.): n = int((w1 - w0) * FS); u = np.arange(n) / n; y = shaped(int(w0 * 77), lambda f, k: band(f, 300 * 24 ** np.clip(k * FS / n, 0, 1), .7), n) * u ** 2.4; ph = 2 * np.pi * np.cumsum(110 * 2 ** (u * up)) / FS; y = y * .9 + sum(np.sin(k * ph) / k for k in range(1, 9)) * u ** 3 * .16; put('rise', y * (1 - sm(.985, 1, u)), w0, 0, g)
def sub(w, m, sec, g): u = U(sec); put('bass', np.tanh(1.5 * np.sin(2 * np.pi * hz(m) * u)) * sm(0, .01, u) * (1 - sm(sec - .05, sec, u)), w, 0, g)

# ---- score ----   D minor until the clouds, D major after them. Roots and chords as MIDI numbers, one per bar.
bar = lambda k: k * BAR; Dm, Bb, F, C, Gm, A = (38, (62, 65, 69)), (34, (62, 65, 70)), (41, (60, 65, 69)), (36, (60, 64, 67)), (43, (62, 67, 70)), (33, (61, 64, 69))
# 1 the edge: one held note, a second one a semitone from comfort
for m, a, b, g in ((38, .3, 4.9, .15), (45, 1.4, 4.9, .075), (62, 2.3, 4.6, .035), (63, 3.1, 4.4, .024)): put('strings', saws(m, b - a, 700 if m < 50 else 2200, atk=1.2, rel=.5), a, 0, g)
for i in range(6): put('keys', pluck((74, 77, 81, 76, 77, 86)[i], 1, .5, 3000), .85 + i * B * 1.5, (-1) ** i * .4, .10)
riser(3.2, JUMP + .02, .35, 1.); impact(JUMP, .75)
# 2, 3, 4 the drop and the run at the wall: a pulse that fills up
for k in range(3, 8):
    ch = (Dm, Dm, Bb, Gm, A)[k - 3]; w = bar(k); sub(w, ch[0], BAR * .96, .32)
    for i in range(16):
        if k == 7 and i >= 14: break
        put('bass', saws(ch[0] + (12 if i % 4 == 2 else 0), B / 4 * .8, 500 + 130 * (k - 3) * (1 + i / 32), rel=.03), w + i * B / 4, 0, .26 + .03 * (k - 3)); put('keys', pluck(ch[1][(0, 1, 2, 1)[i % 4]] + (12 if i % 8 > 3 else 0), 1, .10, 2400), w + i * B / 4, .5 * np.sin(i), .09 + .015 * (k - 3))
        if k > 3 and i % 2 == 0: put('drums', HAT, w + i * B / 4, .3, .12)
    for i in ((0, 6, 10) if k < 7 else (0, 4, 8, 10, 12, 13)): put('drums', TOM if i else LOWT, w + i * B / 4, (-1) ** i * .3, .55)
    for m in ch[1]: put('strings', saws(m, BAR * .95, 1500 + 350 * (k - 3), atk=.2, rel=.2), w, 0, .06 + .012 * (k - 3))
impact(bar(5), .7); braam(when_z(262, ('a3',))[0], 26, 1.3, .55); impact(when_z(262, ('a3',))[0], .5)
riser(bar(6), bar(8) - B / 2, .60); [put('drums', SNARE, bar(7) + i * B / 4, 0, .10 + .035 * i) for i in range(14)]
# 5 to 10 the drop: crack, spires, cloud tops
prog = [Dm, Bb, F, C, Dm, Bb, Gm] + [Dm, Bb, F, C, Bb, C]; tune = {0: ((0, 74, 1.5), (1.5, 72, .5), (2, 69, 2)), 1: ((0, 70, 1.5), (1.5, 69, .5), (2, 65, 2)), 2: ((0, 72, 1.5), (1.5, 74, .5), (2, 77, 2)), 3: ((0, 76, 2), (2, 72, 1), (3, 74, 1))}
slowmo = (S['c2'] + 1.95, S['c2'] + 3.62); hush = lambda w: slowmo[0] <= w < slowmo[1]
for k, ch in enumerate(prog):
    w = bar(8 + k); big = k >= 7; tight = k in (5, 6)
    if w >= S['d2'] - .01: break
    if not hush(w): sub(w, ch[0], BAR * .97, .42)
    for i in range(16):
        x = w + i * B / 4; acc = (1, .5, .7, .5)[i % 4]
        if hush(x):
            if i % 4 == 0: put('keys', pluck(ch[1][i // 4 % 3] + 24, 1, .5, 4000), x, .4 * (-1) ** (i // 4), .10)
            continue
        put('bass', saws(ch[0] + (0, 0, 12, 0, 0, 12, 0, 7)[i % 8], B / 4 * .85, (900 if not tight else 420 + 90 * i) + 500 * acc, rel=.03), x, 0, .42 * acc + .10); put('keys', pluck(ch[1][(0, 2, 1, 2)[i % 4]] + 12 + 12 * (i % 8 > 4), 1, .11, 3600), x, .6 * np.sin(i * 1.7), .11)
        put('drums', HAT, x, .35 * (-1) ** i, .20 * acc)
        if i in (0, 3, 6, 10) or (tight and i % 2 == 0): put('drums', KICK, x, 0, 1.05)
        if i in (4, 12): put('drums', SNARE, x, .05, .62)
        if i in (7, 14, 15): put('drums', TOM, x, .4 * (-1) ** i, .42)
    if not hush(w + .1):
        for m in ch[1]: put('strings', saws(m, BAR * .95, 2600, atk=.05, rel=.15), w, 0, .085); put('strings', saws(m + 12, BAR * .95, 3200, atk=.12, rel=.2), w, 0, .045 if big else .02)
        braam(w, ch[0] - 0, B * 1.4, .42 if k % 2 == 0 else .26)
    for a, m, d in tune[k % 4]:
        if not hush(w + a * B) and not tight: put('brass', horn(m - (0 if big else 12), d * B * .92), w + a * B, -.15, .23 if big else .20); put('brass', horn(m - 12, d * B * .92), w + a * B, .2, .16 if big else .05)
        if big: put('choir', choir(m, d * B * .9, .12, .5), w + a * B, 0, .12)
for k in (8, 15): impact(bar(k), 1.)
put('drums', CRASH, bar(12), 0, .2); riser(bar(13) - .4, S['c1'] - .02, .42, 1.); impact(slowmo[1], 1.0); riser(slowmo[1] - .9, slowmo[1], .5, 1.)
put('drums', boom(46, 2.4, 1.6), slowmo[0], 0, .8); [put('choir', choir(m, slowmo[1] - slowmo[0] - .1, .25, .5), slowmo[0], 0, .22) for m in (62, 69, 74, 81)]
# 11 white: everything stops
put('pass', whoosh(1.4, 900, 70, 91, 1.1, .12), S['d2'] - .08, 0, 1.3)
for m, g in ((86, .030), (93, .018), (50, .05)): put('strings', saws(m, 1.9, 2500, atk=.6, rel=.5), S['d2'] + .15, 0, g)
OUT = when_z(1948, ('e1',))[0]; riser(OUT - 1.25, OUT - .03, .75)
# 12, 13 out: D major, the same tune, the last note at last the bright third
print('clouds open at', round(OUT, 3), 's'); impact(OUT, 1.35); braam(OUT, 26, 1.6, .5)
G, D, Aj, Bm = (43, (62, 67, 71)), (38, (62, 66, 69)), (45, (64, 69, 73)), (47, (62, 66, 71)); w0 = bar(22.5); chords = [D, Aj, Bm, G, D, G, D]
tune2 = [((0, 74, 2), (2, 78, 1), (3, 76, 1)), ((0, 76, 2), (2, 73, 1), (3, 69, 1)), ((0, 74, 1.5), (1.5, 76, .5), (2, 78, 2)), ((0, 79, 2), (2, 78, 1), (3, 76, 1)), ((0, 78, 4),), ((0, 79, 2), (2, 76, 2)), ((0, 78, 4),)]
for k, ch in enumerate(chords):
    w = w0 + k * BAR; last = k == 6; start = max(w, OUT) if k == 0 else w; d = w + BAR - start
    sub(start, ch[0] - (12 if ch[0] > 42 else 0), d * (.97 if not last else .8), .42)
    for m in ch[1]:
        for o, g in ((0, .10), (12, .075), (24, .022)): put('strings', saws(m + o, d * .97, 3400, atk=.05 if k == 0 else .18, rel=.5 if not last else 1.0), start, 0, g)
        put('choir', choir(m + 12, d * .95, .2, .8), start, 0, .15)
    for a, m, q in tune2[k]:
        x = w + a * B
        if x + q * B * .5 < OUT: continue
        x = max(x, OUT); put('brass', horn(m, q * B * .94, 1.15), x, -.2, .27); put('brass', horn(m - 12, q * B * .94), x, .25, .22); put('choir', choir(m, q * B * .9, .1, .6), x, 0, .13)
    for i in range(16):
        x = w + i * B / 4
        if x < OUT or last: continue
        put('keys', pluck(ch[1][(0, 1, 2, 1)[i % 4]] + 12 * (1 + i // 4 % 2) + 12 * (k > 1), 1, .22, 4200), x, .7 * np.sin(i * 1.3 + k), .10)
        if k < 5:
            if i in (0, 6, 8): put('drums', KICK, x, 0, .95)
            if i == 8: put('drums', SNARE, x, 0, .6); put('drums', LOWT, x, 0, .6)
            if i in (3, 11, 13, 14, 15): put('drums', TOM, x, .4 * (-1) ** i, .34)
            put('bass', saws(ch[0] - (12 if ch[0] > 42 else 0) + 12 * (i % 4 == 2), B / 4 * .9, 900, rel=.03), x, 0, .22)
for k in (24.5, 26.5): put('drums', CRASH, bar(k), 0, .24)
impact(w0 + 6 * BAR, .6)

# ---- rooms and mix ----
def hall(x, sec, seed, dark=3600, pre=.025):
    n = int(sec * 1.3 * FS); r = np.random.default_rng(seed); u = np.arange(n) / FS; m = 1 << int(np.ceil(np.log2(N + n))); out = []
    for c in (0, 1): ir = filt(r.standard_normal(n), low(dark, 1)) * 10 ** (-3 * u / sec) * np.clip(u / .01, 0, 1); ir = np.concatenate([np.zeros(int(pre * FS)), ir / np.sqrt(np.sum(ir ** 2))]); out.append(np.fft.irfft(np.fft.rfft(x[c], m) * np.fft.rfft(ir, m), m)[:N])
    return np.array(out)
G_ = dict(wind=.56, cloth=1.0, **{'pass': 1.25}, breath=.80, heart=.80, strings=1.25, keys=1.20, bass=.62, drums=.40, brass=.86, choir=1.25, rise=.80); G_.update(eval('dict(%s)' % os.environ.get('GAIN', '')))
L = {k: G_[k] * x for k, x in L.items()}
# the bass and strings step back for a moment under every kick
env = np.convolve(np.abs(L['drums']).max(0)[::48], np.ones(20) / 20, 'same'); duck = 1 - .45 * np.clip(np.interp(np.arange(N), np.arange(len(env)) * 48, env) * 2.2, 0, 1)
for k in ('bass', 'strings', 'choir', 'wind'): L[k] = L[k] * duck
wet = hall(L['strings'] + L['brass'] + 1.3 * L['choir'] + L['keys'], 2.6, 5) * .34 + hall(L['drums'], 1.7, 6, 2600) * .16; rock = hall(L['pass'] + .5 * L['cloth'], .7, 7, 3000, .012) * (.25 + .5 * close); L['room'] = wet + rock
mix = sum(L.values()); mix = np.array([filt(c, lambda f: (f / 26) ** 4 / (1 + (f / 26) ** 4)) for c in mix]); mix *= sm(0, .5, t) * (1 - sm(T - 1.1, T - .03, t))
gain = .235 / np.sqrt(np.convolve((mix ** 2).mean(0)[::48], np.ones(3000) / 3000, 'valid').max()); mix *= gain; mix = np.tanh(mix * 1.05) / 1.05
pk = np.abs(mix).max(0); top = 10 ** (-1.6 / 20); W = 240; blk = np.pad(pk, (0, -N % W)).reshape(-1, W).max(1); need = np.minimum(1, top / np.maximum(blk, 1e-9)); need = np.min([np.roll(need, i) for i in range(-3, 4)], 0); g = need.copy()
for i in range(1, len(g)): g[i] = min(need[i], g[i - 1] + (1 - g[i - 1]) * .05)
g = np.convolve(np.pad(g, 2, mode='edge'), np.ones(5) / 5, 'valid'); mix *= np.interp(np.arange(N), np.arange(len(g)) * W + W / 2, g)
db = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9); print(f'gain {gain:.2f}, limiter to {20 * np.log10(g.min()):.1f} dB, active {100 * np.mean(g < .98):.0f} %, peak {np.abs(mix).max():.3f}'); print('shot ' + ' '.join(f'{k:>8}' for k in L) + '      mix')
for s in E['shots']: a = int(s['start'] * FS); b = a + s['n'] * FS // E['fps']; print(f"{s['id']:>4} " + ' '.join(f'{db(x[:, a:b] * gain):8.1f}' for x in L.values()) + f'{db(mix[:, a:b]):9.1f}')
d = (np.clip(mix.T, -1, 1) * 8388607).astype('<i4').reshape(-1).view('u1').reshape(-1, 4)[:, :3].tobytes(); w = wave.open(os.path.join(work, 'sound.wav'), 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(FS); w.writeframes(d); w.close(); print('sound.wav', round(T, 2), 's')
# loudness of every part, twenty times a second, for the chart in "How it was made.html"
h = FS // 20; json.dump({'step': .05, 'parts': {k: [int(max(-60, db(x[:, i:i + h] * gain))) for i in range(0, N - h + 1, h)] for k, x in {**L, 'mix': mix / gain}.items()}}, open(os.path.join(work, 'levels.json'), 'w'))
