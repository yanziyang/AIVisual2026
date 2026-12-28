"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/events.json (node src/render.mjs events WORKDIR), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   The radio calls are the one exception: Windows' own voices speak them (voices.ps1) and this script turns them into radio.
   The score runs at 144 beats a minute, the same grid the picture is cut to: one beat = 10 frames, one bar = 40.
"""
import sys, json, wave, os, subprocess
import numpy as np
work = sys.argv[1]; E = json.load(open(os.path.join(work, 'events.json'))); FS = 48000
S = {s['id']: s['start'] for s in E['shots']}; NF = sum(s['n'] for s in E['shots']); N = NF * FS // E['fps']; T = N / FS; t = np.arange(N) / FS; rng = np.random.default_rng(3)
EV = {s['id']: s['ev'] for s in E['shots']}; ev = lambda i, k: S[i] + EV[i][k]
B = 60 / 144; BAR = 4 * B; bar = lambda k: k * BAR
sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1))
L = {}
def put(name, x, when, pan=0., g=1.):
    b = L.setdefault(name, np.zeros((2, N), 'f4')); i = int(round(when * FS)); x = np.atleast_2d(x); x = np.vstack([x, x]) if len(x) == 1 else x; j = max(0, -i); n = min(x.shape[1], N - i); a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    if n > j: b[0, i + j:i + n] += x[0, j:n] * (g * np.cos(a) * 1.414); b[1, i + j:i + n] += x[1, j:n] * (g * np.sin(a) * 1.414)
def slow(rate, seed, lo=0., hi=1.):
    r = np.random.default_rng(seed); k = r.random(int(T * rate) + 4); x = t * rate; i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f); return lo + (hi - lo) * (k[i] * (1 - f) + k[i + 1] * f)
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
hz = lambda m: 440 * 2 ** ((m - 69) / 12); U = lambda sec: np.arange(int(sec * FS + .01)) / FS

# ---- engines and air: what the camera would hear in every shot ----
# shot: (seconds into the shot, loudness, colour in Hz, crackle of the afterburner, wind)
J = dict(a1=((0, .02, 200, 0, .5), (1.0, .2, 260, .2, .5), (1.45, 1.0, 420, .7, .7), (2.6, .55, 260, .5, .5), (5, .35, 200, .3, .4)), a2=((0, .36, 150, 0, .25), (3.3, .36, 150, 0, .22)), a3=((0, .32, 140, 0, .2), (3.3, .42, 150, 0, .3)),
    a4=((0, .55, 260, .2, .4), (.7, .22, 110, 0, .1), (1.75, .22, 90, 0, .1), (2.1, .6, 280, .4, .5), (2.5, .7, 300, .5, .6)), b1=((0, .5, 260, .2, .7), (.4, .5, 260, .2, .7), (.5, 1.25, 330, 1, .8), (1.2, 1.1, 300, 1, 1.2), (3.3, .9, 280, .9, .8)),
    b2=((0, .95, 330, .8, .8), (3.3, .95, 330, .8, .9)), b3=((0, .8, 300, .8, .7), (2.0, .9, 300, .9, .8), (4.1, .4, 210, .7, .5)), c1=((0, .9, 330, .8, .8), (.75, 1.0, 330, 1, .9), (1.3, .30, 120, .5, .18), (3.5, .32, 120, .5, .18), (4.2, 1.1, 330, 1, .7), (5, 1.0, 330, 1, .9)),
    c2=((0, .95, 330, .8, 1.3), (2.5, 1.0, 380, .9, 1.6)), d1=((0, .10, 200, 0, .25), (4.1, .10, 200, .1, .25)), d2=((0, .9, 320, .9, 1.0), (3.3, .95, 320, 1, 1.2)), d3=((0, .46, 170, 0, .45), (3.3, .5, 180, 0, .5)),
    d4=((0, .75, 260, .6, 1.0), (1.0, .5, 200, .4, .6), (2.5, .5, 240, .4, .9)), d5=((0, .12, 300, 0, 1.3), (3.3, .3, 300, .4, 1.6)), e1=((0, .20, 90, 0, .07), (2.5, .16, 80, 0, .05)), e2=((0, .2, 100, 0, .1), (.1, .0, 100, 0, .1), (4.1, 0, 100, 0, .25)),
    e3=((0, .05, 160, 0, .2), (1.2, .2, 160, .2, .2), (2.6, .5, 200, .7, .4), (3.1, .9, 330, 1, .8), (4.1, .5, 220, .9, .5)), e4=((0, .08, 200, 0, .3), (3.3, .12, 200, .2, .3)), f1=((0, .2, 200, .3, .35), (2.2, .45, 260, .6, .4), (2.8, .9, 320, 1, .6), (4.4, .45, 180, .9, .4), (7, .16, 120, .6, .3), (9.1, .05, 90, .3, .2)))
K = []; ids = [s['id'] for s in E['shots']]
for i, k in enumerate(ids):
    end = S[ids[i + 1]] if i + 1 < len(ids) else T; pts = [(S[k] + a, *r) for a, *r in J[k] if S[k] + a < end - .03]; K += [(S[k] + .004, *pts[0][1:])] + pts[1:]; last = [np.interp(end - .03, [S[k] + a for a, *_ in J[k]], [q[c] for q in J[k]]) for c in range(1, 5)]; K.append((end - .02, *last))
K = np.array(K); eng, col, crk, air = (np.interp(t, K[:, 0], K[:, c]) for c in range(1, 5)); wob = slow(7, 5, .85, 1.15)
for c in (0, 1):
    L.setdefault('engine', np.zeros((2, N), 'f4'))[c] = eng * wob * shaped(10 + c, lambda f, k: band(f, at(col, k), 1.5) + .9 * band(f, 62, .8) + .22 * band(f, at(col, k) * 6, 1.2)) * 1.15
    r = np.random.default_rng(40 + c); p = np.where(r.random(N) < 190 / FS, r.random(N) ** 3, 0.); L['engine'][c] += eng * crk * filt(p, lambda f: band(f, 520, 1.6)) * 26 * wob   # torn air: sparse one-sided spikes
    L.setdefault('wind', np.zeros((2, N), 'f4'))[c] = air * slow(1.7, 20 + c, .8, 1.2) * shaped(30 + c, lambda f, k: band(f, 700 + 500 * at(air, k), 1.2) * .5 + band(f, 3200, 1.) * .14)

# ---- events in the picture ----
def whoosh(sec, c0, c1, seed, w=.9, peak=.45):
    n = int(sec * FS); u = np.arange(n) / n; e = np.where(u < peak, (u / peak) ** 2.6, ((1 - u) / (1 - peak)) ** 2.2); return e * shaped(seed, lambda f, k: band(f, c0 * (c1 / c0) ** np.clip(k * FS / n, 0, 1), w), n)
def boom(f0=52, sec=2.2, drive=1.5): u = U(sec); return np.tanh(drive * np.sin(2 * np.pi * (f0 * .55 * u + f0 * .07 * (1 - np.exp(-u / .06)) * 2)) * np.exp(-u / (sec / 4.2))) * np.clip(u / .002, 0, 1)
def flyby(when, g=1., tau=.10, side=1, seed=1, pitch=1.):   # an aircraft tearing past: whine and hiss drop in pitch, then the roar arrives behind it
    a, b = 1.3, 2.4; n = int((a + b) * FS); u = np.arange(n) / FS - a; x = u / tau; dop = lambda x: 1 / (1 + .48 * np.tanh(x * .8)); amp = (1 + x * x) ** -.55; tail = sm(-.05, .10 + tau * .4, u) * np.exp(-np.maximum(u, 0) / .62)
    y = amp * shaped(seed, lambda f, k: band(f, pitch * 1150 * dop((k - a) / tau), 1.3), n) + 1.2 * tail * shaped(seed + 1, lambda f, k: band(f, pitch * 260, 1.5) + .8 * band(f, 60, .8), n)
    ph = 2 * np.pi * np.cumsum(pitch * 1480 * dop(x)) / FS; y += amp ** 1.4 * .20 * (np.sin(ph) + .5 * np.sin(ph * 1.503))
    r = np.random.default_rng(seed + 2); y += tail * filt(np.where(r.random(n) < 260 / FS, r.random(n) ** 3, 0.), lambda f: band(f, 600, 1.6)) * 30
    y *= sm(-a, -a + .5, u) * (1 - sm(b - .8, b, u)); p = np.tanh(x * .5) * .8 * side; q = (p + 1) * np.pi / 4; put('pass', np.array([y * np.cos(q), y * np.sin(q)]) * 1.4, when - a, 0, g); put('pass', boom(62, .9, 1.6), when, 0, .75 * g)
def crackle(sec, rate, seed, c=1500, decay=1.): n = int(sec * FS); u = np.arange(n) / FS; r = np.random.default_rng(seed); return filt(np.where(r.random(n) < rate * np.exp(-u / decay) / FS, r.standard_normal(n), 0.), lambda f: band(f, c, 1.4)) * 9
def explosion(w, g=1., sec=4., seed=7):
    u = U(sec); put('blast', boom(44, sec, 3.0), w, 0, 1.15 * g); put('blast', boom(88, .5, 3.0), w, 0, .8 * g)
    for c in (-1, 1): put('blast', np.tanh(2.2 * shaped(seed + c, lambda f, k: band(f, 2600 * np.exp(-k / .22) + 170, 1.7) + .6 * band(f, 75, .9), len(u)) * (np.exp(-u / .16) * 1.5 + .62 * np.exp(-u / (sec * .26)))) * np.clip(u / .001, 0, 1), w, .8 * c, 1.05 * g); put('blast', crackle(sec, 90, seed + 5 + c, 1700, sec * .3), w + .12, .7 * c, .5 * g)
def beep(f, sec, g, w, layer='cockpit', pan=.1): u = U(sec); put(layer, (np.sin(2 * np.pi * f * u) + .3 * np.sin(6 * np.pi * f * u)) * sm(0, .004, u) * (1 - sm(sec - .006, sec, u)), w, pan, g)
def breath(when, sec, out, g): n = int(sec * FS); u = np.arange(n) / n; put('cockpit', np.sin(np.pi * u ** (.7 if out else 1.4)) ** 1.5 * shaped(int(when * 100) + out, lambda f, k: band(f, 620 if out else 1250, .55) + .6 * band(f, 2100 if out else 2900, .4), n), when, .05, g)
def heart(w, g): u = U(.4); d = lambda f: np.sin(2 * np.pi * (f * u + 1.2 * (1 - np.exp(-u / .02)))) * np.exp(-u / .06); put('heart', filt(d(52), low(170)), w, 0, g); put('heart', filt(d(44), low(150)), w + .17, 0, g * .7)
def rocket(w, sec, g, pan0=0., pan1=0., c0=900, c1=420): n = int(sec * FS); u = np.arange(n) / n; y = shaped(int(w * 313) % 9999, lambda f, k: band(f, c0 * (c1 / c0) ** np.clip(k * FS / n, 0, 1), 1.4) + .7 * band(f, 90, .8), n) * np.clip(u * n / FS / .01, 0, 1) * (1 - u) ** 1.2; p = (np.linspace(pan0, pan1, n) + 1) * np.pi / 4; put('pass', np.array([y * np.cos(p), y * np.sin(p)]) * 1.4, w, 0, g); put('pass', boom(90, .35, 2), w, pan0, .6 * g)
# a1 out of the cloud
put('pass', whoosh(1.5, 180, 900, 90, 1.2, .72), S['a1'] + .25, 0, 1.3); put('pass', boom(50, 1.6, 2), S['a1'] + 1.35, 0, .8)
# a2, a3 inside: breath in the mask, then the warning receiver wakes up and gets faster as he closes
for w, s, o, g in ((.05, .85, 0, .34), (1.35, .9, 1, .30), (2.45, .7, 0, .38)): breath(S['a2'] + w, s, o, g)
w, gap = ev('a3', 'rwr'), .34
while w < S['a4'] - .06: beep(1180, .06, .22, w); beep(1420, .05, .18, w + .07); w += gap; gap = max(.13, gap * .90)
for w, s, o, g in ((.2, .6, 1, .34), (1.1, .5, 0, .44), (1.9, .5, 1, .42), (2.6, .4, 0, .5)): breath(S['a3'] + w, s, o, g)
# a4 the merge: time slows, two aircraft go past each other
P = ev('a4', 'pass'); put('pass', whoosh(.8, 1600, 90, 201, 1.1, .3), S['a4'] + .40, 0, 1.2); flyby(P, 1.5, .30, -1, 210, .50); put('pass', boom(38, 2.2, 2.2), P, 0, .9); put('pass', whoosh(.8, 120, 1500, 202, 1., .85), S['b1'] - .75, 0, .9)
# b1 burner and nine g
put('pass', boom(58, 1.4, 2.4), ev('b1', 'burner'), 0, 1.1); put('pass', whoosh(1.0, 300, 1200, 203, 1.2, .25), ev('b1', 'burner') - .1, 0, 1.2); put('pass', whoosh(2.2, 1500, 600, 204, .8, .35), ev('b1', 'g'), .3, .9); breath(ev('b1', 'g') - .1, .35, 0, .9); breath(ev('b1', 'g') + .5, 1.2, 1, .7)
# b2 the gun: forty-odd rounds a second, tracers snapping past
G0 = ev('b2', 'gun')
for i in range(70):
    w = G0 + i * .030 + (.35 if i > 22 else 0) + (.3 if i > 46 else 0); u = U(.07); r = np.random.default_rng(i); put('guns', filt(r.standard_normal(len(u)), lambda f: band(f, 420, 1.5)) * np.exp(-u / .014) * 1.5 + np.sin(2 * np.pi * 95 * u) * np.exp(-u / .016), w, -.45, .8)
    if i % 3 == 0: put('guns', whoosh(.09, 5200, 1500, 300 + i, .7, .3), w + .10, rng.uniform(-.5, 1), 1.1)
# b3 missile, flares, near miss
rocket(ev('b3', 'launch'), 1.9, 1.3, -.8, -.1, 1400, 700)
for i in range(12): w = ev('b3', 'flares') + i * .16; u = U(.35); put('guns', boom(130, .16, 2), w, .3 * (-1) ** i, .5); put('guns', filt(np.random.default_rng(400 + i).standard_normal(len(u)), high(2500)) * np.exp(-u / .09), w, .4 * (-1) ** i, .30)
explosion(ev('b3', 'boom'), .72, 2.4, 71); put('pass', whoosh(.9, 1200, 160, 205, 1.1, .2), ev('b3', 'boom') + .1, .5, .8)
# c1 he stands on the tail, the bandit slides underneath
Q = ev('c1', 'stall'); put('pass', whoosh(1.5, 1800, 110, 206, 1.1, .3), Q - .2, 0, 1.5); put('pass', boom(42, 2.4, 2.0), Q + .45, 0, 1.0); flyby(ev('c1', 'pass'), 1.25, .42, 1, 220, .42); put('pass', whoosh(1.1, 130, 1700, 207, 1.1, .85), S['c1'] + 3.1, 0, 1.2); put('pass', boom(55, 1.2, 2.4), S['c1'] + 4.05, 0, .9)
put('pass', whoosh(2.4, 500, 1900, 208, 1.0, .8), S['c2'], 0, 1.2)
# d1 two passes over the water, d2 the sound barrier
for c in (0, 1): L.setdefault('sea', np.zeros((2, N), 'f4'))[c] = np.interp(t, [S['d1'], S['d1'] + .01, S['d2'] - .01, S['d2'], S['e4'] - .01, S['e4'], S['f1'] - .3, S['f1'] + .3], [0, 1, 1, 0, 0, 1, .9, 0]) * slow(.9, 60 + c, .7, 1.2) * shaped(62 + c, lambda f, k: band(f, 480, 1.2) + .3 * band(f, 2400, 1.)) * .22
flyby(ev('d1', 'pass'), 1.45, .11, 1, 230); flyby(ev('d1', 'pass2'), 1.75, .10, 1, 240, .92); M = ev('d2', 'mach')
for w, g in ((M, 1.), (M + .085, .8)): put('blast', boom(60, 1.3, 3.2), w, 0, .95 * g); put('blast', shaped(int(w * 99), lambda f, k: band(f, 900 * np.exp(-k / .08) + 120, 1.6), int(.8 * FS)) * np.exp(-U(.8) / .13), w, 0, 1.4 * g)
# d3 the seeker: a growl that becomes one steady tone
a, b, c = ev('d3', 'tone'), ev('d3', 'lock'), S['d4']; u = U(b - a); f = 420 + 160 * np.sin(2 * np.pi * 3.2 * u) * (1 - u / (b - a)) + 240 * u / (b - a); put('cockpit', np.tanh(2 * np.sin(2 * np.pi * np.cumsum(f) / FS)) * (.55 + .45 * np.sign(np.sin(2 * np.pi * 11 * u))) * sm(0, .1, u), a, 0, .10); u = U(c - b); put('cockpit', np.tanh(1.6 * np.sin(2 * np.pi * 1046 * u)) * sm(0, .004, u) * (1 - sm(c - b - .02, c - b, u)), b, 0, .17); [beep(2093, .05, .20, b + i * .09) for i in range(4)]
# d4 doors, ejector, ignition
u = U(.55); put('guns', filt(np.random.default_rng(55).standard_normal(len(u)), lambda f: band(f, 1300, .5)) * np.sin(np.pi * u / .55) + .25 * np.sin(2 * np.pi * np.cumsum(300 + 500 * u) / FS) * np.sin(np.pi * u / .55), ev('d4', 'doors'), .2, .5)
for w, g in ((ev('d4', 'doors') + .55, .8), (ev('d4', 'drop'), 1.2)): put('guns', boom(75, .5, 3), w, 0, g); put('guns', crackle(.25, 900, int(w * 10), 2100, .05), w, 0, .7 * g)
rocket(ev('d4', 'ignite'), 1.5, 1.9, -.3, .6, 1300, 500); rocket(S['d5'], 3.6, 1.35, 0, 0, 760, 1250)
for i in range(10): put('pass', whoosh(.30, 2400, 500, 500 + i, .9, .45), S['d5'] + .25 + i * .30, (-1) ** i * .8, .75)      # decoys going by
# e1 the hush
for i, w in enumerate(np.arange(S['e1'] + .10, S['e2'] - .25, B * 1.35)): heart(w, 1.15 + .08 * i)
put('pass', shaped(77, lambda f, k: band(f, 500 + 700 * k, .5), int(2.4 * FS)) * (U(2.4) / 2.4) ** 2.4, S['e1'] + .1, .6, .40)
# e2 to e4
X = ev('e2', 'boom'); explosion(X, 1.55, 4.6, 81); explosion(X + .42, .55, 2.4, 91); explosion(X + .95, .42, 2.2, 95); u = U(2.6); put('blast', np.sin(2 * np.pi * 3900 * u) * np.exp(-u / .8) * sm(0, .3, u), X + .1, 0, .035)
for i in range(9): put('pass', whoosh(.5, 1700, 300, 600 + i, .9, .4), X + .5 + i * .33, rng.uniform(-1, 1), .55)
F = ev('e3', 'burst'); put('blast', shaped(88, lambda f, k: band(f, 150, 1.3) + .5 * band(f, 900, 1.), int(4.2 * FS)) * (1 - sm(3.0, 4.2, U(4.2))) * .9, S['e3'], 0, .8); put('pass', whoosh(1.6, 140, 900, 209, 1.2, .85), F - 1.35, 0, 1.4); put('blast', boom(48, 2.2, 2.6), F, 0, 1.1); flyby(ev('e3', 'pass'), 1.8, .16, 1, 250, .85)
Y = ev('e4', 'splash'); u = U(.95); put('pass', np.sin(2 * np.pi * np.cumsum(900 - 480 * u) / FS) * (u / .95) ** 2 * .22 + shaped(89, lambda f, k: band(f, 700, 1.1), len(u)) * (u / .95) ** 2, S['e4'], -.2, .9); put('blast', boom(46, 1.8, 2.6), Y, 0, 1.15); n = int(2.6 * FS); u = U(2.6)
for c in (-1, 1): put('blast', shaped(98 + c, lambda f, k: band(f, 2300 * np.exp(-k / .5) + 420, 1.5), n) * np.exp(-u / .55) * np.clip(u / .004, 0, 1) * 1.5, Y, .8 * c, 1.0); put('blast', shaped(108 + c, lambda f, k: band(f, 3600, 1.1), n) * sm(.35, 1.2, u) * np.exp(-u / .9), Y, .8 * c, .55)
flyby(ev('f1', 'pass'), 1.7, .13, -1, 260)

# ---- the radio ----
def radio(name, when, g=1., pan=0.):
    f = os.path.join(work, f'say-{name}.wav')
    if not os.path.exists(f): return
    w = wave.open(f); x = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768; k = np.where(np.abs(x) > .01)[0]; x = x[max(0, k[0] - 200):k[-1] + 1200]; r = np.random.default_rng(len(x)); pre, post = int(.05 * FS), int(.10 * FS); x = np.concatenate([np.zeros(pre), x, np.zeros(post)])
    y = np.tanh(5.5 * filt(x, lambda f: high(420, 3)(f) * low(2900, 4)(f)) / np.abs(x).max()); hiss = filt(r.standard_normal(len(x)), lambda f: band(f, 1700, .8)); y = filt(.8 * y * (1 + .10 * hiss) + .22 * hiss, lambda f: high(380, 3)(f) * low(3300, 4)(f)); e = sm(0, .008, np.arange(len(x)) / FS); e *= e[::-1]; click = np.zeros(len(x)); click[[60, len(x) - 900]] = 14
    put('radio', y * e + filt(click, lambda f: band(f, 1300, .9)), when, pan, g); print(f'radio {name:8} {when:6.2f} to {when + len(x) / FS:6.2f} s')
if os.name == 'nt' and not os.path.exists(os.path.join(work, 'say-home.wav')): subprocess.run(['powershell.exe', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voices.ps1'), os.path.abspath(work)], check=True)
radio('nose', S['a1'] + 2.05, .9, .1); radio('contact', S['a2'] + .85, 1.); radio('six', S['b2'] + .02, 1.1); radio('fox', ev('d3', 'fox') - .12, 1.25); radio('splash', ev('e4', 'say') + .05, 1.25); radio('home', S['f1'] + .45, .95, .1)

# ---- instruments ----
memo = {}
def saws(m, sec, bright, det=(-.11, -.05, .04, .10), atk=.01, rel=.08):
    key = (m, round(sec, 4), bright, len(det), atk, rel)
    if key in memo: return memo[key]
    u = U(sec + rel); e = sm(0, atk, u) * (1 - sm(sec, sec + rel, u)); out = np.zeros((2, len(u))); r = np.random.default_rng(int(m * 10))
    for i, d in enumerate(det):
        f = hz(m + d); y = np.zeros(len(u)); p0 = r.random() * 6.28
        for k in range(1, 40):
            if k * f > min(14000, bright * 5): break
            y += np.sin(2 * np.pi * k * f * u + p0 * k) / k / np.sqrt(1 + (k * f / bright) ** 4)
        a = (i / (len(det) - 1) * 1.6 - .8 + 1) * np.pi / 4; out[0] += y * np.cos(a); out[1] += y * np.sin(a)
    memo[key] = (out * e / np.sqrt(len(det))).astype('f4'); return memo[key]
def chug(m, sec, mute):                        # a distorted power chord, choked by the hand when mute = 1
    key = ('g', m, round(sec, 4), mute)
    if key not in memo:
        u = U(sec + .05); out = []
        for c in (-1, 1):
            y = sum(sum(np.sin(2 * np.pi * k * hz(m + i + .05 * c) * u + k * c) / k * np.exp(-u * mute * (7 + 2.2 * k)) for k in range(1, 15)) * g for i, g in ((0, 1), (7, .8), (12, .5))); y = np.tanh(3.2 * y); out.append(filt(y, lambda f: high(85, 1)(f) * low(4200 if not mute else 2700, 2)(f) * (1 + .8 * band(f, 1700, .8))))
        memo[key] = (np.array(out) * np.clip(u / .003, 0, 1) * (1 - sm(sec, sec + .05, u))).astype('f4')
    return memo[key]
def pluck(m, g=1., dec=.16, bright=2600): u = U(dec * 4); f = hz(m); y = sum(np.sin(2 * np.pi * k * f * u) / k * np.exp(-u / dec * (.6 + .22 * k)) / (1 + (k * f / bright) ** 2) for k in range(1, 18) if k * f < 12000); return y * np.clip(u / .002, 0, 1) * g
def horn(m, sec, bright=1., vib=1.):
    u = U(sec + .45); e = sm(0, .07, u) * (1 - sm(sec, sec + .45, u)) * (.8 + .2 * np.sin(np.pi * np.clip(u / sec, 0, 1))); f = hz(m) * (1 + .004 * vib * np.sin(2 * np.pi * 5.2 * u) * sm(.25, .8, u)); ph = 2 * np.pi * np.cumsum(f) / FS
    return sum(np.sin(k * ph + k) * k ** -.75 * np.exp(-(k - 1) * (.72 - .42 * e * bright)) for k in range(1, 14) if k * hz(m) < 11000) * e
def choir(m, sec, atk=.35, rel=1.2):
    u = U(sec + rel); e = sm(0, atk, u) * (1 - sm(sec, sec + rel, u)); r = np.random.default_rng(int(m) + 500); out = np.zeros((2, len(u)))
    for i in range(6):
        f = hz(m + r.normal(0, .07)) * (1 + .005 * np.sin(2 * np.pi * r.uniform(4.6, 5.9) * u + r.random() * 6)); ph = 2 * np.pi * np.cumsum(f) / FS; y = np.zeros(len(u)); F0 = hz(m)
        for k in range(1, 24):
            if k * F0 > 5200: break
            y += np.sin(k * ph + r.random() * 6.28) * k ** -.6 * (np.exp(-((k * F0 - 780) / 260) ** 2) + .7 * np.exp(-((k * F0 - 1220) / 260) ** 2) + .28 * np.exp(-((k * F0 - 2900) / 500) ** 2) + .12)
        a = r.random() * np.pi / 2; out[0] += y * np.cos(a); out[1] += y * np.sin(a)
    return out * e / 3
def drum(f0, sec, noise, seed): u = U(sec); r = np.random.default_rng(seed); return np.tanh(1.8 * np.sin(2 * np.pi * (f0 * u + f0 * .05 * (1 - np.exp(-u / .03)) * 2.2)) * np.exp(-u / (sec * .22))) + noise * filt(r.standard_normal(len(u)), lambda f: band(f, 900, 1.3)) * np.exp(-u / .045)
KICK, TOM, LOWT = drum(47, .55, .22, 1), drum(82, .5, .5, 2), drum(60, .9, .5, 3)
u_ = U(.32); SNARE = (filt(np.random.default_rng(5).standard_normal(len(u_)), lambda f: band(f, 2300, 1.3)) * np.exp(-u_ / .075) * 1.6 + .6 * np.sin(2 * np.pi * 185 * u_) * np.exp(-u_ / .05)) * np.clip(u_ / .001, 0, 1)
u_ = U(.09); HAT = filt(np.random.default_rng(6).standard_normal(len(u_)), high(6500, 3)) * np.exp(-u_ / .018)
u_ = U(3.6); CRASH = np.array([filt(np.random.default_rng(70 + c).standard_normal(len(u_)), lambda f: high(2600, 2)(f) * (1 + .5 * np.sin(f / 190))) * (np.exp(-u_ / .85) * .8 + .5 * np.exp(-u_ / .1)) for c in (0, 1)])
def impact(w, g=1.): put('drums', boom(50, 2.6, 2.2), w, 0, .95 * g); put('drums', LOWT, w, 0, .8 * g); put('drums', CRASH, w, 0, .30 * g)
def braam(w, m, sec, g): x = sum(saws(m + d, sec, 900, atk=.03, rel=.5) for d in (0, 12, 19)); put('brass', np.tanh(1.7 * x) * (1 - .35 * sm(0, sec, np.arange(x.shape[1]) / FS)), w, 0, g * .5)
def riser(w0, w1, g, up=2.): n = int((w1 - w0) * FS); u = np.arange(n) / n; y = shaped(int(w0 * 77), lambda f, k: band(f, 300 * 24 ** np.clip(k * FS / n, 0, 1), .7), n) * u ** 2.4; ph = 2 * np.pi * np.cumsum(82.4 * 2 ** (u * up)) / FS; y = y * .9 + sum(np.sin(k * ph) / k for k in range(1, 9)) * u ** 3 * .16; put('rise', y * (1 - sm(.985, 1, u)), w0, 0, g)
def sub(w, m, sec, g): u = U(sec); put('bass', np.tanh(1.5 * np.sin(2 * np.pi * hz(m) * u)) * sm(0, .01, u) * (1 - sm(sec - .05, sec, u)), w, 0, g)

# ---- score ----   E minor for the fight, E major once he has won. (bass note, chord) as MIDI numbers
b0 = lambda i: S[i] / BAR
Em, Cj, Am, Bj, Gj, Dj = (28, (59, 64, 67)), (36, (60, 64, 67)), (33, (60, 64, 69)), (35, (59, 63, 66)), (31, (59, 62, 67)), (38, (57, 62, 66))
# 1 dawn: a drone, and the call that will come back at the end
for m, a, b, g in ((28, .2, 8.2, .24), (40, .5, 8.2, .16), (59, 1.2, 8.2, .05), (64, 2.0, 8.2, .035)): put('strings', saws(m, b - a, 600 if m < 50 else 1900, atk=1.4, rel=.3), a, 0, g)
for a, m, d in ((0, 64, 1.5), (1.5, 68 - 1, .5), (2, 71, 3), (5, 74, 1), (6, 71, 3)): put('brass', horn(m - 12, d * B * .95, .5), S['a1'] + 1.45 + a * B, .1, .20)
impact(S['a1'] + 1.4, .55)
# 2, 3 the pulse
for k in range(3, 7):
    w = bar(k); ch = (Em, Em, Cj, Bj)[k - 3]; sub(w, ch[0], BAR * .95, .26)
    for i in range(16):
        x = w + i * B / 4; put('bass', saws(ch[0] + 12 * (i % 4 == 2), B / 4 * .75, 380 + 170 * (k - 3) + 14 * i, rel=.03), x, 0, .26 + .05 * (k - 3)); put('keys', pluck(ch[1][(0, 1, 2, 1)[i % 4]] + 12, 1, .09, 1500 + 500 * (k - 3)), x, .5 * np.sin(i), .08 + .015 * (k - 3))
        if k > 3 and i % 2 == 0: put('drums', HAT, x, .3, .13)
    for i in ((0, 10) if k < 5 else (0, 6, 10, 14)): put('drums', LOWT if i == 0 else TOM, w + i * B / 4, .3 * (-1) ** i, .55)
    if k >= 5: braam(w, 28 if k == 5 else 23, 1.2, .30)
riser(bar(5.6), S['a4'] + .55, .5)
# 4 the merge: a held breath, then the drop
put('strings', saws(64, 2.1, 2600, atk=.3, rel=.1), S['a4'] + .3, 0, .05); put('strings', saws(65, 1.9, 2600, atk=.5, rel=.1), S['a4'] + .5, 0, .04); braam(P, 28, .9, .55); impact(P, .6)
# 5 to 7 and 9 to 14 the fight
tune = {0: ((0, 64, 1.5), (1.5, 67, .5), (2, 71, 2)), 1: ((0, 72, 1.5), (1.5, 71, .5), (2, 67, 2)), 2: ((0, 69, 1.5), (1.5, 71, .5), (2, 72, 1), (3, 76, 1)), 3: ((0, 75, 2), (2, 71, 2))}
def fight(k0, k1, big, up=0, thin=()):         # bars k0..k1 (may be halves), driven by guitars and drums
    k, n = k0, 0
    while k < k1 - .01:
        w = bar(k); ch = (Em, Cj, Am, Bj)[n % 4]; root = ch[0] + 12 * (ch[0] < 33) + up; ln = min(1, k1 - k); quiet = any(a <= w + .01 < b for a, b in thin); sub(w, ch[0] + up, BAR * ln * .95, .40)
        for i in range(int(round(16 * ln))):
            x = w + i * B / 4; acc = (1, .55, .75, .6)[i % 4]; hold = i in (0, 6, 12)
            if not quiet and (hold or i in (2, 3, 5, 8, 9, 11, 14, 15)): put('guitar', chug(root, B * (.42 if hold else .2), 0 if hold else 1), x, 0, .50 if hold else .42)
            put('bass', saws(ch[0] + 12 + up, B / 4 * .8, 700 + 700 * acc, rel=.03), x, 0, .30 * acc); put('keys', pluck(ch[1][(0, 2, 1, 2)[i % 4]] + up + 12 + 12 * (i % 8 > 4), 1, .10, 3600), x, .6 * np.sin(i * 1.7), .10); put('drums', HAT, x, .35 * (-1) ** i, .22 * acc)
            if quiet:
                if i % 4 == 0: put('drums', KICK, x, 0, .8)
                continue
            if i in (0, 3, 6, 8, 11) or (big and i == 14): put('drums', KICK, x, 0, 1.05)
            if i in (4, 12): put('drums', SNARE, x, .05, .75)
            if i in (13, 14, 15) and n % 2: put('drums', TOM, x, .4 * (-1) ** i, .60)
        if not quiet:
            for m in ch[1]: put('strings', saws(m + up, BAR * ln * .95, 2600, atk=.05, rel=.15), w, 0, .07); put('strings', saws(m + 12 + up, BAR * ln * .95, 3200, atk=.10, rel=.2), w, 0, .045 if big else .02)
            braam(w, ch[0] + up, B * 1.4, .42 if n % 2 == 0 else .28)
            for a, m, d in tune[n % 4]:
                if a >= 4 * ln: continue
                put('brass', horn(m + up - (0 if big else 12), d * B * .92, 1.1), w + a * B, -.15, .25); put('brass', horn(m + up - 12, d * B * .92), w + a * B, .2, .16 if big else .06)
                if big: put('choir', choir(m + up, d * B * .9, .10, .4), w + a * B, 0, .13)
        k += 1; n += 1
impact(S['b1'], 1.1); fight(b0('b1'), b0('c1'), False); impact(S['b2'], .6); [put('drums', SNARE, S['c1'] - B * 2 + i * B / 4, 0, .16 + .07 * i) for i in range(8)]
# 8 standing on the tail: voices only, weightless, then the drums crash back in
Z0, Z1 = Q + .45, S['c1'] + 4.05; impact(S['c1'], .9); fight(b0('c1'), b0('c1') + .5, False)
for i, (ch, w0, w1) in enumerate(((Cj, Z0, Z0 + 1.45), (Dj, Z0 + 1.45, Z1))):
    sub(w0, ch[0], w1 - w0, .36)
    for m in ch[1]: put('choir', choir(m + 12, w1 - w0 - .1, .2, .5), w0, 0, .20); put('strings', saws(m + 12, w1 - w0 - .05, 2600, atk=.3, rel=.3), w0, 0, .05)
for i in range(7): put('keys', pluck((76, 79, 84, 78, 81, 86, 90)[i], 1, .5, 4200), Z0 + .1 + i * B, .5 * (-1) ** i, .14)
riser(Z1 - 1.3, Z1, .55); impact(Z1, 1.1); [put('drums', TOM, Z1 + i * B / 4, .4 * (-1) ** i, .5 + .05 * i) for i in range(int(round((S['c2'] - Z1) / (B / 4))))]
D3, D4 = S['d3'], S['d4']; impact(S['c2'], 1.0); fight(b0('c2'), b0('e1') - .5, True, 2, thin=((D3, D4 + 2.4),)); impact(S['d1'], .5); impact(M, .5); impact(ev('d4', 'ignite'), .9)
riser(ev('d3', 'lock') - .4, ev('d4', 'ignite'), .55); riser(S['d5'] + 1.2, S['e1'] - .02, .75); [put('drums', SNARE, S['e1'] - B * 2 + i * B / 4, 0, .2 + .09 * i) for i in range(8)]
# 15 nothing but a heart and one high string
put('strings', saws(90, 2.35, 3000, atk=.5, rel=.05), S['e1'] + .05, 0, .030); put('strings', saws(91, 1.6, 3000, atk=.8, rel=.05), S['e1'] + .8, 0, .022); riser(S['e2'] - 1.15, X - .05, .42, 1.)
# 16, 17 the kill: the biggest chords in the piece, moving up by steps C, D, and E when the Raptor comes out of the fire
A_, Cm, Ej = (33, (61, 64, 69)), (37, (61, 64, 68)), (28, (59, 64, 68))
def wall(ch, w, sec, g, top=None):
    sub(w, ch[0], sec, .45 * g); braam(w, ch[0], min(1.6, sec), .55 * g); put('guitar', chug(ch[0] + 12 * (ch[0] < 33), sec * .95, 0), w, 0, .42 * g)
    for m in ch[1]:
        for o, q in ((0, .10), (12, .075)): put('strings', saws(m + o, sec * .97, 3400, atk=.05, rel=.5), w, 0, q * g)
        put('choir', choir(m + 12, sec * .95, .10, .8), w, 0, .20 * g)
    if top: put('brass', horn(top, sec * .95, 1.2), w, -.2, .30 * g); put('brass', horn(top - 12, sec * .95, 1.1), w, .25, .24 * g)
wall(Cj, X + .02, bar(1.25), 1.05, 72); wall(Dj, S['e2'] + bar(1.25), S['e3'] - S['e2'] - bar(1.25), .95, 74); w = S['e3']; wall((35, (59, 63, 66)), w, F - w, .75, 75); riser(F - 1.3, F, .6); impact(F, 1.2); wall(Ej, F, S['e4'] - F, 1.1, 76)
for w0, w1 in ((S['e2'] + bar(.5), S['e3'] + bar(.5)), (F, S['e4'] + bar(.5))):
    for i, x in enumerate(np.arange(w0, w1, B / 2)): put('drums', (KICK, TOM, LOWT, TOM)[i % 4], x, .3 * (-1) ** i, .7); put('drums', SNARE, x, 0, .5 if i % 4 == 2 else 0)
# 18 the splash: almost nothing under the radio
sub(Y, 33, 2.2, .4); [put('strings', saws(m, 2.3, 1800, atk=.5, rel=.4), S['e4'] + bar(.5), 0, .07) for m in (57, 61, 64, 69)]; riser(S['f1'] - 1.0, S['f1'], .35, 1.)
# 19 home: the call from the start, now in the major and with everybody
W0 = S['f1']; TI = ev('f1', 'title'); tune2 = [((0, 64, 1.5), (1.5, 68, .5), (2, 71, 2)), ((0, 73, 1.5), (1.5, 71, .5), (2, 69, 2)), ((0, 71, 1.5), (1.5, 73, .5), (2, 75, 1), (3, 78, 1)), ((0, 76, 4),), ((0, 76, 6),)]; impact(W0, 1.0)
for k, ch in enumerate((Ej, A_, Bj, Ej, Ej)):
    w = W0 + k * BAR; last = k >= 3; d = BAR * (1 if k < 4 else 1.2); sub(w, ch[0], d * .97, .42 if k < 4 else .25)
    if k == 3: impact(w, 1.25); braam(w, 28, 2.4, .6)
    for m in ch[1]:
        for o, g in ((0, .10), (12, .075), (24, .022)): put('strings', saws(m + o, d * .97, 3400, atk=.05 if k in (0, 3) else .18, rel=.5 if k < 4 else 1.2), w, 0, g * (1 if k < 4 else .6))
        put('choir', choir(m + 12, d * .95, .12, .8), w, 0, .16 * (1 if k < 4 else .6))
    for a, m, q in tune2[k]:
        if k == 4: continue
        x = w + a * B; put('brass', horn(m, q * B * (.94 if k < 3 else 1.4), 1.2), x, -.2, .30); put('brass', horn(m - 12, q * B * (.94 if k < 3 else 1.4)), x, .25, .24); put('choir', choir(m, q * B * .9, .1, .6), x, 0, .13)
    for i in range(16):
        x = w + i * B / 4
        if k < 4 or i < 12: put('keys', pluck(ch[1][(0, 1, 2, 1)[i % 4]] + 12 * (1 + i // 4 % 2), 1, .22, 4200), x, .7 * np.sin(i * 1.3 + k), .10 * (1 - .06 * i * (k == 4)))
        if k < 3:
            put('guitar', chug(ch[0] + 12 * (ch[0] < 33), B / 4 * .9, 1), x, 0, .28)
            if i in (0, 6, 8): put('drums', KICK, x, 0, .95)
            if i in (4, 12): put('drums', SNARE, x, 0, .65)
            if i in (11, 13, 14, 15): put('drums', TOM, x, .4 * (-1) ** i, .4 + .1 * (k == 2))
u = U(3.2); put('blast', boom(36, 3.2, 1.8), TI, 0, .8)

# ---- rooms and mix ----
def hall(x, sec, seed, dark=3600, pre=.025):
    n = int(sec * 1.3 * FS); r = np.random.default_rng(seed); u = np.arange(n) / FS; m = 1 << int(np.ceil(np.log2(N + n))); out = []
    for c in (0, 1): ir = filt(r.standard_normal(n), low(dark, 1)) * 10 ** (-3 * u / sec) * np.clip(u / .01, 0, 1); ir = np.concatenate([np.zeros(int(pre * FS)), ir / np.sqrt(np.sum(ir ** 2))]); out.append(np.fft.irfft(np.fft.rfft(x[c], m) * np.fft.rfft(ir, m), m)[:N])
    return np.array(out, 'f4')
G_ = dict(engine=2.0, wind=1.3, sea=3.0, cockpit=1.0, heart=1.0, guns=1.7, blast=1.05, radio=2.4, strings=2.0, keys=1.8, bass=.72, guitar=1.05, drums=.60, brass=.95, choir=2.0, rise=1.5); G_['pass'] = 1.25; G_.update(eval('dict(%s)' % os.environ.get('GAIN', '')))
for k in L: L[k] = (G_[k] * L[k]).astype('f4')
def follow(x, ms): e = np.convolve(np.abs(x).max(0)[::48], np.ones(ms) / ms, 'same'); return np.interp(np.arange(N), np.arange(len(e)) * 48, e)
MUSIC = ('bass', 'strings', 'choir', 'keys', 'guitar', 'brass', 'drums', 'rise'); duck = 1 - .40 * np.clip(follow(L['drums'], 20) * 1.4, 0, 1)      # bass and strings step back for a moment under every kick,
for k in ('bass', 'strings', 'choir', 'engine', 'wind'): L[k] *= duck.astype('f4')
big = 1 - .55 * np.clip(follow(L['blast'], 90) * 1.5, 0, 1); say = 1 - .45 * np.clip(follow(L['radio'], 160) * 1.5, 0, 1)                             # the music under an explosion, and everything under the radio
for k in L: L[k] *= ((big if k in MUSIC else 1) * (say if k != 'radio' else 1) * np.ones(1)).astype('f4')
thin = lambda x: np.array([filt(c, high(170, 1)) for c in x], 'f4')     # no bass into the echo, or it turns to mud
L['room'] = hall(L['strings'] + L['brass'] + 1.2 * L['choir'] + L['keys'], 2.6, 5) * .24 + hall(thin(L['drums'] + .4 * L['guitar']), 1.7, 6, 2600) * .16 + hall(thin(L['blast'] + .5 * L['pass'] + .4 * L['guns']), 3.0, 7, 1800, .05) * .17
mix = sum(x.astype('f8') for x in L.values()); mix = np.array([filt(c, lambda f: (f / 26) ** 4 / (1 + (f / 26) ** 4)) for c in mix]); mix *= sm(0, .4, t) * (1 - sm(T - 1.0, T - .03, t))
mix *= np.interp(t, [0, S['a3'], S['b1'] - .1, S['b1'], S['e1'], S['e2'] - .1, S['e2'], S['e4'], S['f1'], T], [.70, .72, .78, .80, .80, .80, 1.06, 1.0, .92, .92])      # the fight is held back a little, so that the kill has room above it
gain = .235 / np.sqrt(np.convolve((mix ** 2).mean(0)[::48], np.ones(3000) / 3000, 'valid').max()); mix *= gain; mix = np.tanh(mix * 1.05) / 1.05
pk = np.abs(mix).max(0); top = 10 ** (-1.6 / 20); W = 240; blk = np.pad(pk, (0, -N % W)).reshape(-1, W).max(1); need = np.minimum(1, top / np.maximum(blk, 1e-9)); need = np.min([np.roll(need, i) for i in range(-3, 4)], 0); g = need.copy()
for i in range(1, len(g)): g[i] = min(need[i], g[i - 1] + (1 - g[i - 1]) * .05)
g = np.convolve(np.pad(g, 2, mode='edge'), np.ones(5) / 5, 'valid'); mix *= np.interp(np.arange(N), np.arange(len(g)) * W + W / 2, g)
db = lambda x: 20 * np.log10(np.sqrt(np.mean(np.square(x, dtype='f8'))) + 1e-9); print(f'gain {gain:.2f}, limiter to {20 * np.log10(g.min()):.1f} dB, active {100 * np.mean(g < .98):.0f} %, peak {np.abs(mix).max():.3f}'); print('shot ' + ' '.join(f'{k:>7}' for k in L) + '     mix')
for s in E['shots']: a = int(s['start'] * FS); b = a + s['n'] * FS // E['fps']; print(f"{s['id']:>4} " + ' '.join(f'{max(-99, db(x[:, a:b] * gain)):7.1f}' for x in L.values()) + f'{db(mix[:, a:b]):8.1f}')
d = (np.clip(mix.T, -1, 1) * 8388607).astype('<i4').reshape(-1).view('u1').reshape(-1, 4)[:, :3].tobytes(); w = wave.open(os.path.join(work, 'sound.wav'), 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(FS); w.writeframes(d); w.close(); print('sound.wav', round(T, 2), 's')
# loudness of every part, twenty times a second, for the chart in "How it was made.html"
h = FS // 20; json.dump({'step': .05, 'parts': {k: [int(max(-60, db(x[:, i:i + h] * gain))) for i in range(0, N - h + 1, h)] for k, x in {**L, 'mix': mix / gain}.items()}}, open(os.path.join(work, 'levels.json'), 'w'))
