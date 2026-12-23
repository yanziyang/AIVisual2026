# Makes the whole soundtrack from numbers: python src/sound.py WORKDIR  (needs numpy; reads WORKDIR/events.json, writes WORKDIR/sound.wav)
import sys, json, wave, numpy as np
W = sys.argv[1]; SR = 48000; R = np.random.default_rng(7); PI2 = 2 * np.pi
SC = {s['id']: s for s in json.load(open(W + '/events.json'))}; T0 = {}; t = 0.
for k in SC: T0[k] = t; t += SC[k]['dur']
DUR = t; N = int(round(DUR * SR)); bus = {b: np.zeros((N, 2)) for b in ('dry', 'room', 'hall')}
db = lambda x: 10 ** (x / 20)
def smooth(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def add(b, at, s, gain=1., pan=0.):  # pan -1..1, number or curve; mono or stereo
    i = int(round(at * SR)); j0 = max(0, -i); n = min(len(s) - j0, N - max(i, 0))
    if n <= 0: return
    s = s[j0:j0 + n]; i = max(i, 0)
    if s.ndim == 1: p = (np.asarray(pan)[j0:j0 + n] if np.ndim(pan) else pan); a = (np.clip(p, -1, 1) + 1) * np.pi / 4; s = np.stack([s * np.cos(a), s * np.sin(a)], 1)
    bus[b][i:i + n] += s * gain
def band(x, lo, hi, soft=.35):  # smooth band filter by FFT
    n = 1 << int(np.ceil(np.log2(len(x) + 1))); X = np.fft.rfft(x, n); f = np.fft.rfftfreq(n, 1 / SR) + 1e-6; g = 1 / (1 + (lo / f) ** (2 / soft)) / (1 + (f / hi) ** (2 / soft)); return np.fft.irfft(X * g, n)[:len(x)]
noise = lambda s: R.standard_normal(int(s * SR)); ts = lambda s: np.arange(int(s * SR)) / SR
def track(k, i, sm=.03):  # one column of a scene's data at audio rate
    a = np.array([f[i] for f in SC[k]['frames']], float); m = max(1, int(sm * 60)); a = np.convolve(np.pad(a, m, 'edge'), np.ones(2 * m + 1) / (2 * m + 1), 'valid'); n = int(SC[k]['dur'] * SR); return np.interp(np.arange(n) / SR * 60, np.arange(len(a)), a)
def pair(k, i):  # distance and side of another animal
    d = np.array([(f[i][0], f[i][1]) if f[i] else (9., 0.) for f in SC[k]['frames']]); n = int(SC[k]['dur'] * SR); x = np.arange(n) / SR * 60; return np.interp(x, np.arange(len(d)), d[:, 0]), np.interp(x, np.arange(len(d)), d[:, 1])

# ---- her own wings: the hum she can never leave behind. 50 beats a second; both halves of the beat push, so 100 Hz is strong
def hum(freq, amp, bright):
    ph = np.cumsum(freq) / SR; s = np.zeros(len(ph))
    for h, a in ((1, .55), (2, 1.), (3, .30), (4, .42), (5, .14), (6, .20), (8, .10), (10, .05)): s += a * np.sin(PI2 * h * ph + h * h * .7) * (1 if h < 4 else bright)
    air = band(R.standard_normal(len(ph)), 500, 3800) * (.45 + .55 * np.sin(PI2 * 2 * ph)) * .9; return (s * .30 + air * .16 * bright) * amp
for k in SC:
    v = track(k, 0, .06); n = len(v); x = np.arange(n) / SR; f = 50 + 2.2 * np.sqrt(v) + np.interp(x, np.arange(0, x[-1] + 1, .25), R.normal(0, .5, len(np.arange(0, x[-1] + 1, .25)))); a = np.full(n, .5) + .10 * np.sqrt(v)
    if k == '1': a = a * smooth(12.1, 12.8, x)
    if k == '2': a *= 1 - .35 * (smooth(5.2, 5.6, x) * (1 - smooth(7.5, 7.9, x)) + smooth(10.8, 11.1, x) * (1 - smooth(12.7, 13.0, x)))
    if k == '5': continue
    if k == '7': a *= (1 - smooth(11.4, 12.8, x)) * (1 - .3 * smooth(3.5, 5, x))
    a *= smooth(0, .05, x) * (1 - smooth(x[-1] - .04, x[-1], x)); s = hum(f, a, .8 + .12 * np.sqrt(v)); st = np.stack([s, np.roll(s, 37)], 1); add('dry', T0[k], st, db(-15.5))
    wind = band(noise(SC[k]['dur']), 180, 1500)[:n] * np.clip(v / 8, 0, 1.2) ** 1.5; add('dry', T0[k], np.stack([wind, np.roll(wind, 911)], 1), db(-13))
# scene 5: the hum slides down until each beat is a slow breath
n = int(SC['5']['dur'] * SR); x = np.arange(n) / SR; rate = np.where(x < 1, 1 - .9 * x, 1 / 40.); rate = np.where(x < 1, np.maximum(1 - .9 * x, .03), rate); ph = np.where(x < 1, 50 * (x - .225 * x * x), 50 * (.55 + (x - 1) / 40)); a = smooth(0, .05, x) * (1 - smooth(.55, 1.0, x)); f = 50 * np.maximum(rate, .1); add('dry', T0['5'], hum(f, a * .55, .8), db(-15))
beat = (.5 + .5 * np.cos(PI2 * ph)) ** 2 * smooth(.8, 1.4, x) * (1 - smooth(10.9, 11.2, x)); w = band(noise(12), 60, 420)[:n]; add('room', T0['5'], np.stack([w, np.roll(w, 700)], 1) * beat[:, None], db(-9))

# ---- places
def amb(k, lo, hi, g, a=0., b=None, rate=.3):
    d = (b or SC[k]['dur']) - a; q = noise(d); s = band(q, lo, hi); x = ts(d); m = .7 + .3 * np.interp(x, np.arange(0, d + 4, 1 / rate / 3), R.random(len(np.arange(0, d + 4, 1 / rate / 3))) * 2 - 1); e = smooth(0, .12, x) * (1 - smooth(d - .12, d, x)); s = s[:len(x)] * m * e; add('dry', T0[k] + a, np.stack([s, np.roll(s, 2111)], 1), db(g))
amb('1', 150, 900, -27); amb('2', 200, 1600, -25); amb('3', 200, 1600, -25); amb('4', 250, 2600, -23); amb('6', 150, 1200, -24); amb('7', 150, 1000, -26)
def crickets(k, g):
    d = SC[k]['dur']; x = ts(d)
    for f, r, p in ((4650, 27, -.6), (5230, 31, .5), (6900, 43, .1)): add('room', T0[k], np.sin(PI2 * f * x) * (np.maximum(0, np.sin(PI2 * r * x)) ** 3) * (np.sin(PI2 * x * .83 + f) > -.35) * smooth(0, .2, x) * (1 - smooth(d - .2, d, x)), db(g), p)
crickets('2', -40); crickets('3', -38); crickets('4', -41); crickets('7', -44)
def chirp(fr, d, a=1.):  # a bird note through given frequencies
    x = ts(d); f = np.interp(x / d, np.linspace(0, 1, len(fr)), fr); p = np.cumsum(f) / SR; return (np.sin(PI2 * p) + .18 * np.sin(PI2 * 2 * p)) * np.sin(np.pi * np.clip(x / d, 0, 1)) ** .7 * a
def song(at, kind, g, p):
    if kind == 0:  # thrush-like
        for i, (fr, d) in enumerate((([2600, 2650], .28), ([3300, 4100, 3500], .13), ([4200, 3400, 4500, 3600], .22), ([5200, 4300], .16))): add('hall', at + [0, .33, .50, .76][i], chirp(fr, d), db(g), p)
    elif kind == 1:
        for i in range(7): add('hall', at + i * .115, chirp([4600 - i * 60, 5400 - i * 90, 4300 - i * 60], .075), db(g - 2), p)
    else:
        for i in range(3): add('hall', at + i * .42, chirp([3750, 3050 if i else 3750], .34), db(g), p)
for at, kd, g, p in ((3.6, 2, -31, -.7), (4.9, 0, -29, .5), (6.6, 1, -33, -.3), (8.2, 0, -31, -.8), (10.4, 2, -30, .7), (11.6, 1, -32, .2), (17.2, 1, -35, .7), (22.6, 0, -37, -.7), (28.3, 1, -36, .4), (33.0, 2, -34, -.6), (37.8, 1, -35, .7), (42.0, 0, -35, -.7), (68.5, 0, -30, .6), (71.5, 1, -31, -.7), (74., 0, -31, .2), (77.4, 2, -34, .6), (80.6, 0, -36, -.8)): song(at, kd, g, p)
# heart: slow at rest, racing before take-off
x = 3.0; i = 0
while x < 13.2:
    r = np.interp(x, [3, 9, 11.8, 13.2], [4.2, 5.2, 7.5, 15.]); y = ts(.12); s = np.sin(PI2 * (62 * y + 9 * np.exp(-y * 55) * -.12)) * np.exp(-y * 42) * smooth(0, .004, y); add('dry', x, s, db(-15 if i % 2 == 0 else -19) * np.interp(x, [3, 4, 12.6, 13.2], [.4, 1, 1, 0])); x += 1 / r; i += 1
# eyelids
for k in SC:
    l = np.array([f[3] for f in SC[k]['frames']])
    for q in np.nonzero((l[1:] >= .9) & (l[:-1] < .9))[0]: y = ts(.09); add('dry', T0[k] + q / 60 - .02, band(noise(.09), 90, 700) * np.exp(-y * 45) * smooth(0, .006, y), db(-12))
# tongue and bill in the flower
for a, b in ((5.35, 7.5), (10.85, 12.7)):
    add('dry', 16.4 + a - .05, band(noise(.12), 700, 3000) * np.exp(-ts(.12) * 40), db(-21))
    for q in np.arange(a, b, 1 / 14.): y = ts(.03); add('dry', 16.4 + q, (band(noise(.03), 1500, 5200) * .7 + np.sin(PI2 * (900 + 9000 * y) * y) * .5) * np.exp(-y * 160), db(-25 + R.normal(0, 1)), .05)
# bumblebee
d, p = pair('3', 2); n = len(d); x = np.arange(n) / SR; fl = 1 - smooth(6.25, 6.45, x); f = 172 + 9 * np.sin(PI2 * 1.3 * x) + 5 * np.sin(PI2 * 3.1 * x); ph = np.cumsum(f) / SR; b = sum(np.sin(PI2 * h * ph + h) / h ** .8 for h in range(1, 11)); add('dry', T0['3'], b * fl * np.minimum(1, .13 / (d + .06)), db(-21), p)
# the rival: wing buzz with a metallic trill, sharp calls
d, p = pair('4', 1); n = len(d); x = np.arange(n) / SR; on = smooth(.15, .5, x) * (1 - smooth(14.3, 14.6, x)); f = 53 + 5 * smooth(4.7, 5.3, x); ph = np.cumsum(f) / SR; b = sum(np.sin(PI2 * h * ph + h * 1.7) * a for h, a in ((1, .5), (2, 1), (3, .4), (4, .5), (6, .25), (8, .12))); tr = band(R.standard_normal(n), 5200, 8600) * np.maximum(0, np.sin(PI2 * ph)) ** 2 * 2.2; g = np.minimum(1.1, .20 / (d + .05)) * on; add('dry', T0['4'], (b * .30 + tr * .55) * g, db(-13), p * .9)
def chip(at, g, p, k=5):
    for i in range(k): add('room', at + i * .062 + R.uniform(0, .012), chirp([7800, 8900, 6100, 7000], .034), db(g + R.uniform(-3, 0)), p)
for at, k in ((1.6, 3), (2.75, 5), (3.55, 6), (4.45, 8), (5.0, 6), (6.6, 5), (8.4, 6), (9.7, 4), (11.2, 7), (12.6, 4)): j = int(at * SR); chip(T0['4'] + at, -21, float(p[min(j, n - 1)]), k)
for tt, dd, sd in SC['4']['trunks']: y = ts(.34); s = band(noise(.34), 240, 1700) * np.exp(-((y - .15) / .055) ** 2); add('dry', T0['4'] + tt - .15, s, db(-7) * min(1, .8 / dd), sd * np.linspace(.35, .95, len(s)))
# rain: real speed for half a second, then slowed until each drop is a deep, round note
t5 = T0['5']; y = ts(1.5); rr = band(noise(1.5), 900, 9000) * smooth(0, .05, y) * (1 - smooth(.5, 1.25, y)); add('dry', t5, np.stack([rr, np.roll(rr, 500)], 1), db(-17)); lo = band(noise(11.2), 50, 330); x = ts(11.2); add('dry', t5, np.stack([lo, np.roll(lo, 3001)], 1) * (smooth(.6, 1.6, x) * (1 - smooth(10.9, 11.2, x)))[:, None], db(-15))
q = 1.2
while q < 10.7: f0 = R.uniform(90, 330); y = ts(.7); add('hall', t5 + q, np.sin(PI2 * (f0 * y + f0 * .035 * (1 - np.exp(-y * 9)))) * np.exp(-y * R.uniform(5, 9)) * smooth(0, .02, y), db(R.uniform(-31, -22)), R.uniform(-.9, .9)); q += R.exponential(.16)
y = ts(1.4); add('hall', t5 + 5.42, (np.sin(PI2 * (48 * y + 2.2 * (1 - np.exp(-y * 16)))) * np.exp(-y * 4.5) + band(noise(1.4), 100, 900) * np.exp(-y * 11) * .8), db(-7)); 
for i in range(8): y = ts(.2); add('room', t5 + 7.1 + i * .145, band(noise(.2), 300, 2600) * np.exp(-((y - .08) / .035) ** 2), db(-14) * np.sin((i + .5) / 8 * np.pi), .5 * (-1) ** i)
for at, g in ((.15, -13), (8.9, -20)): y = ts(3.5); th = band(noise(3.5), 24, 130) * np.exp(-y * 1.0) * smooth(0, .12, y) * (1 + .8 * np.interp(y, np.arange(0, 4, .11), R.random(37))); add('hall', t5 + at, np.stack([th, np.roll(th, 1201)], 1), db(g))
for i in range(60): q = R.uniform(0, 9.2) ** 1; y = ts(.07); add('hall', T0['6'] + q, np.sin(PI2 * (R.uniform(900, 2400) * y + 9 * y * y * 100)) * np.exp(-y * 70), db(R.uniform(-42, -34)), R.uniform(-1, 1))
# the chicks
t7 = T0['7']
for k, (f0, p, st) in enumerate(((6900, .18, 1.75), (7500, -.2, 2.0))):
    q = st
    while q < 10.9: hot = np.exp(-((q - 5.6) / .7) ** 2) + np.exp(-((q - 7.8) / .7) ** 2); add('room', t7 + q, chirp([f0 * .9, f0 * 1.12, f0 * .97], .055), db(np.interp(q, [1.7, 4.2, 9.3, 10.9], [-34, -23, -24, -36]) + 3 * hot), p); q += (.155 + R.uniform(0, .05)) * (1 - .35 * hot) + (R.random() < .10) * .35

# ---- score
note = lambda m: 440 * 2 ** ((m - 69) / 12)
def harp(at, m, v=1., p=0., b='hall', dec=1.):
    f = note(m); y = ts(2.6 * dec); s = np.zeros(len(y))
    for h in range(1, 9):
        if f * h < 15000: s += np.sin(PI2 * f * h * (1 + .00022 * h * h) * y + h) * (.95 ** h / h ** 1.25) * abs(np.sin(np.pi * h * .23)) * np.exp(-y * (1.5 + .85 * h) * (f / 440) ** .35 / dec)
    add(b, at, s * smooth(0, .003, y) * (1 - smooth(len(y) / SR - .1, len(y) / SR, y)), v * db(-15), p)
def glass(at, m, v=1., p=0., L=2.8):
    f = note(m); y = ts(L); s = sum(a * np.sin(PI2 * f * r * y + r) * np.exp(-y * k) for r, a, k in ((1, 1, 1.3), (2.76, .22, 3.2), (5.40, .08, 6), (1.003, .6, 1.4))); add('hall', at, s * smooth(0, .012, y), v * db(-20), p)
def pad(at, L, ms, v=1., br=1., at_=1.2, rel=1.6):
    y = ts(L + rel); e = smooth(0, at_, y) * (1 - smooth(L - .2, L + rel, y)); out = np.zeros((len(y), 2))
    for m in ms:
        for c in (0, 1):
            for det in (-.11, .03, .12):
                f = note(m + det * (1 if c else -1) + .02); q = R.random() * 6
                for h in range(1, 7): out[:, c] += np.sin(PI2 * f * h * y + q * h) * np.exp(-h * (1.15 - .4 * br)) / h ** .3 * (1 + .25 * np.sin(PI2 * (.13 + .04 * h) * y + q))
    add('hall', at, out * e[:, None] / len(ms) ** .6, v * db(-24.5))
def uv(at, L=1.9, v=1., root=74):  # the ultraviolet motif: a climbing fourth-stack that ends above the melody
    for i, m in enumerate((0, 7, 11, 14, 18, 21, 26)): glass(at + L * (i / 7) ** 1.15, root + m, v * (.6 + .08 * i), (-1) ** i * .55)
    y = ts(L + 1.2); sh = sum(np.sin(PI2 * note(root + 24 + m) * y + k) * (.5 + .5 * np.sin(PI2 * (5 + k) * y + k)) for k, m in enumerate((2, 9, 14))); add('hall', at, sh * smooth(0, L, y) * (1 - smooth(L, L + 1.2, y)), v * db(-34))
D, Bm, Gm, A, Em, Fs = (50, 57, 62, 66, 69), (47, 54, 62, 66, 69), (43, 55, 62, 66, 71), (45, 57, 61, 64, 71), (40, 52, 59, 62, 66), (42, 54, 61, 64, 69)
pad(.3, 7.3, (38, 50, 57, 64), .75, .3, 2.6); pad(7.6, 5.4, (43, 55, 62, 66, 69), .95, .8, 1.6)
for at, m, v in ((1.2, 69, .5), (2.1, 74, .55), (3.9, 66, .55), (4.8, 69, .5), (5.7, 76, .6), (6.9, 74, .5)): harp(at, m, v, R.uniform(-.4, .4))
uv(7.8, 2.0, 1.); harp(10.6, 78, .55, .3); harp(11.4, 81, .5, -.3)
def run(t0, t1, ch, step, v, cl=2.0, up=12):  # flowing broken chords
    q = t0; i = 0; pat = (0, 2, 3, 1, 4, 3, 2, 4)
    while q < t1 - .02: c = ch[int((q - t0) / cl) % len(ch)]; m = c[pat[i % 8]] + up; harp(q, m, v * (1.0 if i % 8 == 0 else .62 + .12 * R.random()), .55 * np.sin(i * 1.3)); (i % 8 == 0) and harp(q, c[0], v * .9, 0); q += step; i += 1
run(13.1, 16.3, (D, A), .125, .85, 1.7); pad(13., 3.2, (38, 50, 57, 62, 66), .9, .8, .3)
c2 = (D, Bm, Gm, A)
for i in range(8): pad(16.5 + i * 1.86, 1.8, c2[i % 4][:5], .72, .55, .5)
run(16.5, 21.6, c2, .2325, .75, 1.86); run(24.6, 27.2, c2[2:], .2325, .7, 1.86); run(29.2, 31.4, c2[1:], .155, .75, 1.1)
for at, m in ((22.0, 78), (22.9, 76), (23.8, 74), (27.6, 81), (28.5, 78)): glass(at, m, .5, .2)
for i, m in enumerate((62, 69, 66, 74, 69, 76, 73)): harp(31.8 + i * .42, m, .7, .4 * (-1) ** i, 'room', .45)
pad(31.6, 3.4, D, .5, .4); uv(35.12, 1.1, .9, 74); pad(35.1, 5.4, (43, 55, 62, 66, 69, 73), .85, .8, .5)
for i, m in enumerate((74, 78, 81, 78, 76, 73, 74, 69)): harp(36.6 + i * .465, m, .55, .4 * (-1) ** i, 'hall', .8)
# rival: tension, then the chase
pad(40.9, 5.6, (40, 47, 52, 55), 1.0, .35, 1.2); pad(43.1, 3.2, (52, 54, 59, 66), .7, .6, .6)
def drum(at, f, v): y = ts(.5); add('room', at, np.sin(PI2 * (f * y + f * .05 * (1 - np.exp(-y * 40)))) * np.exp(-y * 11) + band(noise(.5), 200, 1400) * np.exp(-y * 50) * .35, v * db(-13))
for i in range(6): drum(43.2 + i * .5, 58, .5 + .06 * i)
E4 = ((40, 52, 59, 64, 67), (43, 50, 59, 62, 67), (45, 52, 57, 60, 64), (47, 54, 59, 63, 66)); b = .1364; q0 = 46.25
run(q0, 55.2, E4, b, .95, b * 16, 12)
for i in range(int((55.1 - q0) / b)):
    m = i % 16
    if m in (0, 6, 10): drum(q0 + i * b, 55, 1.0 if m == 0 else .75)
    elif m in (4, 12): drum(q0 + i * b, 110, .45)
for i in range(5): pad(q0 + i * b * 16, b * 15, E4[i % 4], .85, .7, .25, .5)
# rain: almost nothing
pad(55.9, 5.2, (38, 45, 52, 57), 1.0, .15, 1.5, 2.5); pad(61.0, 5.0, (43, 50, 57, 62), 1.0, .3, 1.5, 1.5)
for at, m in ((57.3, 76), (58.8, 69), (60.0, 74), (62.6, 78), (64.0, 81), (65.3, 76)): glass(at, m, .55, R.uniform(-.5, .5), 4)
# the rainbow: the motif in full
pad(66.6, 3.6, (43, 50, 59, 62, 66), 1.05, .55, .8); pad(70.0, 6.0, (38, 45, 50, 57, 62, 66, 69, 76), 1.55, 1., 1.2, 1.8); run(66.8, 70.0, (Gm, A), .2, .75, 1.6); uv(70.0, 1.9, 1.5, 74); run(71.8, 75.9, (D, Gm, D), .1667, .95, 1.4); 
for at, m in ((72.0, 86), (73.0, 85), (74.0, 81), (75.0, 90)): glass(at, m, .8, .1)
drum(71.75, 48, .9)
# home
for i, c in enumerate((Gm, D, Em, A, Gm)): pad(76.3 + i * 2.15, 2.1, c, .62, .4, .7)
for at, m, v in ((76.8, 71, .6), (77.6, 74, .6), (78.6, 78, .65), (79.7, 76, .55), (81.0, 74, .6), (82.0, 69, .55), (83.2, 71, .6), (84.4, 73, .6), (85.4, 76, .6)): harp(at, m, v, R.uniform(-.4, .4))
pad(87.0, 3.0, (38, 50, 57, 62, 66), .85, .35, .8, 1.5); harp(87.2, 74, .75, 0); harp(87.9, 69, .55, -.3); harp(88.7, 78, .5, .3); glass(89.2, 88, .45, 0, 2.2)

# ---- rooms and master
def ir(L, lo, hi, pre): y = ts(L); a = np.stack([band(noise(L), lo, hi) * np.exp(-y * 6.9 / L) for _ in (0, 1)], 1); a[:int(pre * SR)] = 0; return a / np.sqrt((a ** 2).sum(0))
def conv(x, h): n = 1 << int(np.ceil(np.log2(len(x) + len(h)))); return np.fft.irfft(np.fft.rfft(x, n, 0) * np.fft.rfft(h, n, 0), n, 0)[:len(x)]
mix = bus['dry'] + bus['room'] + conv(bus['room'], ir(.7, 250, 6000, .008)) * .30 + bus['hall'] * .8 + conv(bus['hall'], ir(3.0, 180, 7000, .022)) * .55
f = np.fft.rfftfreq(1 << int(np.ceil(np.log2(N))), 1 / SR); n = 1 << int(np.ceil(np.log2(N))); X = np.fft.rfft(mix, n, 0); X *= (f ** 2 / (f ** 2 + 26 ** 2))[:, None]; mix = np.fft.irfft(X, n, 0)[:N]
x = np.arange(N) / SR; mix *= (smooth(0, .3, x) * (1 - smooth(DUR - .7, DUR - .02, x)))[:, None]
# gentle levelling, then a soft ceiling
def runmean(v, m): c = np.cumsum(np.pad(v, (m // 2 + 1, m - m // 2 - 1), 'edge')); return (c[m:] - c[:-m]) / m
e = np.sqrt(np.maximum(runmean((mix ** 2).mean(1), 9600)[:N - 1], 0) + 1e-9); e = np.append(e, e[-1]); g = (np.maximum(e, .012) / .10) ** -.28
for _ in (0, 1): g = np.append(runmean(g, 7200)[:N - 1], g[-1])
mix *= g[:, None]; mix *= .115 / np.sqrt((mix ** 2).mean()); c = .80; a = np.abs(mix); mix = np.where(a < .5, mix, np.sign(mix) * (.5 + (c - .5) * np.tanh((a - .5) / (c - .5))))
with wave.open(W + '/sound.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32767 + R.uniform(-.5, .5, mix.shape)).astype('<i2').tobytes())
print('sound %.2f s, peak %.2f' % (DUR, np.abs(mix).max()))
for k in SC: i, j = int(T0[k] * SR), int((T0[k] + SC[k]['dur']) * SR); print('scene', k, '%.1f dB' % (20 * np.log10(np.sqrt((mix[i:j] ** 2).mean()))), ' '.join('%s %.1f' % (b, 20 * np.log10(np.sqrt((bus[b][i:j] ** 2).mean()) + 1e-9)) for b in bus))
