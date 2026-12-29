"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/events.json (node src/render.mjs events WORKDIR), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   STEMS=1 also writes each group of sounds on its own (WORKDIR/stem-*.wav).
   144 beats a minute, the same grid the picture is cut to: one beat = 10 frames, one bar = 40 frames. D major, then E major for the sunset.
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; E = json.load(open(os.path.join(work, 'events.json'))); FS = 48000; FPS = E['fps']
S = {s['id']: s['start'] for s in E['shots']}; NF = sum(s['n'] for s in E['shots']); T = NF / FPS; N = int(T * FS); t = np.arange(N) / FS; MK = E['marks']; at = lambda s, k=0.: S[s] / FPS + k; two = lambda f: [f(0), f(1)]
B = 60 / 144; BAR = 4 * B; sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1)); U = lambda sec: np.arange(int(sec * FS)) / FS; hz = lambda m: 440 * 2 ** ((m - 69) / 12); bar = lambda k, b=0: k * BAR + b * B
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
TUNE = [(78, 1.5), (81, .5), (86, 2), (85, 1), (81, 1), (76, 2), (78, 1.5), (83, .5), (86, 1), (88, 1), (86, 1), (83, 1), (79, 1), (81, 1)]
CH = {'D': (50, 62, 66, 69), 'A': (45, 61, 64, 69), 'Bm': (47, 62, 66, 71), 'G': (43, 62, 67, 71), 'Em': (40, 64, 67, 71), 'F#m': (42, 61, 66, 69), 'A7': (45, 61, 67, 69), 'Gm': (43, 62, 67, 70)}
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
# dawn: a held chord, slow bells, then the first notes of the tune on a flute
chords(0, ['D'], how='pad', g=.75, per=2); chords(2, ['G', 'A'], how='pad', g=.75)
for k, m in ((.25, 86), (.75, 81), (1.25, 90), (2., 88), (2.6, 83), (3.1, 88), (3.6, 85)): put('bell', glass(m, 3.4), bar(k), np.sin(k * 5) * .5, .20)
chords(1, ['D', 'G', 'A'], how='arp', g=.55); tune(2, 0, 8, how='flute', g=.8)
# one eye open: tiptoe
for k, b, m in ((4, 0, 62), (4, 1, 66), (4, 1.5, 69), (4, 2.5, 74), (5, 0, 61), (5, 1, 64), (5, 1.5, 69), (5, 2.5, 73), (5, 3, 76)): put('pluck', pizz(m), bar(k, b), -.2, .60); put('pluck', pizz(m - 12), bar(k, b), .2, .42)
chords(4, ['D', 'A7'], how='pad', g=.35)
# shaking off the dust, then away
for j in range(24): put('bell', glass((74, 78, 81, 86, 90, 93)[j * 5 % 6] + (12 if j % 7 == 3 else 0), 1.6), bar(6) + j * B / 4, np.sin(j * 2.4), .035 + .05 * abs(np.sin(j)))
chords(6, ['G'], how='choir pad', g=.9); chords(7, ['A'], how='pad', g=.9); GO = at('a4', MK['takeoff']); rise(bar(7), GO); fill(8, 2, .8); crash(GO, .8)
beat(8, 9, 1, .8); chords(8, ['A'], how='bass spic', g=.9)
# through the grass
crash(bar(9)); beat(9, 13, 2); chords(9, ['D', 'A', 'Bm', 'G'], how='bass spic arp'); tune(9, how='lead mar', g=.95); fill(13, 1, .7)
# the dandelion, very slowly
crash(bar(13), .5); chords(13, ['Em', 'G'], how='choir pad low', g=1.05); PUFF = at('a6', .55)
for j in range(20): put('bell', glass((76, 79, 83, 86, 88, 91, 95)[j * 3 % 7], 2.4), PUFF + j * .115 + .03 * np.sin(j * 7), np.sin(j * 1.9) * .8, .15 * np.exp(-j * .07))
# low over the pond
beat(15, 17, 2, .8); chords(15, ['D', 'A'], how='bass arp pad', g=.95); tune(15, 0, 8, how='mar flute', g=.6); rise(bar(16), bar(17), .8)
# the trout
crash(bar(17), 1.3); chords(17, ['Bm'], how='choir horns low pad', g=1.3); chords(18, ['G'], how='choir horns low pad', g=1.2); chords(19, ['A'], how='choir pad low', g=1., per=.5)
for m, b, w in ((66, 2, 0), (71, 2, 2), (74, 3, 4), (73, 1, 7)): put('brass', brass(m, b * B, 1.3), bar(17, w), 0, .34)
rise(bar(18.5), bar(19.5)); fill(19.5, 2)
# up, and there is the town
crash(bar(19.5), .8); beat(19.5, 21.5, 2); chords(19.5, ['G', 'A'], how='bass spic pad horns'); tune(19.5, 8, 16, how='str horn', g=1.); fill(21.5, 2); crash(bar(21.5), 1.1); chords(21.5, ['D'], how='horns choir spic pad low', g=1.25); beat(21.5, 22.5, 3)
# the streets
crash(bar(22.5)); beat(22.5, 28.5, 3, 1.15); chords(22.5, ['Bm', 'G', 'D', 'A', 'Bm', 'G'], how='bass drive spic horns', g=1.2); tune(22.5, 8, 16, how='lead str horn', g=1.05); tune(24.5, 0, 8, how='lead str horn', g=1.05); tune(26.5, 8, 16, how='lead str horn', up=0, g=1.05); fill(25.5, 1); rise(bar(27.5), bar(28.5)); fill(28.5, 2)
# the puddle: everything holds its breath
crash(bar(28.5), 1.4); chords(28.5, ['Em', 'A7'], how='choir pad low', g=1.2)
for m, b, w in ((83, 3, 0), (81, 1, 3), (79, 2, 4), (76, 2, 6)): put('str', section(m, b * B, 2600, .1, .5, 21), bar(28.5, w), 0, .32)
# coffee: a squeezebox and two fingers on the strings
for i, c in enumerate(['D', 'A']):
    r, *v = CH[c]
    for q in range(4): put('pluck', pizz(r if q % 2 == 0 else r - 5), bar(30.5 + i, q), 0, .75); [put('wind', musette(x, B * .28), bar(30.5 + i, q + .5), .3, .30) for x in v]
