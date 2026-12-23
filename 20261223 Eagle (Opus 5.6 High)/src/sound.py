"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR      reads WORKDIR/events.json (node render.mjs events WORKDIR), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   MIX=1 mixes again from the layers kept by the last run (GAIN="wind=.5,music=.2" tries other levels). STEMS=1 also writes every layer on its own as WORKDIR/stem-NAME.wav
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; E = json.load(open(os.path.join(work, 'events.json'))); FS = 48000
S = {s['id']: s['start'] for s in E['shots']}; NF = len(E['v']); N = NF * FS // E['fps']; T = N / FS; t = np.arange(N) / FS; rng = np.random.default_rng(7)
sig = lambda k: np.interp(t, np.arange(NF) / E['fps'], np.array(E[k], float))
sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1))
gate = lambda a, b, i=.05, o=.2: sm(a - i, a, t) * (1 - sm(b, b + o, t))
def slow(rate, seed, lo=0., hi=1.):           # smooth random curve, about `rate` turns a second
    r = np.random.default_rng(seed); n = int(T * rate) + 4; k = r.random(n); x = t * rate; i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f); return lo + (hi - lo) * (k[i] * (1 - f) + k[i + 1] * f)
def lag(x, sec):                               # one-sided smoothing at 60 steps a second
    q = x[::800].copy(); a = np.exp(-1 / 60 / sec)
    for i in range(1, len(q)): q[i] = a * q[i - 1] + (1 - a) * q[i]
    return np.interp(t, np.arange(len(q)) / 60, q)

