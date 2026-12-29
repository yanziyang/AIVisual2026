"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/events.json (node src/render.mjs events WORKDIR), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   STEMS=1 also writes each group of sounds on its own (WORKDIR/stem-*.wav).
   160 beats a minute, the same grid the picture is cut to: one beat = 9 frames, one bar = 36 frames. G major by day, E minor for the hawk, A major at dusk.
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; E = json.load(open(os.path.join(work, 'events.json'))); FS = 48000; FPS = E['fps']
S = {s['id']: s['start'] for s in E['shots']}; NF = sum(s['n'] for s in E['shots']); T = NF / FPS; N = int(T * FS); t = np.arange(N) / FS; MK = E['marks']; at = lambda s, k=0.: S[s] / FPS + k; two = lambda f: [f(0), f(1)]
B = 60 / 160; BAR = 4 * B; sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1)); U = lambda sec: np.arange(int(sec * FS)) / FS; hz = lambda m: 440 * 2 ** ((m - 69) / 12); bar = lambda k, b=0: k * BAR + b * B
BUS = {}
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
def pizz(m, sec=.5): u = U(sec); f = hz(m); return filt(saw(f, u, m, (-.03, .03)), lambda q: low(1900, 1)(q)) * np.exp(-u * (7 + f / 110)) * np.minimum(u / .003, 1) * 1.3
def marimba(m, sec=.9): u = U(sec); f = hz(m); return (np.sin(2 * np.pi * f * u) * np.exp(-u * 6) + .35 * np.sin(2 * np.pi * f * 3.93 * u) * np.exp(-u * 18) + .12 * np.sin(2 * np.pi * f * 9.2 * u) * np.exp(-u * 45)) * np.minimum(u / .0015, 1) * .8
def lead(m, sec, bright=1.):                                                          # wide bright pluck: seven detuned saws under a closing filter
    key = ('l', m, round(sec, 3), bright)
    if key not in memo:
        u = U(sec + .25); f = hz(m); e = np.minimum(u / .004, 1) * (.35 + .65 * np.exp(-u * 5)) * np.clip((sec + .25 - u) / .25, 0, 1) ** 1.5
        memo[key] = np.vstack([(filt(saw(f, u, m + c * 9, (-.17, -.10, -.04, 0, .05, .11, .18)), low(5200 * bright, 1)) * np.exp(-u * 7) + .7 * filt(saw(f, u, m + 3 + c * 9, (-.12, -.05, .06, .13)), low(1700 * bright, 2))) * e for c in (0, 1)]) * .8
    return memo[key]
def bassy(m, sec): u = U(sec); f = hz(m); return np.tanh(1.8 * (np.sin(2 * np.pi * f * u) + .5 * filt(saw(f, u, m, (-.05, .05)), low(520, 2)))) * np.minimum(u / .004, 1) * np.clip((sec - u) / .04, 0, 1) * (.6 + .4 * np.exp(-u * 6)) * .7
def musette(m, sec): u = U(sec + .08); f = hz(m); e = np.minimum(u / .03, 1) * np.clip((sec + .08 - u) / .08, 0, 1); return sum(np.tanh(2.2 * np.sin(2 * np.pi * (f * 2 ** (d / 12)) * u + d * 30)) + .5 * np.sin(4 * np.pi * f * 2 ** (d / 12) * u) for d in (-.14, 0, .13)) * e * .22
def flute(m, sec): u = U(sec + .15); f = hz(m); return (np.sin(2 * np.pi * f * u + .22 * np.sin(2 * np.pi * 5.2 * u) * np.minimum(u / .3, 1)) + .18 * np.sin(4 * np.pi * f * u) + .06 * filt(noise(len(u), m), lambda q: band(q, f * 2, .5))) * np.minimum(u / .05, 1) * np.clip((sec + .15 - u) / .15, 0, 1)
def kick(): u = U(.42); return np.tanh(2.2 * np.sin(2 * np.pi * (48 * u + 5.2 * (1 - np.exp(-u / .028)))) * np.exp(-u / .13)) + .3 * filt(noise(len(u), 8), lambda f: band(f, 3500, .8)) * np.exp(-u / .004)
def clap(): u = U(.35); x = filt(noise(len(u), 9), lambda f: band(f, 1700, .9)); return x * (sum(np.where(u > d, np.exp(-(u - d) / .010), 0) for d in (0, .011, .023)) * .7 + np.where(u > .03, np.exp(-(u - .03) / .075), 0)) * 1.1
def hat(k=0, op=.03): u = U(.22); return filt(noise(len(u), 20 + k % 5), lambda f: high(7500, 3)(f)) * np.exp(-u / op) * .7
def cymbal(sec=3.2, rev=False): u = U(sec); x = np.vstack([filt(noise(len(u), 30 + c), lambda f: high(3800, 2)(f) * (1 + band(f, 6200, .4))) * np.exp(-u / (sec * .27)) for c in (0, 1)]); return x[:, ::-1] if rev else x
def bed(bus, w0, w1, shape, g, seed, a=.15, r=.15, wob=None):                        # a stretch of coloured, moving noise in stereo
    n = int((w1 - w0) * FS); k = np.arange(n) / FS; put(bus, np.vstack([shaped(seed + c, shape, n) * fade(n, a, r) * (slowly(wob, seed + 5 + c, .35, 1.3, k) if wob else 1) for c in (0, 1)]), w0, 0, g)