p = 0
for m, b in ((81, .5), (83, .5), (81, .5), (78, .5), (86, 1), (81, 1), (79, .5), (81, .5), (79, .5), (76, .5), (85, 1), (88, 1)): put('wind', musette(m, b * B * .9), bar(30.5, p), -.15, .36); p += b
beat(30.5, 32.5, 1, .45); fill(32.5, 1, .5)
# bubbles
crash(bar(32.5), .5); chords(32.5, ['D', 'A', 'G'], how='arp pad choir low', g=1.); tune(32.5, 0, 12, how='bell mar', g=.95); beat(33.5, 35.5, 1, .55)
for w, c in zip(MK['pops'], ((86, 90, 93), (88, 93, 97), (91, 95, 98))): [put('bell', glass(m, 2.4), at('b6', w) + j * .045, (j - 1) * .5, .26) for j, m in enumerate(c)]
# the fountain
crash(bar(35.5), .9); beat(35.5, 38.5, 2); chords(35.5, ['Bm', 'G', 'A'], how='bass spic arp pad horns'); tune(35.5, 8, 16, how='str lead flute', g=1.05); tune(37.5, 4, 8, how='str lead horn', g=1.05); fill(38.5, 1)
# straight up, into a new key
beat(38.5, 39.5, 3); chords(38.5, ['G', 'A'], how='spic pad choir horns', g=1.1); [put('str', section(m, B * .5, 3600, .03, .1, 5), bar(38.5, j * .5), 0, .15 + .02 * j) for j, m in enumerate((67, 69, 71, 74, 76, 79, 81, 83, 81, 83, 85, 88, 85, 88, 91, 95))]; rise(bar(38.5), bar(40.5), 1.5); fill(40.5, 4)
# sunset, E major
crash(bar(40.5), 1.3); beat(40.5, 43.5, 3, .95); chords(40.5, ['D', 'A', 'Bm'], up=2, how='bass drive spic pad choir horns', g=1.05); tune(40.5, 0, 12, up=2, how='str horn lead', g=1.12); LAND = at('c2', MK['land']); chords(43.5, ['G'], up=2, how='pad choir', g=1., per=.7); rise(bar(43.5), LAND, .5)
put('drum', drum(58, 1.2, .8, 6), LAND, 0, .8); put('drum', sub(44, 1.8), LAND, 0, .5); [put('bell', glass(m, 3.2), LAND + j * .06, np.sin(j * 2), .20) for j, m in enumerate((80, 83, 88, 92, 95))]
chords(44.25, ['D'], up=2, how='pad', g=.6, per=1.25)
# face to face
chords(45.5, ['G', 'A'], up=2, how='pad arp', g=.5); [put('wind', flute(m, b * B), bar(45.5, w), 0, .15) for m, b, w in ((80, 1.5, 0), (83, .5, 1.5), (88, 2, 2), (87, 1, 4), (83, 1, 5), (90, 2, 6))]
# the whole roof, the whole town
rise(bar(46.7), bar(47.5), .7); crash(bar(47.5), .8); chords(47.5, ['D', 'A', 'Bm'], up=2, how='pad choir spic low horns', g=1.); tune(47.5, 0, 10, up=2, how='str horn', g=1.05); beat(48.5, 50, 1, .7); fill(50, 3)
END = bar(50); crash(END, 1.3); [put('brass', brass(m, 2.2, 1.0, 1.2), END, .1 * (m % 3 - 1), .24) for m in (52, 59, 64, 68, 71, 76)]; [put('choir', choir(m, 2.4, .1, 1.8), END, 0, .20) for m in (76, 80, 83, 88)]; [put('str', section(m, 2.4, 2600, .05, 1.6, 31), END, 0, .24) for m in (40, 52, 64, 71, 76, 80, 88)]; [put('bell', glass(m, 4), END + j * .09, np.sin(j * 3) * .6, .20) for j, m in enumerate((76, 80, 83, 88, 92, 95, 100))]