# noise whose spectrum may change all the time: shape(freq[bins], frame time) -> gain
def shaped(seed, shape, n=N, size=2048):
    hop = size // 4; w = np.hanning(size + 1)[:-1]; x = np.random.default_rng(seed).standard_normal(n + size * 2); out = np.zeros(n + size * 3); f = np.fft.rfftfreq(size, 1 / FS); m = (n + size) // hop
    for a in range(0, m, 512):
        k = np.arange(a, min(a + 512, m)); X = np.fft.rfft(x[(k[:, None] * hop + np.arange(size))] * w, axis=1) * shape(f[None], (k * hop / FS)[:, None]); Y = np.fft.irfft(X, size, axis=1) * w
        for j, q in enumerate(k): out[q * hop:q * hop + size] += Y[j]
    return out[size // 2:size // 2 + n] / 1.5
at = lambda curve, k: np.interp(k, t[::200], curve[::200])
band = lambda f, c, w: np.exp(-(np.log2(np.maximum(f, 1) / c) / w) ** 2)
def filt(x, g):                                # fixed filter
    n = 1 << int(np.ceil(np.log2(len(x) + 4096))); return np.fft.irfft(np.fft.rfft(x, n) * g(np.fft.rfftfreq(n, 1 / FS)), n)[:len(x)]
low = lambda c, p=2: (lambda f: 1 / (1 + (f / c) ** (2 * p)))
L = {}                                         # layers, stereo
def lay(name): return L.setdefault(name, np.zeros((2, N)))
def put(name, x, when, pan=0., g=1.):          # pan -1 .. 1, constant power
    i = int(when * FS); x = np.atleast_2d(x); x = np.vstack([x, x]) if len(x) == 1 else x; j0 = max(0, -i); n = min(x.shape[1], N - i); a = (pan + 1) * np.pi / 4
    if n > j0: b = lay(name); b[0, i + j0:i + n] += x[0, j0:n] * g * np.cos(a) * 1.414; b[1, i + j0:i + n] += x[1, j0:n] * g * np.sin(a) * 1.414

v, h, lid, lowlid, lens, dist = (sig(k) for k in ('v', 'h', 'lid', 'low', 'lens', 'dist')); shut = np.clip(np.maximum(lid, lowlid ** 3), 0, 1)
s6, s7, s8 = S['6'], S['7'], S['8']; slowmo = sm(s6 - .05, s6 + .5, t) * (1 - sm(s7 - .12, s7 + .06, t))

# ---- the mix ----
keep = os.path.join(work, 'layers.npz')
def mixdown(L):
    G = dict(wind=.52, feathers=3.6, wings=2.2, stone=2.6, lid=1.5, focus=2.2, call=1.15, grass=2.0, heart=1.1, lake=4.2, music=.36)
    if os.environ.get('GAIN'): G.update(eval('dict(%s)' % os.environ['GAIN']))
    duck = 1 - .35 * shut                          # a closed eye also hushes the world a little
    for k in ('wind', 'feathers', 'lake'): L[k] = L[k] * duck
    mix = sum(G[k] * x for k, x in L.items()); mix = np.array([filt(c, lambda f: (f / 24) ** 4 / (1 + (f / 24) ** 4)) for c in mix])
    mix *= sm(.15, 1.2, t) * (1 - sm(T - 1.5, T - .1, t)); db = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
    print('shot ' + ' '.join(f'{k:>9}' for k in L) + '       mix')
    for s in E['shots']: a, b = int(s['start'] * FS), int((s['start'] + s['n'] / E['fps']) * FS); print(f"{s['id']:>4} " + ' '.join(f'{db(G[k] * x[:, a:b]):9.1f}' for k, x in L.items()) + f'{db(mix[:, a:b]):10.1f}')
    # level: loudest three seconds to a fixed level, then a look-ahead limiter at -1.5 dB
    gain = float(os.environ.get('LEVEL', .20)) / np.sqrt(np.convolve((mix ** 2).mean(0)[::48], np.ones(3000) / 3000, 'valid').max()); mix *= gain; pk = np.abs(mix).max(0); top = 10 ** (-1.8 / 20); W = 240
    blk = np.pad(pk, (0, -N % W)).reshape(-1, W).max(1); need = np.minimum(1, top / np.maximum(blk, 1e-9)); need = np.min([np.roll(need, i) for i in range(-3, 4)], 0); g = need.copy()
    for i in range(1, len(g)): g[i] = min(need[i], g[i - 1] + (1 - g[i - 1]) * .03)
    g = np.convolve(np.pad(g, 2, mode='edge'), np.ones(5) / 5, 'valid'); mix *= np.interp(np.arange(N), np.arange(len(g)) * W + W / 2, g); print(f'gain {gain:.2f}, limiter down to {20 * np.log10(g.min()):.1f} dB, working {100 * np.mean(g < .98):.0f} % of the time, peak {np.abs(mix).max():.3f}')
    def save(name, x): d = (np.clip(x.T, -1, 1) * 8388607).astype('<i4').reshape(-1); b = d.view('u1').reshape(-1, 4)[:, :3].tobytes(); w = wave.open(os.path.join(work, name), 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(FS); w.writeframes(b); w.close()
    save('sound.wav', mix); print('sound.wav', T, 's')
    if os.environ.get('STEMS'):
        for k, x in L.items(): save(f'stem-{k}.wav', G[k] * x * gain)
if os.environ.get('MIX'): mixdown({k: x.astype(float) for k, x in np.load(keep).items()}); sys.exit()

# ---- wind: grows with airspeed, and gets brighter; the slowed strike pulls it down into a rumble ----
air = np.where((t < S['2'] + 1), 4.5, v); air = lag(np.where((t > s6) & (t < s7), 24, air), .16); gust = slow(.45, 1, .75, 1.2) * slow(1.7, 2, .85, 1.12)
wl = (.10 + .90 * (air / 30) ** 1.15) * gust; wc = 170 + 11.5 * air * gust; wc = wc * (1 - .72 * slowmo); wl *= 1 - .62 * slowmo
for ch in (0, 1):
    side = slow(.8, 20 + ch, .85, 1.15); lay('wind')[ch] = wl * side * shaped(10 + ch, lambda f, k: band(f, at(wc, k), 1.25) * .8 + band(f, at(wc, k) * 3.6, .9) * .30 * at(np.clip(air / 55, 0, 1), k) + band(f, 62, .8) * .9)
# buffeting: the same air tumbling round the head, only when fast
buf = np.abs(slow(13, 31, -1, 1)) * np.clip((air - 24) / 44, 0, 1) ** 1.5 * (1 - slowmo); x = shaped(33, lambda f, k: band(f, 95, .9) + .25 * band(f, 420, .8)); lay('wind')[:] += buf * x * 1.5
# feathers humming in the air while it glides and circles
fl = gate(S['2'] + 2.6, S['4'] + 2.5, .8, 2) * .8 + gate(S['7'] + 3, T - 5, 1, 3) * .7; q = .5 + .5 * np.sin(2 * np.pi * np.cumsum(slow(1.2, 41, 9, 17)) / FS)
for ch in (0, 1): lay('feathers')[ch] = fl * q * slow(2.3, 42 + ch, .15, 1) ** 2 * shaped(44 + ch, lambda f, k: band(f, 1150, .7) + .5 * band(f, 330, .6)) * .16

# ---- single events ----
def whoosh(sec, c0, c1, seed, w=.8, peak=.4):
    n = int(sec * FS); u = np.arange(n) / n; e = np.where(u < peak, np.sin(u / peak * np.pi / 2) ** 2, np.cos((u - peak) / (1 - peak) * np.pi / 2) ** 2); return e * shaped(seed, lambda f, k: band(f, c0 * (c1 / c0) ** np.clip(k * FS / n, 0, 1), w), n)
def thump(f0, sec, drop=.5): n = int(sec * FS); u = np.arange(n) / FS; return np.sin(2 * np.pi * (f0 * drop * u + f0 * (1 - drop) * .05 * (1 - np.exp(-u / .05)))) * np.exp(-u / (sec / 5)) * np.clip(u / .004, 0, 1)
def beat(when, start, period, end, g):         # the strong half of every wingbeat is the stroke down
    k = 0
    while start + (k + .25) * period < end:
        c = when + start + (k + .27) * period; a = g * (1 - .12 * k)
        for s in (-1, 1): put('wings', whoosh(.40, 520, 150, 100 + k * 2 + s, 1.0), c - .10, .75 * s, .9 * a)
        put('wings', thump(68, .30), c + .02, 0, .32 * a); put('wings', whoosh(.26, 1500, 2600, 200 + k, .7), c + .28, 0, .16 * a); k += 1
beat(S['2'], 1.0, .57, 2.7, 1.); beat(S['7'], 0.0, .60, 2.5, .9)
put('wings', whoosh(.7, 260, 900, 90, 1.1, .7), S['2'] + .45, 0, .8)   # the wings open
for i in range(26): n = int(.03 * FS); c = np.exp(-np.arange(n) / FS / .004) * np.sin(2 * np.pi * rng.uniform(1800, 5200) * np.arange(n) / FS); put('stone', c, S['2'] + .82 + rng.exponential(.28), rng.uniform(-.5, .5), .10 * rng.random() ** 2)
# eyelids: a soft, close sound, felt more than heard
for w, g in ((S['1'] + 3.1, .5), (S['1'] + 4.05, .7), (S['1'] + 7.42, 1), (S['2'] - .12, .6), (S['3'] - .12, .6), (S['4'] - .12, .6), (S['8'] - .12, .6), (S['8'] + 8.5, .8)): put('lid', whoosh(.30, 900, 240, int(w * 100), .9), w - .02, 0, .30 * g); put('lid', thump(52, .35), w + .06, 0, .35 * g)
# the sharp eye comes into focus
put('focus', whoosh(3.0, 260, 2400, 300, .5, .85), S['4'] + 2.0, -.5, .16); put('focus', whoosh(1.1, 1400, 5200, 301, .4, .8), S['4'] + 8.7, -.5, .12)
# out of slow motion, back to full speed
put('wind', whoosh(1.0, 130, 900, 302, 1.0, .86), s7 - .86, 0, 1.5); put('wind', whoosh(1.1, 700, 70, 303, 1.0, .12), s6 - .1, 0, 1.3)

# ---- animals ----
def tone(sec, pitch, amp, parts, noise=0, seed=1):  # pitch and amp: functions of 0..1
    n = int(sec * FS); u = np.arange(n) / n; ph = 2 * np.pi * np.cumsum(pitch(u)) / FS; y = sum(a * np.sin(k * ph + k) for k, a in parts); y = y + noise * filt(np.random.default_rng(seed).standard_normal(n), lambda f: band(f, float(np.mean(pitch(u))), .35)) * 2; return y * amp(u)
hump = lambda a, b: (lambda u: sm(0, a, u) * (1 - sm(b, 1, u)))
def eagle(k, g): return tone(.24, lambda u: g * (1500 + 900 * np.sin(np.pi * np.clip(u * 1.15, 0, 1)) ** .8 - 300 * u), hump(.12, .55), [(1, 1), (2, .38), (3, .13)], .12, k)
for i, (d, g) in enumerate(((0, 1), (.36, 1.03), (.70, .98), (1.10, .93), (5.1, 1), (5.45, .97))): put('call', eagle(i, g), S['3'] + 3.0 + d, .35, .085 * (1 if i < 4 else .6))
def marmot(k, g, sec=.42): return tone(sec, lambda u: g * (2850 + 420 * sm(0, .12, u) - 700 * sm(.55, 1, u)), hump(.05, .6), [(1, 1), (2, .16), (3, .05)], .10, k)
put('call', marmot(9, .56, 1.15), s6 + 1.52, -.03, .13)         # slowed with the picture: lower and longer
for d, p, g in ((.9, -.8, .05), (1.75, -.85, .045), (2.9, -.7, .03), (3.9, -.85, .02)): put('call', marmot(int(d * 10), 1 + .05 * p), s7 + d, p, g)
# grass under the wings, paws, earth
gr = gate(s6 + .3, s6 + 6.6, .5, .5) * (.25 + .75 * sm(3.8, 5.3, t - s6)) + gate(s7, s7 + 1.6, .02, 1.4) * .8
for ch in (0, 1): lay('grass')[ch] = gr * slow(9, 60 + ch, .25, 1) ** 1.5 * shaped(62 + ch, lambda f, k: band(f, at(2300 - 1300 * slowmo, k), .8)) * .22
for i in range(9): put('grass', thump(105 - i * 4, .20), s6 + 3.15 + i * .165 + rng.normal(0, .012), -.05 - .02 * i, .24 * (1 - i * .06)); put('grass', whoosh(.12, 700, 420, 400 + i, .8, .2), s6 + 3.15 + i * .165, -.1, .16)
put('grass', thump(58, .6), s6 + 4.72, 0, .5); put('grass', whoosh(.8, 900, 300, 420, 1.0, .15), s6 + 4.66, 0, .35)
for i in range(40): put('stone', filt(np.exp(-np.arange(1400) / 240) * rng.standard_normal(1400), low(rng.uniform(900, 2600))), s6 + 4.8 + rng.exponential(.38), rng.uniform(-.3, .3), .10 * rng.random())
# the heart: calm at the start, slow and heavy inside the slowed strike, calm again as the eye closes
def heart(w, g): put('heart', filt(thump(56, .34), low(150)), w, 0, g); put('heart', filt(thump(46, .28), low(130)), w + .19, 0, g * .7)
for w, g in ((.9, .32), (1.9, .36), (2.9, .32)): heart(w, g)
for w in (.75, 1.9, 3.0, 4.05, 5.05): heart(s6 + w, .75)
for w, g in ((9.7, .26), (10.85, .24), (12.05, .16)): heart(s8 + w, g)
# the lake: small waves, each a short bubble of sound
wet = gate(s8 + .4, T - 2.2, 1.5, 2.6) * (.45 + .55 * sm(1, 5, t - s8)) * (1 - .55 * lowlid)
for ch in (0, 1): lay('lake')[ch] = wet * (slow(1.3, 70 + ch) ** 2 * .8 + slow(4.2, 72 + ch) ** 3) * shaped(74 + ch, lambda f, k: band(f, 560, .8) + .35 * band(f, 2400, .8)) * .23
for i in range(150):
    w = s8 + 1 + rng.random() * 11.2; n = int(rng.uniform(.04, .12) * FS); u = np.arange(n) / n; f0 = rng.uniform(420, 1500); put('lake', np.sin(2 * np.pi * np.cumsum(f0 * (1 + .45 * u)) / FS) * np.sin(np.pi * u) ** 2 * np.exp(-3 * u), w, rng.uniform(-.9, .9), .05 * rng.random() ** 2 * np.interp(w, t[::800], wet[::800]))

# ---- music ----
# Three quiet voices for the three colours we see. At the blink that gives the eagle its fourth colour, a fourth voice joins.
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def pad(m, a, b, g, pan=0., atk=1.6, rel=2.4, bright=1., seed=0, name='music'):
    n = int((b - a + rel) * FS); u = np.arange(n) / FS; e = sm(0, atk, u) * (1 - sm(b - a, b - a + rel, u)); out = np.zeros((2, n)); r = np.random.default_rng(int(m * 100) + seed)
    for det in (-.07, 0., .06):
        f = hz(m + det); vib = 1 + .0016 * np.sin(2 * np.pi * r.uniform(4.3, 5.4) * u + r.random() * 6) * sm(.4, 2., u); ph = 2 * np.pi * np.cumsum(f * vib) / FS; y = np.zeros(n)
        for k in range(1, 15):
            if k * f > 9000: break
            y += np.sin(k * ph + r.random() * 6.28) * k ** -1.25 * np.exp(-k * f / (1500 * bright)) * (1 + .3 * np.sin(2 * np.pi * r.uniform(.1, .5) * u + r.random() * 6))
        q = det * 7; out[0] += y * (1 - q * .6); out[1] += y * (1 + q * .6)
    put(name, out * e, a, pan, g * .11)
def harp(m, w, g, pan=0., dec=1.6):
    n = int(dec * 2.6 * FS); u = np.arange(n) / FS; f = hz(m); y = sum(np.sin(2 * np.pi * f * k * np.sqrt(1 + .0003 * k * k) * u + k) * k ** -1.3 * np.exp(-u * (1 + .5 * k) / dec * 1.6) for k in range(1, 9) if k * f < 12000); put('music', y * np.clip(u / .003, 0, 1), w, pan, g * .20)
def horn(m, a, sec, g, pan=0.):
    n = int((sec + .5) * FS); u = np.arange(n) / FS; e = sm(0, .16, u) * (1 - sm(sec, sec + .5, u)) * (.75 + .25 * np.sin(np.pi * np.clip(u / sec, 0, 1))); f = hz(m) * (1 + .003 * np.sin(2 * np.pi * 5 * u) * sm(.3, 1, u)); ph = 2 * np.pi * np.cumsum(f) / FS
    put('music', sum(np.sin(k * ph) * k ** -.8 * np.exp(-(k - 1) * (1.05 - .55 * e)) for k in range(1, 10)) * e, a, pan, g * .16)
s1, s2, s3, s4, s5 = (S[k] for k in '12345'); blink = s1 + 7.5
# D major light over a D bass; notes as MIDI numbers
pad(38, 2.6, s2 + 1.2, .9, 0, 2.5); pad(57, 3.6, s2 + 1.0, .5, -.4, 2.0); pad(62, 4.0, s2 + 1.0, .42, .0, 2.0); pad(66, 4.4, s2 + 1.0, .32, .4, 2.0)
pad(76, blink, s2 + 1.4, .40, .15, .9, 2.4, 1.6); pad(88, blink + .1, s2 + 1.4, .10, -.2, 1.2, 2.4, 2.); harp(88, blink + .02, .5, .2, 2.4); harp(93, blink + .22, .32, -.3, 2.4)
# the leap and the wide view: the chord opens outward
for m, p, g in ((31, 0, .9), (43, 0, .6), (50, -.5, .45), (59, .5, .42), (66, -.8, .34), (69, .8, .30), (74, 0, .26)): pad(m, s2 + 1.3, s2 + 8.2, g, p, 2.2, 1.8, 1.2)
horn(62, s2 + 3.0, 1.1, .5, -.1); horn(69, s2 + 4.2, 1.1, .55, -.1); horn(67, s2 + 5.4, .5, .5, -.1); horn(66, s2 + 6.0, 1.9, .55, -.1)
# circling: one turn of the harp per bar, climbing
bar = 1.375; chords = ((38, (62, 66, 69, 74)), (43, (62, 67, 71, 74)), (40, (64, 67, 71, 76)), (45, (64, 69, 73, 76)), (47, (66, 71, 74, 78)), (43, (67, 71, 74, 79)), (45, (69, 73, 76, 81)), (38, (69, 74, 78, 81)))
for i, (b, c) in enumerate(chords):
    a = s3 + i * bar; pad(b, a, a + bar, .75, 0, .5, 1.0); pad(c[0] - 12, a, a + bar, .34, -.5, .5, 1.); pad(c[2] - 12, a, a + bar, .32, .5, .5, 1.)
    for j, k in enumerate((0, 1, 2, 3, 2, 1)): harp(c[k], a + j * bar / 6, .30 + .05 * (k == 3) + .012 * i, .7 * np.sin((i * 6 + j) * .26), 1.3)
horn(74, s3 + 2 * bar, bar * 1.7, .38, .1); horn(73, s3 + 3.8 * bar, bar, .36, .1); horn(78, s3 + 5 * bar, bar * 1.8, .40, .1)
# searching: almost nothing, one held line; two voices for two points of sharp sight
pad(38, s4, s5 + 1.5, .55, 0, 2, 3); pad(45, s4 + .6, s5 + 1.5, .34, 0, 2, 3); pad(69, s4 + .8, s4 + 8.6, .22, .5, 1.5, 1.2, .8); pad(71, s4 + 3.7, s4 + 8.6, .22, -.6, 1.5, 1.2, .8)
for i in range(7): harp((81, 78, 74, 81, 79, 74, 76)[i], s4 + 2.2 + i * .40, .22, -.6, 1.2)
pad(74, s4 + 8.8, s5 + .6, .26, -.5, .8, 2., 1.6); pad(81, s4 + 9.0, s5 + .6, .20, -.5, .8, 2., 2.); harp(86, s4 + 9.25, .42, -.5, 2.2); harp(93, s4 + 9.55, .25, -.5, 2.2)
# the dive: a pulse that quickens, voices that climb and never arrive
u = 0.; i = 0; D = s6 - s5
while u < D - .15:
    k = u / D; harp((38, 38, 45, 38, 41, 38, 45, 48)[i % 8], s5 + u, .55 + .5 * k, .25 * (-1) ** i, .5); put('music', thump(50, .25), s5 + u, 0, (.22 + .30 * k) * (i % 2 == 0)); u += .46 - .24 * k ** .8; i += 1
for i, (m, a) in enumerate(((50, 0), (53, 2.6), (57, 4.8), (60, 6.8), (62, 8.6), (65, 10.2), (68, 11.7), (71, 13.0), (74, 14.0))): pad(m, s5 + a, s6 - .25, .26 + .012 * i, (-1) ** i * .5, 1.4, .35, 1.0 + .12 * i, i)
rise = tone(D, lambda x: 110 * 2 ** (x * 2.0), lambda x: x ** 3 * (1 - sm(.985, 1, x)), [(1, 1), (2, .5), (3, .3), (4, .2)]); put('music', filt(rise, low(1400)), s5, 0, .055)
# the slowed strike: breath held on one low note and one high one
pad(26, s6 + .1, s7 - .2, 1.0, 0, .6, .6, .5); pad(38, s6 + .1, s7 - .2, .55, 0, .6, .6, .5); pad(86, s6 + .9, s6 + 4.6, .10, 0, 1.2, 1.2, 2.); pad(87, s6 + 1.7, s6 + 4.6, .07, 0, 1.2, 1.2, 2.)
# missed: it lets go
for b, c, a, d in ((43, (55, 62, 67, 71), 0, 2.9), (45, (57, 64, 69, 73), 2.9, 2.5), (47, (59, 66, 71, 74), 5.4, 2.6)):
    pad(b - 12, s7 + a + .1, s7 + a + d, .7, 0, .5, 1.); pad(b, s7 + a + .1, s7 + a + d, .5, 0, .5, 1.)
    for j, m in enumerate(c): pad(m, s7 + a + .1, s7 + a + d, .36 - .03 * j, (-.6, .6, -.3, .3)[j], .6, 1., 1.2)
horn(74, s7 + .5, 1.5, .50, -.1); horn(71, s7 + 2.0, .8, .45, -.1); horn(73, s7 + 2.9, 1.2, .46, -.1); horn(69, s7 + 4.1, 1.1, .42, -.1); horn(74, s7 + 5.4, 2.4, .48, -.1)
# home over the lake: the four voices of the opening, then three, then one, as the lid closes
pad(43, s8, s8 + 3.4, .7, 0, .8, 1.4); pad(38, s8 + 3.2, T - 2.4, .8, 0, 1., 2.2)
for m, b, p, g in ((57, T - 2.8, -.4, .42), (62, T - 2.6, 0, .38), (66, s8 + 10.4, .4, .32), (76, s8 + 8.9, .15, .32)): pad(m, s8 + .4, b, g, p, 1.5, 2.2, 1.2)
for i, m in enumerate((74, 78, 81, 86, 81, 78, 76, 74, 69, 74)): harp(m, s8 + 1.2 + i * .82, .34 - .014 * i, .5 * np.sin(i * 1.3), 2.2)
harp(62, s8 + 10.2, .40, -.1, 2.6); harp(69, s8 + 10.5, .26, .2, 2.6); harp(76, s8 + 10.85, .20, 0, 2.6)

# ---- space and mix ----
def hall(x, sec, seed, dark=3200, pre=.03):    # an echo made of fading noise
    n = int(sec * 1.4 * FS); r = np.random.default_rng(seed); u = np.arange(n) / FS; m = 1 << int(np.ceil(np.log2(N + n))); out = []
    for c in (0, 1): ir = filt(r.standard_normal(n), low(dark, 1)) * 10 ** (-3 * u / sec) * np.clip(u / .02, 0, 1); ir = np.concatenate([np.zeros(int(pre * FS)), ir / np.sqrt(np.sum(ir ** 2))]); out.append(np.fft.irfft(np.fft.rfft(x[c], m) * np.fft.rfft(ir, m), m)[:N])
    return np.array(out)
mus = L['music']; mus = mus + .42 * hall(mus, 3.4, 5); L['music'] = mus * (1 - .30 * np.clip((air - 38) / 30, 0, 1) * (1 - slowmo))
L['call'] = .8 * L['call'] + .55 * hall(L['call'], 2.8, 6, 4200, .16)       # the valley answers
for k in ('wings', 'stone', 'heart', 'grass'): L[k] = L[k] + .10 * hall(L[k], 1.1, 8, 2600)
np.savez(keep, **{k: x.astype('f4') for k, x in L.items()}); mixdown(L)