# ---------------- the score ----------------
# the tune: four bars, [note, beats]
TUNE = [(74, .5), (79, .5), (83, 1), (81, .5), (79, .5), (81, 1), (76, 1), (79, 1), (84, 1.5), (83, .5), (81, .5), (83, .5), (86, 1), (83, .5), (81, .5), (78, 1), (79, 2), (74, 1), (78, 1)]
CH = {'G': (43, 62, 67, 71), 'C': (48, 60, 64, 67), 'D': (38, 62, 66, 69), 'Em': (40, 64, 67, 71), 'Am': (45, 60, 64, 69), 'Bm': (47, 62, 66, 71), 'D7': (38, 60, 66, 69), 'Cm': (48, 60, 63, 67), 'B7': (47, 63, 66, 69), 'F': (41, 60, 65, 69)}
def tune(k0, n0=0., n1=16., up=0, how='lead', g=1., bright=1.):      # the tune from beat n0 to n1 of its sixteen, starting at bar k0
    p = 0.
    for m, b in TUNE:
        if n0 <= p < n1:
            w = bar(k0, p - n0); m2 = m + up
            if 'lead' in how: put('lead', lead(m2, b * B * .95, bright), w, 0, .34 * g)
            if 'str' in how: put('str', section(m2, b * B, 3400, .05, .22, 3), w, -.15, .34 * g); put('str', section(m2 - 12, b * B, 2600, .05, .22, 4), w, .15, .26 * g)
            if 'horn' in how: put('brass', brass(m2 - 12, b * B * .96, 1.1, .2), w, .12, .30 * g); put('brass', brass(m2 - 24, b * B * .96, .8, .2), w, -.2, .20 * g)
            if 'bell' in how: put('bell', glass(m2 + 12 if m2 < 84 else m2, 2.2), w, .2, .22 * g)
            if 'mar' in how: put('pluck', marimba(m2, .8), w, -.1, .55 * g)
            if 'flute' in how: put('wind', flute(m2, b * B), w, .1, .24 * g)
        p += b
def chords(k0, seq, up=0, how='', g=1., per=1.):                          # one chord per `per` bars
    for i, c in enumerate(seq):
        w = bar(k0 + i * per); r, *v = [q + up for q in CH[c]]; L = BAR * per
        if 'pad' in how:
            for q in v: put('str', section(q, L, 1500, .25, .5, 9), w, 0, .15 * g)
            put('str', section(r, L, 900, .2, .4, 11), w, 0, .22 * g)
        if 'choir' in how:
            for q in v: put('choir', choir(q + 12, L, .25, .7), w, 0, .11 * g)
        if 'spic' in how:
            for j in range(int(16 * per)): q = (v + [v[0] + 12])[(0, 2, 1, 3)[j % 4]]; put('spic', spic(q + 12, 3000 if j % 4 == 0 else 2300), w + j * B / 4, -.35 + .7 * (j % 2), (.34 if j % 4 == 0 else .20) * g)
        if 'arp' in how:
            for j in range(int(8 * per)): put('pluck', harp((v + [v[0] + 12, v[1] + 12])[(0, 1, 2, 3, 4, 3, 2, 1)[j % 8]] + 12, 1.3), w + j * B / 2, .5 * np.sin(j), .20 * g)
        if 'bass' in how:
            for j in range(int(8 * per)):
                if j % 2: put('bass', bassy(r - 12 if r > 44 else r, B * .45), w + j * B / 2, 0, .50 * g)
                elif 'drive' in how: put('bass', bassy(r - 12 if r > 44 else r, B * .4), w + j * B / 2, 0, .30 * g)
        if 'low' in how: put('bass', bassy(r - 12 if r > 44 else r, L * .97), w, 0, .42 * g)
        if 'horns' in how:
            for q in v: put('brass', brass(q - (12 if q > 66 else 0), L * .9, .7, .3), w, .1 * (q % 5 - 2), .13 * g)
def beat(k0, k1, lvl=2, g=1.):                                                          # 1 kick, 2 + clap and hats, 3 + big drums
    for j in range(int(round((k1 - k0) * 16))):
        w = bar(k0) + j * B / 4; q = j % 16; o = int(round(k0 * 16)) % 16; q = (j + o) % 16
        if q % 4 == 0: put('kick', kick(), w, 0, .95 * g); KICKS.append(w)
        if lvl > 1 and q % 8 == 4: put('drum', clap(), w, 0, .42 * g)
        if lvl > 1 and q % 4 == 2: put('drum', hat(j, .055), w, .2, .26 * g)
        if lvl > 1: put('drum', hat(j), w, -.25, (.13 if q % 2 else .08) * g)
        if lvl > 2 and q in (0, 3, 6, 10, 12, 14): put('drum', drum((64, 82, 74)[q % 3], .7, .9, 3 + q), w, (-.4, .4, 0)[q % 3], .34 * g)
def fill(k, beats=2, g=1.):
    n = int(beats * 4)
    for j in range(n): put('drum', drum(96 - 36 * j / n, .5, 1., j), bar(k) - (n - j) * B / 4, .6 - 1.2 * j / n, (.25 + .4 * j / n) * g)