# ---------------- the bee ----------------
def buzz(s, k0, k1, g, f, pan=(0, 0), a=.08, r=.12, seed=1, near=1., bus='bee'):       # f: [[second, Hz]...]; the wings, a breath of air, a slow flutter
    w0, w1 = at(s, k0), at(s, k1); n = int((w1 - w0) * FS); k = np.arange(n) / FS; F = np.interp(k + k0, [q[0] for q in f], [q[1] for q in f]) * slowly(9, seed, .975, 1.025, k); p = np.cumsum(F) / FS
    x = np.tanh(1.3 * (.8 * np.sin(2 * np.pi * p) + .55 * (((p * 2) % 1) * 2 - 1) + .35 * (((p + .3) % 1) * 2 - 1))) * (.72 + .28 * np.sin(2 * np.pi * p * .5)); x = filt(x, lambda q: low(1500 + 1500 * near, 1)(q) * high(150, 1)(q) * (1 + .8 * band(q, 480, .5))) + .10 * filt(noise(n, seed), lambda q: band(q, 1900, .9)) * (1 + np.sin(2 * np.pi * p)); x *= fade(n, a, r) * slowly(3.2, seed + 1, .7, 1.1, k); P = np.linspace(pan[0], pan[1], n); q = (np.clip(P, -1, 1) + 1) * np.pi / 4; put(bus, np.vstack([x * np.cos(q), x * np.sin(q)]) * 1.414, w0, 0, g)
