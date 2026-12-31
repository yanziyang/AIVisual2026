"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/events.json (node src/render.mjs events WORKDIR), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   The radio calls are the one exception: Windows' own voices speak them (voices.ps1) and this script turns them into radio.
   The score runs at 120 beats a minute, the same grid the picture is cut to: one beat = 12 frames, one bar = 48.
   The instruments and noise makers come from the author's earlier F-22 film; the score, the engines and all the events are new.
"""
import sys, json, wave, os, subprocess
import numpy as np
work = sys.argv[1]; E = json.load(open(os.path.join(work, 'events.json'))); FS = 48000
S = {s['id']: s['start'] for s in E['shots']}; NF = sum(s['n'] for s in E['shots']); N = NF * FS // E['fps']; T = N / FS; t = np.arange(N) / FS; rng = np.random.default_rng(3)
EV = {s['id']: s['ev'] for s in E['shots']}; ev = lambda i, k: S[i] + EV[i][k]
B = 60 / 120; BAR = 4 * B; bar = lambda k: k * BAR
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
J = dict(a1=((0, .10, 130, 0, .16), (4, .17, 140, 0, .20)), a2=((0, .60, 210, .1, .8), (4, .75, 240, .15, .9)), a3=((0, .55, 150, .1, .55), (3, .62, 170, .1, .62)), a4=((0, .25, 200, .1, .5), (.8, .5, 240, .3, .6), (1.3, .9, 260, .6, .7), (2, .5, 200, .5, .5)),
    a5=((0, .55, 170, 0, .5), (.95, .60, 170, 0, .5), (1.05, 1.35, 330, 1, .7), (3, 1.25, 320, 1, .8)), a6=((0, 1.0, 320, .9, .9), (1.2, .9, 280, .9, 1.0), (3, .45, 170, .8, .8)), a7=((0, .5, 200, .4, 1.3), (1.5, .8, 260, .6, 2.0)),
    b1=((0, .5, 220, .6, 1.6), (.55, .6, 240, .7, 1.6), (.75, 1.2, 260, 1, .8), (2.4, .75, 180, 1, .5), (4.5, .28, 120, .9, .35), (8, .10, 90, .6, .25)), b2=((0, .42, 190, 0, .5), (5, .5, 210, 0, .55)), b3=((0, .22, 150, 0, .22), (1.4, .24, 160, 0, .25), (1.7, .55, 250, .5, .5), (3, .6, 260, .6, .5)),
    b4=((0, .8, 320, .8, .9), (4, .95, 320, .9, .9)), b5=((0, 1.05, 340, .9, 1.0), (5, 1.0, 330, .9, 1.0)), b6=((0, .85, 260, .7, 1.4), (3, .9, 270, .8, 1.6)), b7=((0, .55, 180, .3, .5), (4, .58, 180, .3, .5)), b8=((0, .6, 240, .5, .8), (.6, .35, 180, .3, .5), (2.5, .5, 220, .5, .7)),
    b9=((0, .10, 300, 0, 1.4), (3, .2, 300, .2, 1.8)), b10=((0, .1, 100, 0, .1), (4, .05, 100, 0, .3)), b11=((0, .05, 150, 0, .2), (.9, .2, 160, .3, .3), (2.2, .6, 220, .8, .5), (2.7, 1.1, 330, 1, .9), (4, .6, 230, 1, .6)),
    c1=((0, 1.0, 330, .9, 1.4), (3, 1.0, 340, .9, 2.0)), c2=((0, .25, 200, .4, .8), (1.3, .55, 260, .6, .7), (1.65, .22, 100, .2, .15), (2.35, .25, 100, .3, .2), (2.8, 1.1, 330, 1, .8), (4, .55, 230, .9, .6)), c3=((0, .7, 270, .7, 1.1), (3.5, .75, 280, .7, 1.2)), c4=((0, .08, 200, 0, .5), (3, .08, 200, 0, .5)),
    c5=((0, .05, 160, 0, .3), (.95, .15, 140, .2, .2), (2.2, .4, 200, .6, .4), (2.6, 1.1, 330, 1, .9), (3.5, .6, 240, 1, .6)), d1=((0, .13, 130, 0, .14), (4, .13, 130, 0, .14)), d2=((0, .38, 180, 0, .40), (2.9, .40, 180, 0, .4), (3.2, 1.0, 310, 1, .6), (4.8, .55, 200, 1, .4), (7, .18, 120, .7, .3), (9, .04, 90, .3, .2)))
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
# a1 the mask; rain on the glass
for w, s, o, g in ((.25, 1.0, 0, .42), (1.32, .30, 1, .15), (3.35, .6, 0, .30)): breath(S['a1'] + w, s, o, g)
for w, s, o, g in ((.15, .8, 0, .30), (1.1, 1.0, 1, .26), (2.3, .6, 0, .34)): breath(S['a3'] + w, s, o, g)
for a, b in (('a1', 'a2'), ('a3', 'a4')): n = int((S[b] - S[a]) * FS); put('cockpit', filt(np.where(rng.random(n) < 340 / FS, rng.standard_normal(n), 0.), lambda f: band(f, 2600, .9)) * 5, S[a], 0, .10)
# the storm sea, wherever it is near
for c in (0, 1): L.setdefault('sea', np.zeros((2, N), 'f4'))[c] = np.interp(t, [0, S['a2'], S['a2'] + .01, S['a3'], S['a3'] + .01, S['a4'], S['a4'] + .01, S['a6'], S['a7'], S['c2'], S['c2'] + 1.2, S['c3'] - .01, S['c3'], S['c4'] - .01, S['c4'], S['d1'] - .02, S['d1']], [.12, .12, 1, 1, .3, .3, 1.2, .8, 0, 0, .9, .9, .5, .5, 1.1, 1.1, 0]) * slow(.9, 60 + c, .7, 1.2) * shaped(62 + c, lambda f, k: band(f, 480, 1.2) + .3 * band(f, 2400, 1.)) * .20
# a2 spray thrown past, a4 two aircraft over the wave tops, a5 light the burners, a6 pull
put('pass', whoosh(2.6, 260, 700, 90, 1.2, .6), S['a2'] + .6, -.4, .8); P = ev('a4', 'pass'); flyby(P, 1.8, .13, 1, 210, .85); flyby(P + .22, 1.1, .16, 1, 214, .95)
w = ev('a5', 'burner'); put('pass', boom(58, 1.6, 2.6), w, 0, 1.3); put('pass', whoosh(1.2, 260, 1300, 203, 1.2, .2), w - .12, 0, 1.4); put('blast', boom(41, 1.8, 2.4), w + .02, 0, .7); n = int(.7 * FS); u = np.arange(n) / FS; put('guns', np.sin(2 * np.pi * np.cumsum(190 + 420 * u) / FS) * np.sin(np.pi * u / .7) * .3, S['a5'] + .15, 0, .35)
put('pass', whoosh(2.4, 1600, 420, 204, .9, .35), ev('a6', 'pull') - .1, .2, 1.1); put('pass', whoosh(1.55, 260, 1900, 205, 1.2, .93), S['a7'] - .05, 0, 1.6)
# b1 out of the cloud
w = ev('b1', 'burst'); put('blast', boom(40, 2.8, 2.6), w, 0, 1.2); put('pass', whoosh(1.7, 1700, 150, 206, 1.2, .25), w - .35, 0, 1.6); flyby(w + .15, 1.2, .30, -1, 218, .5); flyby(w + .95, .9, .34, 1, 222, .55)
# b3 the warning receiver, then the turn
w, gap = ev('b3', 'rwr'), .20
while w < S['b4'] - .08: beep(1180, .06, .26, w); beep(1420, .05, .22, w + .07); w += gap; gap = max(.14, gap * .95)
breath(S['b3'] + .1, .45, 0, .34); breath(ev('b3', 'g') - .12, .35, 0, .9); breath(ev('b3', 'g') + .4, .9, 1, .7); put('pass', whoosh(1.5, 1500, 600, 207, .8, .35), ev('b3', 'g'), .3, .9)
# b4 flares and a near miss
rocket(S['b4'] + .1, 1.75, 1.3, -.8, -.2, 1400, 800)
for i in range(12): w = ev('b4', 'flares') + i * .14; u = U(.35); put('guns', boom(130, .16, 2), w, .3 * (-1) ** i, .5); put('guns', filt(np.random.default_rng(400 + i).standard_normal(len(u)), high(2500)) * np.exp(-u / .09), w, .4 * (-1) ** i, .30)
explosion(ev('b4', 'boom'), .85, 2.4, 71); put('pass', whoosh(.9, 1200, 160, 208, 1.1, .2), ev('b4', 'boom') + .1, .5, .8)
for i, w in enumerate((.35, 1.35, 2.35, 3.4, 4.3)): put('pass', whoosh(1.0, 1500, 380, 230 + i, 1., .45), S['b5'] + w, .6 * (-1) ** i, .75)          # banks of cloud going by
put('pass', whoosh(2.4, 900, 1700, 240, .9, .5), S['b6'] + .1, 0, 1.0); breath(S['b6'] + .3, .3, 0, .7); breath(S['b6'] + 1.0, 1.0, 1, .5)
# b7 the seeker: a growl that becomes one steady tone; b8, b9 the missile
a, b, c = ev('b7', 'tone'), ev('b7', 'lock'), ev('b7', 'fox'); u = U(b - a); f = 420 + 160 * np.sin(2 * np.pi * 3.2 * u) * (1 - u / (b - a)) + 240 * u / (b - a); put('cockpit', np.tanh(2 * np.sin(2 * np.pi * np.cumsum(f) / FS)) * (.55 + .45 * np.sign(np.sin(2 * np.pi * 11 * u))) * sm(0, .1, u), a, 0, .11); u = U(c - b + .15); put('cockpit', np.tanh(1.6 * np.sin(2 * np.pi * 1046 * u)) * sm(0, .004, u) * (1 - sm(c - b + .1, c - b + .15, u)), b, 0, .15); [beep(2093, .05, .20, b + i * .09) for i in range(4)]
breath(S['b7'] + .1, .5, 1, .5); breath(S['b7'] + 1.0, .35, 0, .55); rocket(c, 1.0, 1.4, .1, .3, 1300, 700); w = ev('b8', 'ignite'); put('guns', boom(75, .4, 3), w - .06, -.3, 1.); put('guns', crackle(.25, 900, 51, 2100, .05), w - .06, -.3, .8); rocket(w, 1.9, 2.1, -.5, .6, 1300, 480); put('blast', boom(47, 1.2, 2.4), w, 0, .7); rocket(S['b9'], 3.1, 1.4, 0, 0, 760, 1300)
for i in range(9): put('pass', whoosh(.30, 2400, 500, 500 + i, .9, .45), S['b9'] + .2 + i * .29, (-1) ** i * .8, .75)      # decoys going by
# b10 the kill, b11 through the fire
X = ev('b10', 'boom'); explosion(X, 1.6, 4.4, 81); explosion(X + .45, .55, 2.4, 91); explosion(X + 1.0, .42, 2.2, 95); u = U(2.6); put('blast', np.sin(2 * np.pi * 3900 * u) * np.exp(-u / .8) * sm(0, .3, u), X + .1, 0, .035)
for i in range(9): put('pass', whoosh(.5, 1700, 300, 600 + i, .9, .4), X + .5 + i * .33, rng.uniform(-1, 1), .55)
F = ev('b11', 'burst'); put('blast', shaped(88, lambda f, k: band(f, 150, 1.3) + .5 * band(f, 900, 1.), int(3.8 * FS)) * (1 - sm(2.6, 3.8, U(3.8))) * .9, S['b11'], 0, .8); put('pass', whoosh(1.2, 140, 900, 209, 1.2, .85), F - 1.0, 0, 1.4); put('blast', boom(48, 2.2, 2.6), F, 0, 1.1); flyby(ev('b11', 'pass'), 1.8, .16, 1, 250, .85)
# c1 the dive, c2 the pull-out with the sound arriving after the picture
put('pass', whoosh(3.0, 420, 2100, 251, 1.0, .9), S['c1'], 0, 1.5); Q = ev('c2', 'pass'); put('pass', whoosh(1.1, 1500, 110, 252, 1.1, .3), S['c2'] + 1.35, 0, 1.4); M = ev('c2', 'mach'); flyby(Q + .75, 1.8, .12, -1, 254, .85)
for w, g in ((M, 1.), (M + .085, .8)): put('blast', boom(60, 1.3, 3.2), w, 0, .95 * g); put('blast', shaped(int(w * 99), lambda f, k: band(f, 900 * np.exp(-k / .08) + 120, 1.6), int(.8 * FS)) * np.exp(-U(.8) / .13), w, 0, 1.3 * g)
# c3 the gun
G0 = ev('c3', 'gun')
for i in range(66):
    w = G0 + i * .0287; u = U(.07); r = np.random.default_rng(i); put('guns', filt(r.standard_normal(len(u)), lambda f: band(f, 420, 1.5)) * np.exp(-u / .014) * 1.5 + np.sin(2 * np.pi * 95 * u) * np.exp(-u / .016), w, -.25, .9)
    if i % 3 == 0: put('guns', whoosh(.09, 5200, 1500, 300 + i, .7, .3), w + .10, rng.uniform(-.2, .8), .9)
u = U(.5); put('guns', filt(np.random.default_rng(67).standard_normal(len(u)), lambda f: band(f, 300, 1.2)) * np.exp(-u / .13), G0 + 66 * .0287, -.2, 1.0)
for i in range(9): put('blast', crackle(.3, 500, 700 + i, 2600, .06), ev('c3', 'hit') + i * .09, .5, .6)
explosion(ev('c3', 'boom'), .7, 2.0, 73)
# c4 falling, and the sea; c5 through the water
def water(w, g, sec=2.6, seed=98):
    n = int(sec * FS); u = U(sec); put('blast', boom(46, 1.8, 2.6), w, 0, 1.15 * g)
    for c in (-1, 1): put('blast', shaped(seed + c, lambda f, k: band(f, 2300 * np.exp(-k / .5) + 420, 1.5), n) * np.exp(-u / .55) * np.clip(u / .004, 0, 1) * 1.5, w, .8 * c, g); put('blast', shaped(seed + 10 + c, lambda f, k: band(f, 3600, 1.1), n) * sm(.35, 1.2, u) * np.exp(-u / .9), w, .8 * c, .55 * g)
Y = ev('c4', 'splash'); d = Y - S['c4']; u = U(d); put('pass', np.sin(2 * np.pi * np.cumsum(900 - 480 * u) / FS) * (u / d) ** 2 * .22 + shaped(89, lambda f, k: band(f, 700, 1.1), len(u)) * (u / d) ** 2, S['c4'], -.2, .9); water(Y, 1.1); H = ev('c5', 'burst'); water(H, .95, 2.6, 130); put('pass', whoosh(1.1, 140, 900, 260, 1.2, .85), H - .92, 0, 1.3); flyby(ev('c5', 'pass'), 1.7, .16, 1, 262, .85)
# d1, d2 home
for w, s, o, g in ((.1, .55, 0, .26), (2.75, 1.0, 1, .30)): breath(S['d1'] + w, s, o, g)
w = ev('d2', 'burner'); put('pass', boom(58, 1.4, 2.4), w, -.1, .9); put('pass', whoosh(1.0, 300, 1200, 263, 1.2, .25), w - .1, 0, 1.0); put('pass', boom(58, 1.4, 2.4), w + .5, .2, .6)

# ---- the radio ----
def radio(name, when, g=1., pan=0., pitch=1.):
    f = os.path.join(work, f'say-{name}.wav')
    if not os.path.exists(f): return
    w = wave.open(f); x = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768; k = np.where(np.abs(x) > .01)[0]; x = x[max(0, k[0] - 200):k[-1] + 1200]; x = np.interp(np.arange(0, len(x) - 1, pitch), np.arange(len(x)), x); r = np.random.default_rng(len(x)); pre, post = int(.05 * FS), int(.10 * FS); x = np.concatenate([np.zeros(pre), x, np.zeros(post)])
    y = np.tanh(5.5 * filt(x, lambda f: high(420, 3)(f) * low(2900, 4)(f)) / np.abs(x).max()); hiss = filt(r.standard_normal(len(x)), lambda f: band(f, 1700, .8)); y = filt(.8 * y * (1 + .10 * hiss) + .22 * hiss, lambda f: high(380, 3)(f) * low(3300, 4)(f)); e = sm(0, .008, np.arange(len(x)) / FS); e *= e[::-1]; click = np.zeros(len(x)); click[[60, len(x) - 900]] = 14
    put('radio', y * e + filt(click, lambda f: band(f, 1300, .9)), when, pan, g); print(f'radio {name:8} {when:6.2f} to {when + len(x) / FS:6.2f} s')
if os.name == 'nt' and not os.path.exists(os.path.join(work, 'say-home.wav')): subprocess.run(['powershell.exe', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voices.ps1'), os.path.abspath(work)], check=True)
radio('up', ev('a1', 'say'), 1.15); radio('nose', ev('b2', 'say'), 1.0, .1); radio('break', ev('b3', 'say') - .02, 1.3, -.1, 1.09); radio('fox', ev('b7', 'say'), 1.25); radio('one', ev('b11', 'say'), 1.75); radio('deck', ev('c1', 'say'), 1.75, -.1, 1.09); radio('two', ev('c5', 'say') + .05, 1.75); radio('home', ev('d1', 'say'), 1.1)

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

# ---- score ----   D minor below the cloud and in the fight, D major above it and at the end. (bass note, chord) as MIDI numbers; b(k) = the time of beat k
b = lambda k: k * B
Dm, Bb, Gm, Am, Fj, Cj, Dj, Gj, Aj = (26, (57, 62, 65)), (34, (58, 62, 65)), (31, (58, 62, 67)), (33, (57, 61, 64)), (29, (57, 60, 65)), (36, (55, 60, 64)), (26, (57, 62, 66)), (31, (59, 62, 67)), (33, (57, 61, 64))
beat = lambda k: int(round(S[k] / B))
def pad(ch, w, sec, g, oct=(0, 12), br=2600, atk=.3, rel=.5): [put('strings', saws(m + o, sec, br, atk=atk, rel=rel), w, 0, g * (1 if o < 12 else .7)) for m in ch[1] for o in oct]
def line(notes, w, g=.25, oct=0, br=1.1): [(put('brass', horn(m + oct, d * B * .94, br), w + a * B, -.15, g), put('brass', horn(m - 12 + oct, d * B * .94), w + a * B, .2, g * .6)) for a, m, d in notes]
def wall(ch, w, sec, g, top=None):
    sub(w, ch[0], sec, .45 * g); braam(w, ch[0], min(1.6, sec), .55 * g); put('guitar', chug(ch[0] + 12 * (ch[0] < 33), sec * .95, 0), w, 0, .42 * g); pad(ch, w, sec * .97, .10 * g, br=3400, atk=.05)
    for m in ch[1]: put('choir', choir(m + 12, sec * .95, .10, .8), w, 0, .20 * g)
    if top: put('brass', horn(top, sec * .95, 1.2), w, -.2, .30 * g); put('brass', horn(top - 12, sec * .95, 1.1), w, .25, .24 * g)
def roll(w1, beats, g=.2): [put('drums', SNARE, w1 - B * beats + i * B / 4, 0, g + g * .45 * i / beats) for i in range(int(beats * 4))]
# the call: up a fifth, and one step further every time
CALL = ((0, 62, 1), (1, 69, 2), (3, 67, 1)), ((0, 70, 1.5), (1.5, 69, .5), (2, 65, 2)), ((0, 67, 1.5), (1.5, 69, .5), (2, 70, 1), (3, 74, 1)), ((0, 73, 2), (2, 69, 2))
# 1 under the storm: a drone and one far horn, then a pulse
for m, a, e, g in ((26, .1, b(16), .24), (38, .4, b(16), .15), (57, 1.0, b(16), .045), (62, 2.0, b(16), .035)): put('strings', saws(m, e - a, 600 if m < 50 else 1700, atk=1.4, rel=.3), a, 0, g)
line(CALL[0], b(8), .17, -12, .5); line(CALL[1], b(12), .17, -12, .5); impact(b(8), .55)
for k in range(8, 38):
    w = b(k); ch = Dm if k < 24 else (Bb if k < 28 else (Dm, Fj, Gm, Am)[min(3, (k - 28) // 3)]); z = (k - 8) / 30; hot = k >= 28
    for i in range(4): x = w + i * B / 4; put('bass', saws(ch[0] + 12 * (i == 2 and k % 2), B / 4 * .75, 340 + 900 * z, rel=.03), x, 0, .20 + .14 * z); put('keys', pluck(ch[1][(0, 1, 2, 1)[i]] + 12, 1, .09, 1500 + 2400 * z), x, .5 * np.sin(k * 4 + i), .05 + .05 * z); k >= 16 and put('drums', HAT, x, .3 * (-1) ** i, .08 + .12 * z)
    if not hot: k % 4 == 0 and put('drums', LOWT, w, 0, .6); k % 4 == 3 and put('drums', TOM, w + B / 2, .3, .45); k % 2 == 0 and sub(w, ch[0], B * 1.9, .24)
    else:
        put('drums', KICK, w, 0, 1.0); k % 2 and put('drums', SNARE, w, .05, .65); put('drums', TOM, w + B * .75, .4 * (-1) ** k, .5); sub(w, ch[0], B * .95, .36); [put('guitar', chug(ch[0] + 12 * (ch[0] < 33), B * .2, 1), w + i * B / 4, 0, .36) for i in range(4)]
braam(b(16), 26, 1.4, .32); braam(b(22), 34, 1.2, .34); riser(b(24), b(28), .45); impact(b(28), 1.0); line(((0, 62, 1.5), (1.5, 69, 1.5), (3, 72, 3), (6, 70, 1.5), (7.5, 74, 1.5), (9, 73, 1)), b(28), .28, 0); pad(Dm, b(28), B * 6, .07); pad(Gm, b(34), B * 2, .07); pad(Am, b(36), B * 2, .08)
# 2 inside the cloud: everything stops but the air; then the sun
riser(b(38), ev('b1', 'burst') - .04, .75, 3.); W1 = ev('b1', 'burst'); e1 = b(57); impact(W1, 1.25)
for ch, w0, w1, top in ((Dj, W1, b(45), 74), (Gj, b(45), b(49), 71), (Bb, b(49), b(53), 74), (Dj, b(53), e1, 78)):
    sub(w0, ch[0], w1 - w0, .36); pad(ch, w0, (w1 - w0) * .97, .085, (0, 12, 24) if w0 > b(44) else (0, 12), 3400, .06 if w0 == W1 else .2, .7); [put('choir', choir(m + 12, (w1 - w0) * .95, .12, .9), w0, 0, .22) for m in ch[1]]
    [put('keys', pluck(ch[1][i % 3] + 12 * (1 + i // 3 % 3), 1, .35, 4200), w0 + i * B / 2, .6 * np.sin(i * 1.3), .11) for i in range(int((w1 - w0) / (B / 2)))]
line(((0, 62, 1), (1, 69, 2), (3, 71, 1), (4, 74, 3), (7, 73, 1), (8, 74, 1.5), (9.5, 77, .5), (10, 74, 2), (12, 78, 4)), b(41.25), .30); impact(b(48), .7)
# 3 level: a quiet engine room of strings; then the warning
for k in range(57, 73):
    w = b(k); ch = (Gj, Aj, Bb, Dm)[min(3, (k - 57) // 4)] if k < 67 else Dm; tense = k >= 67
    for i in range(4): x = w + i * B / 4; put('keys', pluck(ch[1][(0, 2, 1, 2)[i]] + 12, 1, .14, 2600), x, .6 * np.sin(k * 4 + i * 1.7), .085); put('bass', saws(ch[0], B / 4 * .75, 420 + (500 if tense else 0), rel=.03), x, 0, .22 + .08 * tense); put('drums', HAT, x, .3, .10 + .06 * tense)
    k % 2 or sub(w, ch[0], B * 1.9, .24); (k - 57) % 4 == 0 and put('drums', LOWT, w, 0, .6)
pad(Gj, b(57), B * 4, .05); pad(Aj, b(61), B * 4, .05); pad(Bb, b(65), B * 2, .05); put('strings', saws(74, B * 5.8, 2600, atk=.3, rel=.1), b(67), 0, .035); put('strings', saws(75, B * 4.8, 2600, atk=.5, rel=.1), b(68), 0, .032); w = ev('b3', 'g'); braam(w, 26, 1.0, .55); impact(w, .7); roll(b(73), 3)
# 4 the fight
HARM = (Dm, Bb, Gm, Am)
def fight(k0, k1, big, up=0, thin=()):         # beats k0..k1, driven by guitars and drums
    k, n = k0, 0
    while k < k1 - .01:
        w = b(k); ch = HARM[n % 4]; root = ch[0] + 12 * (ch[0] < 33) + up; nb = min(4, k1 - k); quiet = any(a <= k < c for a, c in thin); sub(w, ch[0] + up, b(nb) * .95, .40)
        for i in range(int(round(4 * nb))):
            x = w + i * B / 4; acc = (1, .55, .75, .6)[i % 4]; hold = i in (0, 3, 6, 10, 14); quiet = any(a <= k + i / 4 < c for a, c in thin)
            if not quiet: put('guitar', chug(root + (3 if i == 14 and n % 2 else 0), B * (.42 if hold else .2), 0 if hold else 1), x, 0, .48 if hold else .38)
            put('bass', saws(ch[0] + 12 + up, B / 4 * .8, 700 + 700 * acc, rel=.03), x, 0, .30 * acc); put('keys', pluck(ch[1][(0, 2, 1, 2)[i % 4]] + up + 12 + 12 * (i % 8 > 4), 1, .10, 3600), x, .6 * np.sin(i * 1.7), .10); put('drums', HAT, x, .35 * (-1) ** i, .22 * acc)
            if quiet:
                if i % 4 == 0: put('drums', KICK, x, 0, .8)
                continue
            if i in (0, 3, 6, 10) or (big and i in (8, 14)): put('drums', KICK, x, 0, 1.05)
            if i in (4, 12): put('drums', SNARE, x, .05, .80)
            if i in (13, 14, 15) and n % 2: put('drums', TOM, x, .4 * (-1) ** i, .65)
        if not any(a <= k < c for a, c in thin):
            pad((0, tuple(m + up for m in ch[1])), w, b(nb) * .95, .065 if big else .05, br=3000, atk=.05, rel=.15); braam(w, ch[0] + up, B * 1.4, .42 if n % 2 == 0 else .28)
            for a, m, d in CALL[n % 4]:
                if a >= nb: continue
                line(((a, m + up, min(d, nb - a)),), w, .27, 0 if big else -12 + 12 * (n % 2)); big and put('choir', choir(m + up, d * B * .9, .10, .4), w + a * B, 0, .13)
        k += 4; n += 1
fi = b(73); ig = ev('b8', 'ignite'); impact(fi, 1.1); fight(73, 81, False); impact(ev('b4', 'boom'), .5); impact(b(81), .9); fight(81, 97, True); fight(97, 116, True, 2, thin=((97.5, 106.2), (113.9, 116))); impact(ig, 1.0)
riser(ev('b7', 'lock') - .3, ev('b7', 'fox'), .5); riser(b(110), b(116), .75); roll(b(116), 2)
# 5 the kill: the chords climb B flat, C, D
X0 = X + .02; wall(Bb, X0, b(120) - X0, 1.05, 74); wall(Cj, b(120), b(4), .95, 76); wall(Aj, b(124), F - b(124), .7, 73); riser(F - .8, F, .55); impact(F, 1.2); wall(Dj, F, b(132) - F, 1.1, 78)
for w0, w1 in ((b(118), b(124)), (F, b(132))):
    for i, x in enumerate(np.arange(w0, w1, B / 2)): put('drums', (KICK, TOM, LOWT, TOM)[i % 4], x, .3 * (-1) ** i, .75); put('drums', SNARE, x, 0, .5 if i % 4 == 2 else 0)
# 6 down again: the drums fall with the aircraft, a breath at the bottom, then the gun
fight(132, 138, True); [put('drums', TOM if i % 3 else LOWT, b(134) + i * B / 4, .5 * np.sin(i), .55) for i in range(16)]; Z0, Z1 = S['c2'] + 1.4, S['c2'] + 2.6; riser(b(138), Z0, .5, 1.); sub(b(138), 34, Z0 - b(138), .3)
for m in Bb[1]: put('choir', choir(m + 12, Z1 - Z0 - .1, .12, .5), Z0, 0, .26); put('strings', saws(m + 12, Z1 - Z0, 2600, atk=.1, rel=.3), Z0, 0, .05)
impact(Z0, .7); impact(Z1, 1.1); roll(b(146), 2.5, .24); fight(146, 153, True, 0); braam(Z1, 33, 1.3, .5)
# 7 the splash: the band drops out and the sea has the bar; then through it
sub(Y, 34, b(159) - Y, .42); pad(Bb, Y, b(159) - Y - .1, .06, atk=.5); [put('choir', choir(m + 12, 1.9, .5, .6), Y + .3, 0, .13) for m in Bb[1]]; riser(H - 1.0, H, .6); impact(H, 1.25); wall(Dj, H, b(166) - H, 1.1, 78)
for i, x in enumerate(np.arange(H, b(165.8), B / 2)): put('drums', (KICK, TOM, LOWT, TOM)[i % 4], x, .3 * (-1) ** i, .7)
# 8 last light: the call on one horn, then everybody
E0 = b(166); [(sub(E0 + b(4 * i), ch[0], B * 3.9, .22), pad(ch, E0 + b(4 * i), B * 3.9, .06, atk=.6)) for i, ch in enumerate((Gj, Aj))]; line(((0, 62, 1), (1, 69, 2), (3, 71, 1), (4, 73, 3), (7, 69, 1)), E0, .15, -12 + 12, .5); [put('keys', pluck((Gj, Aj)[i // 8][1][i % 3] + 12, 1, .4, 3000), E0 + i * B / 2, .5 * np.sin(i), .09) for i in range(16)]; riser(b(171.5), b(174), .35, 1.)
TI = ev('d2', 'title'); W0 = b(174); impact(W0, 1.0); prog = ((Dj, 174, 4), (Bb, 178, 2), (Cj, 180, 4), (Dj, 184, 8)); tune2 = ((0, 62, 1), (1, 69, 2), (3, 71, 1), (4, 74, 1.5), (5.5, 77, .5), (6, 76, 2), (8, 79, 1.5), (9.5, 76, .5), (10, 78, 5))
for ch, k0, nb in prog:
    w = b(k0); d = b(nb); last = k0 == 184; sub(w, ch[0], d * (.97 if not last else .75), .42)
    if last: impact(w, 1.3); braam(w, 26, 2.6, .6)
    pad(ch, w, d * (.97 if not last else .72), .10, (0, 12, 24) if last else (0, 12), 3400, .05, .5 if not last else 1.6); [put('choir', choir(m + 12, d * (.95 if not last else .7), .12, .8 if not last else 1.6), w, 0, .17) for m in ch[1]]
    for i in range(int(nb * 4)):
        x = w + i * B / 4
        if not last or i < 24: put('keys', pluck(ch[1][(0, 1, 2, 1)[i % 4]] + 12 * (1 + i // 4 % 2), 1, .22, 4200), x, .7 * np.sin(i * 1.3 + k0), .10 * (1 - .035 * i * last))
        if not last:
            put('guitar', chug(ch[0] + 12 * (ch[0] < 33), B / 4 * .9, 1), x, 0, .28); i % 16 in (0, 3, 6, 10) and put('drums', KICK, x, 0, .95); i % 8 == 4 and put('drums', SNARE, x, 0, .65)
            if (k0 == 180 and i >= 8) or i % 16 in (14, 15): put('drums', TOM, x, .4 * (-1) ** i, .5)
line(tune2, W0, .30); [put('choir', choir(m, d * B * .9, .1, .6), W0 + a * B, 0, .13) for a, m, d in tune2]; u = U(3.2); put('blast', boom(36, 3.2, 1.8), b(184), 0, .8)

# ---- rooms and mix ----
def hall(x, sec, seed, dark=3600, pre=.025):
    n = int(sec * 1.3 * FS); r = np.random.default_rng(seed); u = np.arange(n) / FS; m = 1 << int(np.ceil(np.log2(N + n))); out = []
    for c in (0, 1): ir = filt(r.standard_normal(n), low(dark, 1)) * 10 ** (-3 * u / sec) * np.clip(u / .01, 0, 1); ir = np.concatenate([np.zeros(int(pre * FS)), ir / np.sqrt(np.sum(ir ** 2))]); out.append(np.fft.irfft(np.fft.rfft(x[c], m) * np.fft.rfft(ir, m), m)[:N])
    return np.array(out, 'f4')
G_ = dict(engine=1.7, wind=1.3, sea=3.0, cockpit=1.0, heart=1.0, guns=1.7, blast=1.05, radio=2.4, strings=2.0, keys=1.8, bass=.72, guitar=1.05, drums=.60, brass=.95, choir=2.0, rise=1.5); G_['pass'] = 1.25; G_.update(eval('dict(%s)' % os.environ.get('GAIN', '')))
for k in L: L[k] = (G_[k] * L[k]).astype('f4')
def follow(x, ms): e = np.convolve(np.abs(x).max(0)[::48], np.ones(ms) / ms, 'same'); return np.interp(np.arange(N), np.arange(len(e)) * 48, e)
MUSIC = ('bass', 'strings', 'choir', 'keys', 'guitar', 'brass', 'drums', 'rise'); duck = 1 - .40 * np.clip(follow(L['drums'], 20) * 1.4, 0, 1)      # bass and strings step back for a moment under every kick,
for k in ('bass', 'strings', 'choir', 'engine', 'wind'): L[k] *= duck.astype('f4')
big = 1 - .55 * np.clip(follow(L['blast'], 90) * 1.5, 0, 1); say = 1 - .60 * np.clip(follow(L['radio'], 160) * 1.5, 0, 1)                             # the music under an explosion, and everything under the radio
for k in L: L[k] *= ((big if k in MUSIC else 1) * (say if k != 'radio' else 1) * np.ones(1)).astype('f4')
thin = lambda x: np.array([filt(c, high(170, 1)) for c in x], 'f4')     # no bass into the echo, or it turns to mud
L['room'] = hall(L['strings'] + L['brass'] + 1.2 * L['choir'] + L['keys'], 2.6, 5) * .24 + hall(thin(L['drums'] + .4 * L['guitar']), 1.7, 6, 2600) * .16 + hall(thin(L['blast'] + .5 * L['pass'] + .4 * L['guns']), 3.0, 7, 1800, .05) * .17
mix = sum(x.astype('f8') for x in L.values()); mix = np.array([filt(c, lambda f: (f / 26) ** 4 / (1 + (f / 26) ** 4)) for c in mix]); mix *= sm(0, .4, t) * (1 - sm(T - 1.0, T - .03, t))
mix *= np.interp(t, [0, S['a3'], S['a5'], S['a7'], S['b1'], S['b2'] - .1, S['b2'], S['b4'], S['b10'] - .1, S['b10'], S['c1'], S['c3'], S['c5'], S['d1'], S['d2'], T], [.78, .78, .84, .84, 1.0, .95, .80, .82, .82, 1.06, .90, .86, 1.0, .85, .96, .96])      # the fight is held back a little, so that the kill and the endings have room above it
gain = .235 / np.sqrt(np.convolve((mix ** 2).mean(0)[::48], np.ones(3000) / 3000, 'valid').max()); mix *= gain; mix = np.tanh(mix * 1.05) / 1.05
pk = np.abs(mix).max(0); top = 10 ** (-1.6 / 20); W = 240; blk = np.pad(pk, (0, -N % W)).reshape(-1, W).max(1); need = np.minimum(1, top / np.maximum(blk, 1e-9)); need = np.min([np.roll(need, i) for i in range(-3, 4)], 0); g = need.copy()
for i in range(1, len(g)): g[i] = min(need[i], g[i - 1] + (1 - g[i - 1]) * .05)
g = np.convolve(np.pad(g, 2, mode='edge'), np.ones(5) / 5, 'valid'); mix *= np.interp(np.arange(N), np.arange(len(g)) * W + W / 2, g)
db = lambda x: 20 * np.log10(np.sqrt(np.mean(np.square(x, dtype='f8'))) + 1e-9); print(f'gain {gain:.2f}, limiter to {20 * np.log10(g.min()):.1f} dB, active {100 * np.mean(g < .98):.0f} %, peak {np.abs(mix).max():.3f}'); print('shot ' + ' '.join(f'{k:>7}' for k in L) + '     mix')
for s in E['shots']: a = int(s['start'] * FS); b = a + s['n'] * FS // E['fps']; print(f"{s['id']:>4} " + ' '.join(f'{max(-99, db(x[:, a:b] * gain)):7.1f}' for x in L.values()) + f'{db(mix[:, a:b]):8.1f}')
d = (np.clip(mix.T, -1, 1) * 8388607).astype('<i4').reshape(-1).view('u1').reshape(-1, 4)[:, :3].tobytes(); w = wave.open(os.path.join(work, 'sound.wav'), 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(FS); w.writeframes(d); w.close(); print('sound.wav', round(T, 2), 's')
# loudness of every part, twenty times a second, for the chart in "How it was made.html"
h = FS // 20; json.dump({'step': .05, 'parts': {k: [int(max(-60, db(x[:, i:i + h] * gain))) for i in range(0, N - h + 1, h)] for k, x in {**L, 'mix': mix / gain}.items()}}, open(os.path.join(work, 'levels.json'), 'w'))