def crash(w, g=1.): put('cym', cymbal(), w, 0, .30 * g); put('drum', sub(46, 1.6), w, 0, .75 * g); put('drum', drum(56, 1.3, 1.2, 5), w, 0, .7 * g)
def rise(w0, w1, g=1.): put('cym', cymbal(w1 - w0, True), w0, 0, .20 * g); n = int((w1 - w0) * FS); k = np.arange(n) / n; f = 180 * 8 ** k; p = np.cumsum(f) / FS; put('cym', filt(((p % 1) * 2 - 1) * k ** 2.2 * np.clip((1 - k) / .02, 0, 1), low(3000, 1)), w0, 0, .10 * g)
KICKS = []
bells = lambda w, ms, g, d=.05: [put('bell', glass(m, 3.2), w + j * d, np.sin(j * 2.1) * .7, g) for j, m in enumerate(ms)]
def hits(k, seq, g=.6): [(put('pluck', pizz(m), bar(k, b), -.2, g), put('pluck', pizz(m - 12), bar(k, b), .2, g * .7)) for b, m in seq]
def trem(m, k0, k1, g, up=0.):                         # shivering strings that swell
    n = int((k1 - k0) * 24)
    for j in range(n): put('spic', spic(m + int(up * j / n), 2600, .12), bar(k0) + j * BAR / 24, -.3 + .6 * (j % 2), g * (.35 + .65 * j / n))