buzz('a3', .35, 1.9, .20, [[.3, 96], [1, 124], [1.9, 88]], (-.2, .3)); buzz('a4', .22, 2.5, .50, [[.2, 120], [.8, 205], [.95, 262], [1.6, 236], [2.5, 220]], (-.1, .5))
buzz('a5', 0, 6.67, .34, [[0, 226], [1, 240], [2, 224], [3.2, 248], [4.6, 226], [6.6, 246]], (0, .1)); buzz('a6', 0, 1.0, .40, [[0, 240], [.55, 205], [1., 62]], (-.8, .1), r=.4); buzz('a6', .7, 3.33, .30, [[.7, 58], [2.5, 60], [3.3, 170]], (.1, .8), a=.4, near=.2); buzz('a7', 0, 3.33, .40, [[0, 236], [1.6, 228], [3.3, 240]], (.3, -.2))
buzz('a8', 0, 4.1, .24, [[0, 200], [.4, 74], [3.2, 78], [4.1, 230]], (.2, .5), near=.3); buzz('b1', 0, 5, .30, [[0, 230], [2, 256], [5, 240]], (.1, 0)); buzz('b2', 0, 5, .34, [[0, 216], [2.3, 272], [3.4, 246], [5, 232]], (.1, -.1)); buzz('b3', 0, 5, .36, [[0, 238], [2.5, 246], [3.6, 262], [5, 238]], (0, -.2))
buzz('b4', 0, 3.33, .32, [[0, 240], [.5, 84], [2.7, 80], [3.3, 200]], (0, 0), near=.4); buzz('b5', 0, 3.33, .42, [[0, 234], [1.3, 246], [2.4, 230], [3.3, 250]], (0, .1)); buzz('b6', 0, 5, .28, [[0, 228], [2.5, 240], [5, 226]], (.1, -.1)); buzz('b7', 0, 5, .32, [[0, 236], [3, 250], [5, 222]], (0, -.3)); buzz('b8', 0, 3.2, .36, [[0, 236], [3.2, 330]], (0, 0), r=.8)
buzz('c1', 0, 5, .30, [[0, 280], [.8, 250], [5, 238]], (.1, 0), a=.5); buzz('c2', 0, 1.75, .50, [[0, 244], [1.05, 226], [1.2, 180], [1.75, 90]], (.6, 0), r=.4); buzz('c3', 1.45, 2.0, .14, [[1.4, 150], [1.7, 190], [2., 120]], (0, 0)); [buzz(s, a, b, g, [[a, f], [b, f * 1.05]], (p, -p), a=1, r=1, seed=40 + i, near=.2) for i, (s, a, b, g, f, p) in enumerate((('c1', .5, 5, .10, 212, .7), ('c1', 1, 5, .08, 251, -.6), ('c4', .5, 6.5, .10, 208, .8), ('c4', 1, 6.8, .10, 244, -.8), ('c4', 2, 7, .08, 228, .3)))]
buzz('c4', 7.35, 8.05, .34, [[7.3, 215], [7.7, 262], [8.05, 190]], (-1, 1), a=.3, r=.35)                                             # and one last pass across the dark

# ---------------- the world ----------------
def chirp(w, f, g=.06, pan=0., n=3, d=.12):
    for i in range(n): u = U(d); put('air', np.sin(2 * np.pi * (f * u * (1 + .05 * i) + f * 1.6 * u * u)) * np.sin(np.pi * u / d) ** 2, w + i * d * 1.35, pan, g)
def birds(w0, w1, g, seed):
    q = np.random.default_rng(seed); w = w0
    while w < w1: chirp(w, q.uniform(2300, 4600), g * q.uniform(.4, 1), q.uniform(-.9, .9), q.integers(2, 6), q.uniform(.06, .14)); w += q.exponential(.42)
wind = lambda f, k: band(f, 420 + 160 * np.sin(k * .9), 1.1) + .25 * band(f, 3200, .9); leaves = lambda f, k: band(f, 4200, .8) + .4 * band(f, 900, 1.)
A0, A9 = 0., at('b2'); bed('air', A0, at('a5'), wind, .10, 60, 1.2, .4, .7); birds(.4, at('a3'), .075, 61); birds(at('a5', 3), at('a8'), .03, 62); birds(at('b1'), at('b2'), .03, 63)
put('air', harp(98, .5) + 0, 1.38, .3, .10); u = U(.12); put('fx', np.sin(2 * np.pi * (1900 * u - 5200 * u * u)) * np.exp(-u / .03), 1.42, .3, .22)                          # the drop lets go
for k in (.62, 1.5, 1.74, 2.05): put('fx', tick(int(k * 90), 2400), at('a2', k), .1, .30)                                                                          # tiny feet
bed('fx', at('a3', .1), at('a3', 2.0), lambda f, k: band(f, 5200, .8) + .3 * band(f, 1500, .8), .22, 64, .25, .6, 26); put('fx', whoosh(1.1, 300, 2400, 65), GO - .35, 0, .8)
bed('fx', at('a5'), at('a6'), leaves, .30, 66, .1, .1, 9)
for i in range(22): w = at('a5', .15 + i * .29); put('fx', whoosh(.26 + .1 * (i % 3), 1500, 5200 - 300 * (i % 5), 100 + i, .8), w, (-1) ** i * .75, .42)                       # blades going by
put('fx', whoosh(.9, 2600, 500, 130), PUFF - .30, -.2, 1.6); put('fx', drum(70, .8, .3, 9), PUFF, 0, .5); bed('fx', PUFF, at('a7'), lambda f, k: band(f, 6500, .7) * np.exp(-k * .9) + .3 * band(f, 900, 1.) * np.exp(-k * 2), .75, 131, .02, .4, 14)
bed('fx', at('a7'), at('a8'), lambda f, k: band(f, 520, .9) + .4 * band(f, 2300, .9), .24, 132, .15, .1, 7)
def splash(w, g, seed, sec=2.6, slow=1.): put('fx', np.vstack([shaped(seed + c, lambda f, k: band(f, 380 + 1500 * np.exp(-k * 3 / slow), 1.3) + .6 * band(f, 5200, 1.) * np.exp(-k * 1.6 / slow), int(sec * FS)) * np.minimum(U(sec) / .012, 1) * np.exp(-U(sec) / (.30 * sec)) for c in (0, 1)]), w, 0, g)
def drips(w0, w1, n, g, seed):
    q = np.random.default_rng(seed)
    for w in np.sort(q.uniform(w0, w1, n)): u = U(.09); f = q.uniform(700, 2300); put('fx', np.sin(2 * np.pi * (f * u + f * 3.2 * u * u)) * np.exp(-u / .018) * np.minimum(u / .002, 1), w, q.uniform(-.9, .9), g * q.uniform(.3, 1))