# morning: the wood wakes
chords(0, ['G'], how='pad', g=.7, per=2); chords(2, ['C', 'D'], how='pad', g=.8); chords(0, ['G', 'G', 'C', 'D'], how='arp', g=.5); tune(2, 0, 8, how='flute', g=.8)
for k, m in ((.25, 86), (.9, 79), (1.4, 91), (2.1, 88), (2.8, 84), (3.3, 90)): put('bell', glass(m, 3.2), bar(k), np.sin(k * 5) * .6, .18)
# one eye, then the other
hits(4, ((0, 67), (1, 71), (1.5, 74), (2.53, 79), (4.32, 78), (5, 74), (6, 71), (6.5, 72), (7, 74))); chords(4, ['G', 'D7'], how='pad', g=.32)
# through its eyes: something glints
chords(6, ['C', 'D'], how='pad choir', g=.55); chords(6, ['C', 'D'], how='arp', g=.5); rise(bar(6.9), bar(8), .7); bells(at('a3', 2.3), (91, 95, 98), .14)
# the acorn: a choir for a nut
crash(bar(8), .45); chords(8, ['G'], how='choir pad low', g=1.35, per=1.5); bells(bar(8), (79, 83, 86, 91, 95, 98, 103), .17, B / 2)
# want ... go
hits(9.5, ((0, 67), (.5, 67), (1, 68), (1.5, 68), (2, 69), (2.5, 69), (3, 70), (3.5, 70), (4, 71), (4.25, 71), (4.5, 72), (4.75, 73)), .5); trem(62, 9.5, 10.73, .22, 9); fill(10.75, 1, .8); GO = at('a5', 1.85); rise(bar(10), GO, .8)
# down the trunk, over the leaves, through the log
crash(bar(11), 1.1); beat(11, 13, 2); chords(11, ['G', 'C'], how='bass spic arp'); tune(11, 0, 8, how='lead mar', g=1.); fill(13, 1, .7)
crash(bar(13), .8); beat(13, 17, 3); chords(13, ['D', 'G', 'G', 'C'], how='bass drive spic arp horns', g=1.); tune(13, 8, 16, how='lead mar str', g=1.); tune(15, 0, 8, how='lead str horn', g=1.); fill(17, 1)
beat(17, 18.5, 1, .9); chords(17, ['Em', 'C'], how='bass drive spic', g=.8, per=.75); rise(bar(17.25), bar(18.5)); fill(18.5, 2, .9)
# the stream: three quick stones, then time stretches
crash(bar(18.5), .8); beat(18.5, 19.25, 2, .9); chords(18.5, ['G'], how='bass spic arp', per=.75, g=.95)
for w, m in zip(MK['splash'][:3], (79, 83, 86)): put('pluck', marimba(m), at('b5', w), 0, .7); put('pluck', marimba(m - 12), at('b5', w), 0, .5)
chords(19.4, ['C', 'D'], how='choir pad', g=1.15, per=.8); bells(at('b5', MK['splash'][3]), (84, 88, 91, 95, 98, 100), .16, .11); rise(bar(20.2), bar(21), 1.)
# up, and out along the branch
crash(bar(21), 1.); beat(21, 24.25, 3); chords(21, ['Em', 'D'], how='bass drive spic horns', per=.75, g=1.1); tune(21, 4, 10, how='str lead', g=1.); chords(22.5, ['C', 'D'], how='bass drive spic horns choir', per=.875, g=1.1); tune(22.5, 8, 15, how='str horn lead', g=1.05); rise(bar(22.75), bar(24.25), 1.4); fill(24.25, 3)
# the leap: the band stops, the air holds it up
crash(bar(24.25), 1.2); chords(24.25, ['C', 'G', 'D'], how='choir pad', g=1.3)
for m, b, w in ((83, 2, 0), (86, 2, 2), (88, 1.5, 4), (86, .5, 5.5), (83, 2, 6), (81, 1, 8), (86, 3, 9)): put('str', section(m, b * B, 2700, .1, .5, 21), bar(24.25, w), 0, .30); put('str', section(m - 12, b * B, 1800, .1, .5, 22), bar(24.25, w), .1, .18)
bells(bar(24.25), (79, 86, 91, 95, 88, 98, 103, 95, 91), .11, B); rise(bar(26.5), at('c4', MK['land']), .9)
# touch down
LAND = at('c4', MK['land']); crash(LAND, 1.); beat(27.5, 28.75, 3); chords(27.5, ['G'], how='bass drive spic horns arp', per=1.25, g=1.1); tune(27.5, 0, 5, how='lead mar str', g=1.05)
# something passes over
hits(28.75, ((0, 79), (.05, 67)), .8); chords(28.85, ['Em'], how='pad', g=.38, per=1.2); put('bass', bassy(28, BAR * 1.4), bar(28.75), 0, .30); trem(76, 29.3, 30.2, .16); [put('brass', brass(m, B * 1.6, .9, .4), at('d1', 1.22), p, .22) for m, p in ((40, 0), (52, -.2), (53, .2))]
# the stoop
crash(bar(30.25), .7); trem(64, 30.25, 31.72, .34, 14); trem(71, 30.25, 31.72, .28, 14); rise(bar(30.25), bar(31.75), 1.7); [put('brass', brass(m, B * 5.6, .35 + .2 * i, .1), bar(30.25), p, .16) for i, (m, p) in enumerate(((40, 0), (47, -.2), (52, .2)))]
for j in range(12): put('drum', drum(50 + 2 * j, .5, .9, j), bar(30.25) + 6 * B * (1 - (1 - j / 12) ** 1.6), 0, .22 + .035 * j)
# the hunt, E minor
crash(bar(31.75), 1.3); beat(31.75, 35.25, 3, 1.15); chords(31.75, ['Em', 'C'], how='bass drive spic horns', per=.5, g=1.2); chords(32.75, ['Em', 'C', 'Am', 'B7', 'B7'], how='bass drive spic horns choir', per=.5, g=1.25)
for m, b, w in ((76, 1.5, 0), (79, .5, 1.5), (83, 1, 2), (81, .5, 3), (79, .5, 3.5), (81, 1.5, 4), (84, .5, 5.5), (83, 1, 6), (79, 1, 7), (78, 1, 8), (81, 1, 9)): put('brass', brass(m - 12, b * B * .95, 1.3, .15), bar(32.75, w), .1, .36); put('str', section(m, b * B, 3600, .03, .15, 7), bar(32.75, w), -.1, .36); put('brass', brass(m - 24, b * B * .95, 1., .15), bar(32.75, w), -.2, .24)
for j in range(4): put('brass', brass(40 + (j % 2), B * .9, 1.4, .1), bar(31.75, j), 0, .36)
rise(bar(34), bar(35.25), 1.2); fill(35.25, 2)
# the grab: a heartbeat
crash(bar(35.25), 1.2); chords(35.25, ['Am'], how='choir pad low', g=1.2, per=1.1); trem(76, 35.4, 36.4, .22, 5)
for w in (.25, .47, .9, 1.12, 1.5): put('drum', drum(46, .5, .25, 9), at('d5', w), 0, .85)
GRAB = at('d5', MK['grab']); bells(GRAB, (86, 91, 95, 98, 103), .22, .035); put('drum', drum(60, .8, 1., 4), GRAB, 0, .6); [put('brass', brass(m, B * 1.0, 1.1, .3), GRAB, 0, .22) for m in (55, 62, 67, 71)]
# the fall: scales tumble down
crash(bar(36.75), .8); beat(36.75, 39.25, 2, .8); chords(36.75, ['C', 'G', 'F', 'D7'], how='bass drive spic', per=.625, g=.95)
DOWN = [91, 90, 88, 86, 84, 83, 81, 79, 78, 76, 74, 72, 71, 69, 67, 66, 64, 62, 60, 59]
for j, m in enumerate(DOWN): w = bar(36.75) + j * B / 2; put('str', section(m, B * .5, 3400, .02, .1, 5), w, -.3 + j * .03, .30); put('pluck', marimba(m + (12 if m < 76 else 0), .6), w, .3 - j * .03, .45); put('wind', flute(m + 12 if m < 84 else m, B * .45), w, 0, .13)
rise(bar(38), bar(39.25), 1.2)
# whump, and quiet
HIT = at('e3', MK['hit']); put('drum', sub(40, 3.2, 2.2), HIT, 0, 1.25); crash(HIT, 1.2); chords(39.6, ['C', 'G'], how='choir pad', g=.95, per=.9); bells(HIT + .35, (98, 95, 91, 88, 86, 83, 79, 76, 74, 71, 67), .12, .23)
# pop
POP = at('e4', MK['pop']); hits(41.5, ((.5, 55), (1, 56), (1.4, 57)), .5); bells(POP, (91, 95), .13, .04); put('pluck', pizz(79), POP, 0, .9); hits(42, ((.45, 74), (1.2, 71), (1.9, 67), (2.2, 66)), .55)
TA = at('e4', 1.95); [put('brass', brass(m, b, 1.15, .35), w, p, .30) for w, b, ch in ((TA - B / 2, B * .4, (55, 62, 67)), (TA, B * 2.6, (55, 62, 67, 71, 79))) for m, p in zip(ch, (-.3, .3, 0, .2, -.1))]; crash(TA, .8); bells(TA + .08, (91, 95, 98, 103, 107), .17, .05); tune(43.05, 0, 3, how='mar bell', g=.8)
# home, at dusk, a tone higher and at half the pace
chords(44, ['G', 'C', 'D'], up=2, how='pad arp', g=.62); [put('wind', flute(m + 2, b * B), bar(44, w), .1, .19) for m, b, w in ((74, 1, 0), (79, 1, 1), (83, 2, 2), (81, 1, 4), (79, 1, 5), (76, 2, 6), (79, 1.5, 8), (81, .5, 9.5), (78, 2, 10))]
bells(bar(44), (81, 88), .12, B * 2); rise(bar(46), bar(47), .5)
crash(bar(47), .6); chords(47, ['G', 'C'], up=2, how='pad choir low arp', g=1.05); chords(49, ['D7'], up=2, how='pad choir low arp', g=1.1, per=.5); tune(47, 0, 10, up=2, how='str horn', g=1.05); beat(47, 49, 1, .45); rise(bar(48.6), bar(49.5), .9); fill(49.5, 2, .8)
END = bar(49.5); crash(END, 1.2); [put('brass', brass(m, 2.0, 1.0, 1.2), END, .1 * (m % 3 - 1), .23) for m in (45, 57, 64, 69, 73)]; [put('choir', choir(m, 2.2, .1, 1.5), END, 0, .20) for m in (73, 76, 81, 85)]; [put('str', section(m, 2.2, 2600, .05, 1.5, 31), END, 0, .24) for m in (45, 57, 64, 69, 73, 81, 85)]; bells(END, (81, 85, 88, 93, 97, 100, 105), .19, .09)

# ---------------- feet, claws, leaves ----------------
def step(w, g, seed, pan, ground):                      # leaves crunch, bark scratches
    r = np.random.default_rng(seed); u = U(.15); c = {'leaf': 3400, 'bark': 1700, 'wood': 900}[ground]; grain = np.zeros(len(u))
    for q in r.uniform(0, .06, 9 if ground == 'leaf' else 4): grain += np.where(u > q, np.exp(-(u - q) / (.010 if ground == 'leaf' else .005)), 0) * r.uniform(.3, 1)
    put('foot', filt(noise(len(u), seed + 1) * grain, lambda f: band(f, c * r.uniform(.8, 1.25), .8) + .35 * band(f, c * 2.6, .6)) + np.sin(2 * np.pi * (150 if ground == 'wood' else 95) * u) * np.exp(-u / .022) * (.9 if ground != 'leaf' else .45), w, pan, g)
def run(shot, t0, t1, sOf, L, ground, g, pan=(0, 0)):          # the same bounds the picture runs: hind feet, then fore feet
    k = np.linspace(t0, t1, 4000); s = np.array([sOf(x) for x in k]) / L; n = 0
    for ph, a in ((.95, 1.), (.02, .7), (.57, .75), (.63, .6)):
        for j in range(int(s[0]) - 1, int(s[-1]) + 1):
            if s[0] <= j + ph <= s[-1]: w = float(np.interp(j + ph, s, k)); q = (w - t0) / (t1 - t0); step(at(shot, w), g * a, 700 + S[shot] + n * 3, pan[0] + (pan[1] - pan[0]) * q + (.15 if n % 2 else -.15), ground); n += 1
run('b1', 0, 3, lambda x: 60 * x + 36 * x * x, 62, 'bark', .62); run('b2', 0, 3, lambda x: 240 + 330 * x + 25 * x * x, 86, 'leaf', .75); run('b3', 0, 3, lambda x: 640 + 370 * x, 86, 'leaf', .80, (.4, -.2)); run('b4', 0, 2.25, lambda x: 1600 + 400 * x, 86, 'wood', .9)
run('c1', 0, 2.25, lambda x: 330 * x, 70, 'bark', .7, (-.3, 0)); run('c2', 0, 2.45, lambda x: 40 + 200 * x + 22 * x * x, 66, 'bark', .6); run('c4', .34, 2.25, lambda x: 16 + 235 * (x - .34) + 20 * (x - .34) ** 2, 66, 'bark', .6); run('d3', 0, 1.5, lambda x: 60 + 180 * x + 14 * x * x, 66, 'bark', .35); run('d4', 0, 3.75, lambda x: 60 + 180 * (.62 * x + .2) + 14 * (.62 * x + .2) ** 2, 66, 'bark', .6)

# ---------------- the wood ----------------
def chirp(w, f, g=.06, pan=0., n=3, d=.12):
    for i in range(n): u = U(d); put('air', np.sin(2 * np.pi * (f * u * (1 + .05 * i) + f * 1.6 * u * u)) * np.sin(np.pi * u / d) ** 2, w + i * d * 1.35, pan, g)
def birds(w0, w1, g, seed):
    q = np.random.default_rng(seed); w = w0
    while w < w1: chirp(w, q.uniform(2300, 4600), g * q.uniform(.4, 1), q.uniform(-.9, .9), q.integers(2, 6), q.uniform(.06, .14)); w += q.exponential(.42)
wind = lambda f, k: band(f, 420 + 160 * np.sin(k * .9), 1.1) + .25 * band(f, 3200, .9); leaves = lambda f, k: band(f, 4200, .8) + .4 * band(f, 900, 1.); rush = lambda f, k: band(f, 700, 1.) + .4 * band(f, 2600, .9)
bed('air', 0, at('a5'), wind, .11, 60, 1.2, .4, .7); bed('air', 0, at('a3'), leaves, .045, 59, 1., .6, 1.2); birds(.3, at('a2', 1), .075, 61); birds(at('a3'), at('a4'), .05, 62); birds(at('c1'), at('c3'), .025, 63)
def knock(w, n, g, pan):                                       # a woodpecker, somewhere
    for i in range(n): u = U(.06); put('air', (np.sin(2 * np.pi * 820 * u) + .6 * np.sin(2 * np.pi * 1370 * u)) * np.exp(-u / .008), w + i * .052, pan, g * (1 - .5 * i / n))