splash(at('a8', .02), 1.5, 140, 3.4, 1.6); put('fx', drum(48, 1.4, .8, 7), at('a8', .03), 0, 1.); drips(at('a8', .7), at('a8', 4.1), 90, .16, 141); splash(at('a8', 3.42), .9, 145, 2.2, 1.6); put('fx', drum(54, 1.0, .7, 9), at('a8', 3.44), .1, .6); put('fx', whoosh(1.1, 260, 900, 142), at('a8', .15), .1, .6)
put('fx', whoosh(3.0, 200, 1300, 143, 1., .7), at('b1', .3), 0, .55)
# the town: rumble of streets, a dive, cars
bed('air', at('b1', 3), at('b8', 3), lambda f, k: band(f, 130, 1.1) + .16 * band(f, 700, 1.), .22, 150, 1.5, .6, 1.2); put('fx', whoosh(3.4, 240, 2600, 151, 1., .72), at('b2', .05), 0, 1.0); [put('fx', whoosh(.5, 900, 2600, 152 + i), at('b2', 2.5 + i * .42), (-1) ** i * .8, .45) for i in range(6)]
def engine(w0, w1, g, f0, f1, pan, seed, a=.5, r=.5): n = int((w1 - w0) * FS); k = np.arange(n) / n; F = f0 + (f1 - f0) * sm(.3, .7, k); p = np.cumsum(F) / FS; x = np.tanh(1.3 * filt(sum(((p * h) % 1 - .5) * v for h, v in ((1, 1.), (2, .6), (.5, .7))), lambda q: band(q, 150, 1.) + .4 * band(q, 520, .9))) + .5 * filt(noise(n, seed), lambda q: band(q, 900, 1.1)); e = np.sin(np.pi * k) ** 1.6 if a is None else fade(n, a, r); q = (np.clip(np.linspace(pan[0], pan[1], n), -1, 1) + 1) * np.pi / 4; put('fx', np.vstack([x * np.cos(q), x * np.sin(q)]) * 1.4 * e, w0, 0, g)
engine(at('b3', 1.2), at('b3', 4.6), .75, 74, 66, (-.4, -.2), 160, None); bed('fx', at('b3', 2.5), at('b3', 3.6), lambda f, k: band(f, 160, .8) + .3 * band(f, 1100, .8), .7, 161, .18, .15); engine(at('b2', 2.2), at('b2', 4.8), .35, 82, 68, (.7, -.8), 162, None); put('fx', whoosh(.5, 500, 3000, 163), at('b3', 3.45), 0, .8)
for w, p in ((at('b3', .7), .5), (at('b3', 1.05), .5)): u = U(.24); put('fx', filt(np.sign(np.sin(2 * np.pi * 415 * u)) + np.sign(np.sin(2 * np.pi * 523 * u)), low(1500, 2)) * fade(len(u), .01, .04), w, p, .07)                       # a horn, twice
bell = lambda w, f, g, p: put('fx', sum(np.sin(2 * np.pi * f * h * (u := U(1.6)) * 1) * np.exp(-u * (2 + h)) for h in (1, 2.7, 5.2)) * .4, w, p, g); [bell(at('b3', 4.1 + i * .19), 1250, .13, .5) for i in range(2)]                  # the tram
engine(at('b4', -.1), at('b4', 1.6), .8, 92, 44, (-.3, .3), 165, .05, .9); splash(at('b4', .42), 1.7, 166, 3.6, 2.); put('fx', drum(44, 1.6, .8, 8), at('b4', .45), 0, 1.); drips(at('b4', 1.3), at('b4', 3.3), 70, .14, 167)
def murmur(w0, w1, g, seed): [put('air', filt(noise(int((w1 - w0) * FS), seed + i), lambda q, c=c: band(q, c, .22) + .5 * band(q, c * 2.6, .2)) * slowly(5.5, seed + 9 + i, 0, 1, U(w1 - w0)) ** 2 * fade(int((w1 - w0) * FS), .2, .3), w0, p, g) for i, (c, p) in enumerate(((210, -.6), (330, .5), (260, .1), (420, -.3)))]
murmur(at('b5'), at('b6'), .20, 170); q = np.random.default_rng(171)
for w in np.sort(q.uniform(at('b5', .1), at('b5', 3.2), 11)): put('fx', glass(q.integers(98, 110), .5), w, q.uniform(-.8, .8), .07)                                                                       # cups and spoons
for i, w in enumerate(MK['pops']): u = U(.07); put('fx', np.sin(2 * np.pi * (900 * u + 9000 * u * u)) * np.exp(-u / .014) + .8 * filt(noise(len(u), 180 + i), lambda f: band(f, 4200, .8)) * np.exp(-u / .008), at('b6', w), .1, .75)
FN = lambda f, k: band(f, 1500, 1.2) + .7 * band(f, 5200, 1.) + .5 * band(f, 420, .9); bed('fx', at('b6', 2), at('b7'), FN, .14, 185, 2.6, .05, 6); bed('fx', at('b7'), at('b8'), FN, .46, 186, .1, .25, 5); [put('fx', whoosh(.55, 1200, 4200, 187 + i), at('b7', .5 + i * .62), (-1) ** i * .7, .6) for i in range(7)]
put('fx', whoosh(3.2, 300, 4200, 195, 1., .9), at('b8', .1), 0, 1.0); bed('air', at('c1'), at('c4', 7), wind, .11, 196, .6, 2., .6); birds(at('c1', 1), at('c1', 4.5), .022, 197); birds(at('c3'), at('c4', 5), .018, 198)
put('fx', whoosh(.9, 1800, 400, 199), LAND - .1, 0, .6); bed('fx', LAND, at('c2', 3.3), lambda f, k: band(f, 6200, .8) * np.exp(-k * 1.2), .22, 200, .02, .3, 14); [put('fx', tick(int(k * 71), 1900), at('c3', k), 0, .22) for k in (.55, .8, 1.5)]
for i in range(3): put('air', sum(np.sin(2 * np.pi * 262 * h * (u := U(4.5))) * np.exp(-u * (.7 + .5 * h)) * v for h, v in ((.5, .7), (1, 1.), (1.19, .5), (2, .5), (2.66, .3))) * np.minimum(u / .004, 1), at('c4', 1.2 + i * 1.67), -.5, .035)          # church bells, far off