knock(1.7, 14, .22, .6); knock(4.7, 11, .14, -.6)
for w in (.98, 1.66): u = U(.09); put('fx', np.sin(2 * np.pi * (420 * u + 3600 * u * u)) * np.exp(-u / .03) * np.minimum(u / .003, 1), at('a2', w), 0, .32)          # an eyelid
for w in (.12, .55, 1.05): put('fx', whoosh(.22, 400, 1100, 70 + int(w * 9)), at('a3', w), 0, .30)
put('fx', whoosh(1.4, 300, 3800, 75, 1., .9), at('a3', 1.4), 0, .55); put('fx', harp(103, .8), at('a3', 2.62), .1, .35)
bed('air', at('a4'), at('a5'), lambda f, k: band(f, 5200, .5), .05, 77, .3, .3, 5)
def squeak(w, f, g, d=.09, pan=0., rise_=1.3): u = U(d); p = 2 * np.pi * np.cumsum(f * (1 + (rise_ - 1) * np.sin(np.pi * u / d))) / FS; put('fx', np.tanh(1.6 * np.sin(p) + .5 * np.sin(2 * p + .7)) * np.sin(np.pi * u / d) ** .7, w, pan, g)
squeak(at('a5', .42), 1150, .15, .16, 0, 1.7); [squeak(at('a5', 1.05 + i * .09), 900 + 60 * i, .11, .055) for i in range(6)]; [step(at('a5', w), .4, 90 + i, .1, 'bark') for i, w in enumerate((1.62, 1.7, 1.78, 1.85))]; put('fx', whoosh(.8, 300, 2600, 80), GO - .25, 0, 1.)
bed('fx', at('b1'), at('b2'), rush, .32, 81, .1, .1, 3)
for i in range(9): put('fx', whoosh(.24, 900, 3600, 300 + i, .8), at('b1', .7 + i * .25), (-1) ** i * .7, .30)
bed('fx', at('b2'), at('b4'), lambda f, k: leaves(f, k) + .5 * rush(f, k), .24, 82, .1, .1, 9)
for i in range(18): put('fx', whoosh(.26 + .1 * (i % 3), 1500, 5200 - 300 * (i % 5), 100 + i, .8), at('b2', .15 + i * .32), (-1) ** i * .75, .36)
bed('fx', at('b4', .55), at('b4', 1.45), lambda f, k: band(f, 210, .5) + .6 * band(f, 460, .3), .85, 83, .12, .12, 8); put('fx', whoosh(.5, 300, 1800, 84), at('b4', .3), 0, .8); put('fx', whoosh(.5, 500, 3200, 85), at('b4', 1.25), 0, .8)
def splash(w, g, seed, sec=2.6, slow=1.): put('fx', np.vstack([shaped(seed + c, lambda f, k: band(f, 380 + 1500 * np.exp(-k * 3 / slow), 1.3) + .6 * band(f, 5200, 1.) * np.exp(-k * 1.6 / slow), int(sec * FS)) * np.minimum(U(sec) / .012, 1) * np.exp(-U(sec) / (.30 * sec)) for c in (0, 1)]), w, 0, g)
def drips(w0, w1, n, g, seed):
    q = np.random.default_rng(seed)
    for w in np.sort(q.uniform(w0, w1, n)): u = U(.09); f = q.uniform(700, 2300); put('fx', np.sin(2 * np.pi * (f * u + f * 3.2 * u * u)) * np.exp(-u / .018) * np.minimum(u / .002, 1), w, q.uniform(-.9, .9), g * q.uniform(.3, 1))
stream = lambda f, k: band(f, 900, .9) + .6 * band(f, 2600, .9) + .4 * band(f, 330, .6); bed('air', at('b4', 1.6), at('c1', .3), stream, .30, 86, .7, .5, 6)
for i, w in enumerate(w for w in MK['splash'] if w >= 0):
    slow = 1. if i < 3 else 2.4; splash(at('b5', w), .75 if i < 3 else 1.25, 140 + i, 1.1 * slow, slow); put('fx', drum(74 - i * 3, .6, .5, 7), at('b5', w), 0, .5); drips(at('b5', w + .15), at('b5', w + .5 * slow), int(14 * slow), .14, 150 + i)
put('fx', whoosh(1.6, 900, 220, 87, 1., .3), at('b5', 1.3), 0, .7)
bed('fx', at('c1'), at('c3'), lambda f, k: rush(f, k) + .5 * leaves(f, k), .24, 88, .1, .1, 5); [put('fx', whoosh(.3, 1200, 4200, 320 + i, .8), at('c2', .1 + i * .3), (-1) ** i * .8, .34) for i in range(8)]
put('fx', whoosh(1.5, 1800, 160, 89, 1., .22), at('c3', -.12), 0, 1.4); bed('fx', at('c3', .3), at('c4', .1), lambda f, k: band(f, 380 + 90 * np.sin(k * 2), .9) + .12 * band(f, 5200, .7), .30, 90, 1., .3, 2)
for w in (.95, 1.17, 1.95, 2.17, 2.95, 3.17): put('drum', drum(44, .5, .15, 9), at('c3', w), 0, .8)                                # its own heart
def shower(w, g, seed, sec=1.6, lp=1.): put('fx', np.vstack([shaped(seed + c, lambda f, k: band(f, 4200, 1.) * np.exp(-k * 2 / sec) + .5 * band(f, 1100, 1.1) * np.exp(-k * 5 / sec), int(sec * FS)) * slowly(30, seed + 3 + c, .25, 1.4, U(sec)) * np.minimum(U(sec) / .008, 1) * np.clip((sec - U(sec)) / .3, 0, 1) for c in (0, 1)]), w, 0, g)
shower(LAND, 1.3, 91); put('fx', drum(80, .6, .8, 11), LAND, 0, .8)
# the hawk
def scream(w, g, sec=1.05, pan=(0, 0), f0=2900, seed=95):
    n = int(sec * FS); k = np.arange(n) / n; F = f0 * np.interp(k, [0, .08, .35, 1], [.80, 1.05, 1., .70]) * slowly(38, seed, .985, 1.015, np.arange(n) / FS); p = 2 * np.pi * np.cumsum(F) / FS; r = .55 + .45 * np.sin(2 * np.pi * 74 * np.arange(n) / FS)
    x = np.tanh(1.8 * (np.sin(p) + .45 * np.sin(2 * p) + .2 * np.sin(3 * p))) * r + .35 * filt(noise(n, seed), lambda f: band(f, 3000, .35)); x *= np.minimum(k / .04, 1) * (1 - k) ** .8; P = (np.linspace(*pan, n) + 1) * np.pi / 4; put('fx', np.vstack([x * np.cos(P), x * np.sin(P)]) * 1.4, w, 0, g)
put('fx', whoosh(1.5, 130, 340, 92, 1., .5), at('d1', .25), 0, 2.2); squeak(at('d1', .42), 800, .10, .08); scream(at('d1', 1.2), .34, 1.1, (.5, -.3))
put('fx', whoosh(2.35, 260, 3600, 93, .8, .93), at('d2', -.05), 0, 2.4); scream(at('d2', 1.35), .60, .85, (0, 0), 3000, 96); put('fx', drum(52, 1.2, 1.1, 12), at('d3'), 0, 1.)
def flap(w, g, seed, pan=0.): put('fx', whoosh(.26, 520, 150, seed, .9, .35), w, pan, g); put('fx', whoosh(.12, 2400, 1200, seed + 1, .8), w + .05, pan, g * .25)
bed('fx', at('d3'), at('d4'), lambda f, k: band(f, 520, .9) + .3 * band(f, 1900, .8), .46, 94, .05, .1, 5); [flap(at('d3', .1 + i * .32), .9, 400 + i * 2) for i in range(5)]; [flap(at('d4', .12 + i * .52), .8 + .16 * i, 420 + i * 2, .2) for i in range(7)]
bed('fx', at('d4'), at('d5'), lambda f, k: rush(f, k), .20, 98, .1, .1, 5); scream(at('d4', 2.2), .42, .8, (.3, .1), 2800, 97); [squeak(at('d4', w), 1000, .10, .06) for w in (.8, .92, 1.9, 3.1, 3.2)]
put('fx', whoosh(1.9, 700, 110, 99, 1., .35), at('d5', -.1), 0, 1.3); shower(at('d5', .05), .8, 101, 2.); [put('fx', tick(500 + i, 2600), at('d5', 1.3 + i * .05), .3, .5) for i in range(4)]; put('fx', drum(110, .3, .7, 3), GRAB, 0, .4)
# falling
bed('fx', at('e1'), at('e3', MK['hit']), lambda f, k: band(f, 420 * 2 ** (k * .55), 1.) + .35 * band(f, 2600, .9), .60, 102, .2, .02, 6); scream(at('e1', .1), .12, .8, (.2, .5), 2500, 98)
n = int(1.9 * FS); k = np.arange(n) / n; put('fx', np.sin(2 * np.pi * np.cumsum(1500 * 2 ** (-1.7 * k) * (1 + .02 * np.sin(2 * np.pi * 7 * k * 1.9))) / FS) * np.sin(np.pi * np.minimum(k * 6, .5)) * np.clip((1 - k) / .05, 0, 1), at('e2', .25), 0, .10); [squeak(at('e1', w), 1250, .13, .14, -.2, .7) for w in (.35, 1.1)]
shower(HIT, 3.0, 103, 3.3); put('fx', drum(38, 1.6, 1.3, 13), HIT, 0, 1.5); put('fx', whoosh(1.4, 1600, 200, 104, 1.1, .08), HIT, 0, 2.); bed('fx', HIT + .3, at('e4', .1), lambda f, k: band(f, 5200, .8) * np.exp(-k * .7), .30, 105, .4, .5, 12)
# out of the heap
bed('fx', at('e4', .12), POP, lambda f, k: band(f, 3600, .9) + .4 * band(f, 900, .8), .40, 106, .05, .03, 22); u = U(.12); put('fx', np.sin(2 * np.pi * (260 * u + 4200 * u * u)) * np.exp(-u / .035), POP, 0, .9); shower(POP, 1.0, 107, 1.); squeak(at('e4', 1.12), 1100, .10, .07); squeak(at('e4', 2.05), 1000, .16, .16, 0, 1.6); squeak(at('e4', 2.24), 1300, .16, .2, 0, 1.4)
bed('air', at('e4', .8), at('f1'), wind, .08, 108, .5, .5, .8); birds(at('e4', 1.4), at('f1'), .035, 109)
# dusk
def crickets(w0, w1, g, seed, f, pan, rate=2.6): n = int((w1 - w0) * FS); k = np.arange(n) / FS; put('air', np.sin(2 * np.pi * f * k) * np.clip(np.sin(2 * np.pi * 31 * k), 0, 1) ** 1.5 * (np.sin(2 * np.pi * rate * k + seed) > -.1) * fade(n, 1.5, .8), w0, pan, g)
crickets(at('f1'), T, .030, 1, 4300, -.6); crickets(at('f1', 1), T, .024, 2, 4750, .7, 2.1); bed('air', at('f1'), T, wind, .10, 110, .8, 1.2, .6)
for w, f, g in ((at('f2', 1.3), 392, .11), (at('f2', 1.75), 392, .07), (at('f2', 1.95), 370, .12), (at('f2', 5.9), 392, .10), (at('f2', 6.3), 370, .10)): u = U(.42); put('air', np.sin(2 * np.pi * f * u + .2 * np.sin(2 * np.pi * 6 * u)) * np.sin(np.pi * np.minimum(u / .42, 1)) ** 1.2, w, .5, g)          # an owl
for i, w in enumerate(np.arange(1.65, 3.3, .145)): put('foot', tick(600 + i, 2100 + 300 * (i % 3)), at('f1', w), .15, .34)                                             # nibbling
[squeak(at('f1', w), f, .10, .07, p, 1.5) for w, f, p in ((.55, 1700, -.3), (.8, 1950, .3), (.95, 1800, .3), (3.3, 1600, -.3))]; bed('fx', at('f1', .0), at('f1', 1.0), lambda f, k: band(f, 3600, .9), .08, 111, .2, .4, 14)
bells(at('f2', 2.4), (100, 105, 97, 109, 102, 105, 112), .045, .42)