# ---------------- mix ----------------
def hall(sec, bright, seed): n = int(sec * FS); u = np.arange(n) / FS; return np.vstack([filt(noise(n, seed + c) * np.exp(-u * 6.9 / sec) * np.minimum(u / .018, 1), lambda f: low(bright, 1)(f) * high(140, 2)(f)) for c in (0, 1)]) / np.sqrt(FS * sec / 14)
def conv(x, h): n = quick(x.shape[1] + h.shape[1]); return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:, :x.shape[1]]
R1, R2 = hall(2.6, 5200, 300).astype('f4'), hall(4.6, 2600, 310).astype('f4')
G = {'air': (1.7, .22, 0), 'fx': (1.05, .18, .10), 'bee': (.46, .05, .02), 'str': (1.45, .55, 0), 'spic': (1.15, .28, 0), 'brass': (.95, .40, 0), 'choir': (1.35, .8, 0), 'pluck': (1.3, .35, .15), 'bell': (.9, .3, .55), 'lead': (.85, .22, 0), 'wind': (1.0, .40, .1), 'bass': (.62, 0, 0), 'kick': (.48, 0, 0), 'drum': (.40, .08, 0), 'cym': (.6, .18, 0)}      # dry, room, big hall
GROUP = {'air': 'world', 'fx': 'world', 'bee': 'bee', 'kick': 'drums', 'drum': 'drums', 'cym': 'drums'}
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