# ---------------- mix ----------------
def hall(sec, bright, seed): n = int(sec * FS); u = np.arange(n) / FS; return np.vstack([filt(noise(n, seed + c) * np.exp(-u * 6.9 / sec) * np.minimum(u / .018, 1), lambda f: low(bright, 1)(f) * high(140, 2)(f)) for c in (0, 1)]) / np.sqrt(FS * sec / 14)
def conv(x, h): n = quick(x.shape[1] + h.shape[1]); return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:, :x.shape[1]]
R1, R2 = hall(2.6, 5200, 300).astype('f4'), hall(4.6, 2600, 310).astype('f4')
G = {'air': (1.7, .22, 0), 'fx': (1.05, .18, .10), 'foot': (.95, .12, .02), 'str': (1.45, .55, 0), 'spic': (1.15, .28, 0), 'brass': (.95, .40, 0), 'choir': (1.35, .8, 0), 'pluck': (1.3, .35, .15), 'bell': (.9, .3, .55), 'lead': (.85, .22, 0), 'wind': (1.0, .40, .1), 'bass': (.62, 0, 0), 'kick': (.48, 0, 0), 'drum': (.40, .08, 0), 'cym': (.6, .18, 0)}      # dry, room, big hall
GROUP = {'air': 'world', 'fx': 'world', 'foot': 'feet', 'kick': 'drums', 'drum': 'drums', 'cym': 'drums'}
pump = np.ones(N)
for w in KICKS: i = int(w * FS); u = U(.30); n = min(len(u), N - i); pump[i:i + n] = np.minimum(pump[i:i + n], 1 - .42 * (1 - sm(0, .28, u[:n])))      # the music leans back for each kick
mix = np.zeros((2, N)); ST = {}
for k, (d, r1, r2) in G.items():
    x = BUS.pop(k, None)
    if x is None: continue
    y = d * x + (r1 * conv(x, R1) if r1 else 0) + (r2 * conv(x, R2) if r2 else 0); y = y[:, :N]; n = GROUP.get(k, 'score'); y = y * (pump if n == 'score' else 1); ST[n] = ST.get(n, 0) + y; mix += y
print({k: round(float(20 * np.log10(np.sqrt((x ** 2).mean()))), 1) for k, x in ST.items()})
mix = np.vstack([filt(m, lambda q: high(28, 2)(q) * (1 + .45 / (1 + (2500 / np.maximum(q, 1)) ** 3))) for m in mix])   # a little air on top
def glue(x, thr, ratio, atk, rel):                        # gentle compressor on both channels together
    hop = 240; e = np.sqrt((x ** 2).mean(0)[:N // hop * hop].reshape(-1, hop).mean(1)) + 1e-9; g = np.zeros(len(e)); s = 0.
    for i, v in enumerate(20 * np.log10(e)): c = max(0, v - thr) * (1 - 1 / ratio); k = np.exp(-hop / FS / (atk if c > s else rel)); s = k * s + (1 - k) * c; g[i] = s
    return x * 10 ** (-np.interp(np.arange(N), np.arange(len(g)) * hop, g) / 20)
mix = mix / np.sqrt((mix ** 2).mean()) * .15; mix = glue(mix, -17, 2.0, .02, .25)
def limit(x, top=.80):                          # looks 5 ms ahead, so peaks are turned down and not cut off
    k = 240; p = np.abs(x).max(0); m = p.copy(); w = 1
    while w < k: m[:-w] = np.maximum(m[:-w], m[w:]); m[w:] = np.maximum(m[w:], m[:-w]); w *= 2
    g = np.minimum(1, top / np.maximum(m, 1e-9)); c = np.cumsum(np.pad(g, (k, k), 'edge')); return x * np.minimum((c[2 * k - 1:2 * k - 1 + N] - np.pad(c, (1, 0))[:N]) / (2 * k), top / np.maximum(p, 1e-9))
mix = limit(mix * float(os.environ.get('GAIN', 1.12))); mix[:, -int(.15 * FS):] *= np.linspace(1, 0, int(.15 * FS))
def save(name, x):
    y = (np.clip(x.T, -1, 1) * 8388607).astype('<i4'); raw = y.reshape(-1, 1).view('u1').reshape(-1, 4)[:, :3].tobytes(); w = wave.open(os.path.join(work, name), 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(FS); w.writeframes(raw); w.close()
save('sound.wav', mix); print('sound.wav', round(T, 2), 's, peak', round(float(np.abs(mix).max()), 3))
# loudness of each group ten times a second, for the page
db = lambda x: [round(float(v), 1) for v in np.maximum(-60, 10 * np.log10((x[:, :N // 4800 * 4800] ** 2).mean(0).reshape(-1, 4800).mean(1) + 1e-9))]
json.dump({'step': .1, 'all': db(mix), **{k: db(x) for k, x in ST.items()}}, open(os.path.join(work, 'levels.json'), 'w'))
if os.environ.get('STEMS'):
    for k, x in ST.items(): save(f'stem-{k}.wav', x / max(1e-9, np.abs(x).max()) * .7)
