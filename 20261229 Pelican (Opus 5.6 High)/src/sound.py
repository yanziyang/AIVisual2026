"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/events.json (node src/render.mjs events WORKDIR), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   STEMS=1 also writes each group of sounds on its own (WORKDIR/stem-*.wav).
   144 beats a minute, the grid the picture is cut to: one beat = 10 frames, one bar = 40 frames. The wings open on bar 32.
   The instruments and the mixing desk come from sound.py of the film Acorn Fever; the tunes, the voices and every effect are new.
"""
import sys, json, wave, os, subprocess, time
CLOCK = time.time()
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
def whistle(m, sec): u = U(sec + .1); f = hz(m); p = 2 * np.pi * np.cumsum(f * (1 - .06 * np.exp(-u / .03)) * (1 + .007 * np.sin(2 * np.pi * 5.6 * u) * np.minimum(u / .2, 1))) / FS; return (np.sin(p) + .05 * np.sin(2 * p) + .10 * filt(noise(len(u), m), lambda q: band(q, f, .12))) * np.minimum(u / .03, 1) * np.clip((sec + .1 - u) / .1, 0, 1)
def mandolin(m, sec=.6): u = U(sec); f = hz(m); return sum(np.sin(2 * np.pi * f * 2 ** (d / 1200) * h * (1 + .00012 * h * h) * u + d) * np.exp(-u * (5 + 2.2 * h)) * abs(np.sin(np.pi * h * .13)) / h ** .7 for h in range(1, 13) for d in (-5, 5)) * np.minimum(u / .0012, 1) * .42
def kick(): u = U(.42); return np.tanh(2.2 * np.sin(2 * np.pi * (48 * u + 5.2 * (1 - np.exp(-u / .028)))) * np.exp(-u / .13)) + .3 * filt(noise(len(u), 8), lambda f: band(f, 3500, .8)) * np.exp(-u / .004)
def clap(): u = U(.35); x = filt(noise(len(u), 9), lambda f: band(f, 1700, .9)); return x * (sum(np.where(u > d, np.exp(-(u - d) / .010), 0) for d in (0, .011, .023)) * .7 + np.where(u > .03, np.exp(-(u - .03) / .075), 0)) * 1.1
def hat(k=0, op=.03): u = U(.22); return filt(noise(len(u), 20 + k % 5), lambda f: high(7500, 3)(f)) * np.exp(-u / op) * .7
def cymbal(sec=3.2, rev=False): u = U(sec); x = np.vstack([filt(noise(len(u), 30 + c), lambda f: high(3800, 2)(f) * (1 + band(f, 6200, .4))) * np.exp(-u / (sec * .27)) for c in (0, 1)]); return x[:, ::-1] if rev else x
def bed(bus, w0, w1, shape, g, seed, a=.15, r=.15, wob=None):                        # a stretch of coloured, moving noise in stereo
    n = int((w1 - w0) * FS); k = np.arange(n) / FS; put(bus, np.vstack([shaped(seed + c, shape, n) * fade(n, a, r) * (slowly(wob, seed + 5 + c, .35, 1.3, k) if wob else 1) for c in (0, 1)]), w0, 0, g)

# ---------------- the score: D major, 144 beats a minute, one bar = 40 frames ----------------
RIDE = [(69, .5), (74, .5), (78, .75), (76, .25), (74, .5), (76, .5), (78, 1), (71, .5), (74, .5), (79, .75), (78, .25), (76, .5), (74, .5), (71, 1), (73, .5), (76, .5), (81, .75), (79, .25), (78, .5), (76, .5), (73, 1), (78, .5), (76, .5), (74, 1), (69, .5), (71, .5), (74, 1)]      # over D G A D
SOAR = [(78, 1.5), (81, .5), (86, 2), (85, 1), (81, 1), (76, 2), (78, 1.5), (83, .5), (86, 1), (88, 1), (90, 1.5), (88, .5), (86, 1), (83, 1)]                                                                      # over D A Bm G
DASH = [(78, .75), (78, .25), (79, .5), (78, .5), (74, .5), (71, .5), (74, 1), (79, .75), (79, .25), (81, .5), (79, .5), (74, .5), (71, .5), (74, 1), (76, .5), (79, .5), (83, 1), (81, .5), (79, .5), (76, 1), (78, 1), (82, 1), (85, 1), (82, 1)]                                        # over Bm G Em F#
CH = {'D': (38, 62, 66, 69), 'G': (43, 62, 67, 71), 'A': (45, 61, 64, 69), 'Bm': (47, 62, 66, 71), 'Em': (40, 64, 67, 71), 'F#': (42, 61, 66, 70), 'A7': (45, 61, 67, 69), 'Gm': (43, 62, 67, 70), 'F#m': (42, 61, 66, 69), 'Bb': (46, 62, 65, 70), 'C': (48, 60, 64, 67), 'E': (40, 64, 68, 71)}
def tune(k0, T_=RIDE, n0=0., n1=16., up=0, how='lead', g=1., bright=1.):
    p = 0.
    for m, b in T_:
        if n0 <= p < n1:
            w = bar(k0, p - n0); m2 = m + up
            if 'lead' in how: put('lead', lead(m2, b * B * .95, bright), w, 0, .34 * g)
            if 'str' in how: put('str', section(m2, b * B, 3400, .05, .22, 3), w, -.15, .34 * g); put('str', section(m2 - 12, b * B, 2600, .05, .22, 4), w, .15, .26 * g)
            if 'horn' in how: put('brass', brass(m2 - 12, b * B * .96, 1.1, .2), w, .12, .30 * g); put('brass', brass(m2 - 24, b * B * .96, .8, .2), w, -.2, .20 * g)
            if 'bell' in how: put('bell', glass(m2 + 12 if m2 < 84 else m2, 2.2), w, .2, .20 * g)
            if 'mar' in how: put('pluck', marimba(m2, .8), w, -.1, .5 * g)
            if 'whis' in how: put('wind', whistle(m2 + 12, b * B * .92), w, .08, .22 * g)
            if 'mus' in how: put('wind', musette(m2, b * B * .9), w, -.2, .30 * g)
            if 'mand' in how:
                for j in range(max(1, int(b * 4))): put('pluck', mandolin(m2), w + j * B / 4, .35, (.34 if j == 0 else .20) * g)
            if 'flute' in how: put('wind', flute(m2, b * B), w, .1, .24 * g)
        p += b
def oompah(k0, seq, g=1., per=1.):                         # the little street band: bass on the beat, chords off it
    for i, c in enumerate(seq):
        r, *v = CH[c]
        for j in range(int(4 * per)):
            w = bar(k0 + i * per, j); put('bass', bassy((r if j % 2 == 0 else r - 5) - (12 if r > 45 else 0), B * .55), w, 0, .42 * g)
            for q in v: put('pluck', mandolin(q + 12, .28), w + B / 2, -.3, .15 * g); put('wind', musette(q, B * .28), w + B / 2, .25, .10 * g)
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
# the music, the coast and the bird are made side by side in three processes; the first process then mixes them
SNAP, LIP, OPEN, LAND, GULP = at('c3', MK['snap']), at('e1', MK['lip']), at('f1', MK['open']), at('g1', MK['land'][0]), at('g3', MK['gulp'])
PART = sys.argv[2] if len(sys.argv) > 2 else ''
if not PART:
    kids = [subprocess.Popen([sys.executable, os.path.abspath(__file__), work, k]) for k in ('one', 'two', 'fx')]
    if any([k.wait() for k in kids]): sys.exit('a part failed')
if PART == 'one':
    # morning: the coast wakes
    chords(0, ['D', 'G'], how='pad', g=.75); chords(2, ['A7'], how='pad', g=.8); chords(0, ['D', 'G', 'A'], how='arp', g=.55); tune(1, RIDE, 0, 8, how='whis', g=.7)
    for k, m in ((.0, 86), (.5, 93), (1.3, 90), (2.1, 88), (2.6, 85)): put('bell', glass(m, 3.2), bar(k), np.sin(k * 5) * .6, .16)
    # a foot, an eye, a fish: only plucked strings
    hits(3, ((0, 62), (1, 66), (2.28, 50), (2.5, 74), (4, 69), (5, 66)), .75); chords(3, ['D'], how='pad', g=.3, per=1.5)
    hits(4.5, ((0, 62), (.5, 64), (1, 66), (2, 69), (2.5, 71), (3.4, 74), (5, 78), (5.5, 78), (6, 79), (6.6, 81), (7, 73)), .7); tune(4.5, RIDE, 0, 3, how='mus', g=.5); put('bell', glass(93, 2), at('a3', 1.4), .3, .2)
    # off we go
    oompah(6.5, ['D', 'A'], .6, .75); hits(6.5, ((0, 74), (1.5, 76), (3, 78), (4, 79), (5, 81)), .45); fill(8, 1, .8); rise(bar(7.25), bar(8), .5)
    crash(bar(8), .8); beat(8, 10, 2, .85); oompah(8, ['D', 'G']); tune(8, RIDE, 0, 8, how='whis mand mus', g=1.); chords(8, ['D', 'G'], how='arp', g=.5)
    beat(10, 13, 2); oompah(10, ['A', 'D', 'D']); tune(10, RIDE, 8, 16, how='whis mand mus lead', g=1.); chords(10, ['A', 'D', 'G'], how='spic arp', g=.7); tune(12, RIDE, 4, 8, how='str mand whis', g=1.); rise(bar(12), bar(13), .6)
    # three gulls on a wall
    hits(13, ((0, 71), (.84, 66), (1.13, 66), (1.22, 65), (2.2, 59), (2.7, 58), (3.2, 57), (3.6, 56)), .85); put('bass', bassy(35, BAR * .9), bar(13), 0, .3); fill(14, 1, .8)
    # the cliff road: wide open
    crash(bar(14), 1.); beat(14, 17.5, 3, .95); chords(14, ['D', 'G', 'Bm'], how='bass drive spic arp horns', g=1.); chords(17, ['A'], how='bass drive spic horns', g=1., per=.5); tune(14, RIDE, 0, 12, how='str horn whis', g=1.); tune(17, RIDE, 8, 10, how='str horn', g=1.)
    trem(66, 17.5, 17.93, .30, 5); put('bass', bassy(35, BAR * .4), bar(17.5), 0, .3)
    # no brakes, B minor
    hits(18.5, ((0, 59), (1.32, 66)), .8); put('bell', glass(86, 1.5), at('c4', .55), 0, .2); trem(71, 18.95, 20, .34, 12); trem(59, 18.95, 20, .30, 12); rise(bar(18.7), bar(20), 1.2); fill(20, 2)
    crash(bar(20), 1.2); beat(20, 23, 3, 1.05); chords(20, ['Bm', 'G', 'Em', 'F#', 'Bm', 'G'], how='bass drive spic horns', per=.5, g=1.1); tune(20, DASH, 0, 12, how='str horn lead', g=1.); rise(bar(22), bar(23), .8); fill(23, 2)
    crash(bar(23), 1.1); beat(23, 26.5, 3, 1.1); chords(23, ['Bm', 'G', 'Em', 'F#', 'Bm', 'G', 'A'], how='bass drive spic horns choir', per=.5, g=1.15); tune(23, DASH, 0, 14, how='str horn lead', g=1.05); tune(24, [(q + 12 if q < 80 else q, b) for q, b in DASH], 0, 10, how='str', g=.5); rise(bar(24.5), bar(27), 1.5); trem(74, 25.5, 26.9, .30, 12)
    put('drum', drum(48, .5, .3, 9), bar(26.5), 0, .9); put('drum', drum(48, .5, .3, 9), bar(26.5, .45), 0, .7); put('drum', drum(48, .5, .3, 9), bar(26.5, 1.1), 0, .95); put('drum', drum(48, .5, .3, 9), bar(26.5, 1.55), 0, .75)
if PART == 'two':
    # through the barrier, over the edge: the band stops
    crash(bar(27), 1.4); chords(27, ['A7'], how='spic horns bass drive', per=.45, g=1.2); crash(LIP, .7); chords(LIP / BAR, ['Bb', 'D'], how='choir pad', per=.78, g=1.25)
    for m, b, w in ((81, 2, 0), (86, 1, 2), (85, 1, 3), (81, 2, 4)): put('str', section(m, b * B, 2600, .1, .5, 21), LIP + w * B, 0, .26)
    bells(LIP + .1, (86, 90, 93, 98, 93, 90, 86, 81), .12, B / 2)
    # he hangs there, thinks, and has an idea
    for w, m in ((.0, 62), (.36, 57), (.62, 50), (1.0, 62), (1.08, 64), (1.16, 66), (1.25, 69), (1.34, 71), (1.42, 74)): put('pluck', pizz(m), at('e2', w), -.2, .8); put('pluck', pizz(m - 12), at('e2', w), .2, .5)
    bells(at('e2', 1.97), (86, 90, 93, 98), .20, .045); put('brass', brass(62, .5, .7, .3), at('e2', 1.97), 0, .2); put('brass', brass(66, .5, .7, .3), at('e2', 1.97), .2, .2)
    # falling
    trem(62, 30.5, 32, .40, 19); trem(69, 30.5, 32, .34, 19); trem(50, 30.5, 32, .30, 12); rise(bar(30.5), bar(32), 2.2); fill(32, 5, 1.); chords(30.5, ['Gm', 'A7'], how='choir horns low', per=.75, g=1.1)
    # WINGS
    put('drum', sub(37, 3.4, 2.2), OPEN - .03, 0, 1.1); crash(bar(32), 1.3); crash(OPEN, .8)
    chords(32, ['D', 'A', 'Bm', 'G'], how='choir pad horns arp', g=1.25); chords(33, ['A', 'Bm', 'G'], how='bass drive spic', g=1.05); tune(32, SOAR, 0, 16, how='str horn lead', g=1.12); beat(32, 33, 1, .9); beat(33, 36, 3, 1.05); fill(34, 1)
    chords(36, ['D', 'A', 'Bm', 'G'], how='choir pad horns arp bass drive spic', g=1.2); tune(36, SOAR, 0, 10, how='str horn lead whis', g=1.12); beat(36, 38.5, 3, 1.05); rise(bar(35), bar(36), .7); fill(36.5, 1); tune(38.5, SOAR, 10, 16, how='mar whis str', g=.7)
    beat(38.5, 40.5, 2, .85); chords(40, ['D', 'A'], how='bass drive spic arp pad', g=1.); tune(40, RIDE, 0, 8, how='whis mand mus lead', g=.9)
    for w, m in zip(MK['catch'], (74, 78, 81)): put('pluck', marimba(m + 12), at('f4', w), 0, .8); put('pluck', marimba(m), at('f4', w), 0, .6)
    crash(bar(40.5), .8); beat(40.5, 42, 3); chords(41.5, ['A7'], how='bass drive spic horns', per=.5, g=1.); tune(41, RIDE, 8, 12, how='str horn whis', g=.95); fill(42, 1)
    # home
    crash(LAND, .75); chords(42, ['D', 'G'], how='pad arp', g=.9); tune(42.5, RIDE, 0, 6, how='mus mand', g=.7); hits(43.35, ((0, 81), (.5, 78), (1, 74), (2, 62)), .5)
    oompah(44, ['D', 'G'], .55); tune(44, RIDE, 0, 8, how='mus mand bell', g=.75, up=0); hits(44, ((1.8, 86), (2.4, 86)), .35)
    chords(46, ['Em', 'A7'], how='pad arp', g=.7); hits(46, ((0, 66), (1.5, 67), (2, 69), (3, 71)), .5); bells(GULP + .5, (86, 90, 93, 98), .14, .06)
    chords(48, ['G', 'A', 'D'], how='pad choir arp', g=.95, per=.667); [put('wind', flute(m, b * B), bar(48, w), .1, .20) for m, b, w in ((78, 1.5, 0), (81, .5, 1.5), (86, 2, 2), (85, 1, 4), (81, 1, 5), (78, 2, 6))]; rise(bar(49), bar(50), .8); fill(50, 1, .6)
    # into the sun, half as fast and twice as wide
    crash(bar(50), .8); chords(50, ['D', 'A', 'Bm', 'G'], how='choir pad arp low', g=1.1, per=.5); tune(50, SOAR, 0, 8, how='str horn', g=.9); beat(50, 52, 1, .5); rise(bar(51), bar(52), 1.); fill(52, 2, .8)
    END = bar(52); crash(END, 1.2); [put('brass', brass(m, 2.1, 1.0, 1.2), END, .1 * (m % 3 - 1), .23) for m in (38, 50, 57, 62, 66)]; [put('choir', choir(m, 2.3, .1, 1.2), END, 0, .20) for m in (74, 78, 81, 86)]; [put('str', section(m, 2.3, 2600, .05, 1.2, 31), END, 0, .24) for m in (38, 50, 57, 62, 66, 74, 78)]; bells(END, (74, 78, 81, 86, 90, 93, 98), .19, .09); tune(52.75, RIDE, 0, 3, how='whis', g=.55); bells(bar(53.5), (98, 102), .1, .1)

if PART == 'fx':
    # ---------------- sea, wind, gulls ----------------
    wind = lambda f, k: band(f, 460 + 190 * np.sin(k * .9), 1.) + .25 * band(f, 3200, .9); surf = lambda f, k: (band(f, 420, 1.2) + .5 * band(f, 2600, 1.1)) * (.55 + .45 * np.sin(k * .8)); rush = lambda f, k: band(f, 700, 1.) + .4 * band(f, 2600, .9)
    def mew(w, f=1250, g=.12, pan=0., d=.42, seed=1, far=0):      # one call of a gull
        n = int(d * FS); k = np.arange(n) / n; F = f * np.interp(k, [0, .12, .4, 1], [.72, 1.12, 1., .74]) * (1 + .02 * np.sin(2 * np.pi * 23 * k * d)); p = 2 * np.pi * np.cumsum(F) / FS
        x = np.tanh(2.2 * (np.sin(p) + .7 * np.sin(2 * p + .4) + .45 * np.sin(3 * p) + .2 * np.sin(4 * p))); x = filt(x, lambda q: band(q, 2100, .55) + .4 * band(q, 1200, .4)); put('gull', x * np.sin(np.pi * np.minimum(k * 5, .5)) * (1 - k) ** .5, w, pan, g)
    def gulls(w0, w1, g, seed, rate=.9):
        q = np.random.default_rng(seed); w = w0 + q.uniform(0, .4)
        while w < w1 - .4:
            f = q.uniform(1000, 1500); pn = q.uniform(-.9, .9); [mew(w + i * .30, f * (1 - .03 * i), g * q.uniform(.6, 1), pn, .30 if i else .42, i) for i in range(q.integers(1, 5))]; w += q.exponential(rate) + .5
    bed('air', 0, at('a2'), surf, .22, 60, .8, .3); bed('air', 0, at('a4'), wind, .06, 61, .8, .4, .7); gulls(.4, at('a2'), .16, 62, .7); gulls(at('a2'), at('b4'), .05, 63, 1.6); bed('air', at('b4'), at('c3'), surf, .10, 64, .2, .3)
    gulls(at('c1'), at('c3'), .15, 65, .35); gulls(at('c5'), at('d3'), .09, 66, .5); [mew(at('b4', w), f, .30, p, .30, 1) for w, f, p in ((.40, 1250, -.4), (.84, 1400, .3), (.72, 1080, 0), (1.25, 1500, .2))]
    bed('air', at('d1'), at('e1'), surf, .10, 67, .2, .2); bed('air', at('f1', .5), at('g1'), surf, .12, 68, .4, .4); gulls(at('f3'), at('f4'), .15, 69, .5); gulls(at('f5'), at('g1'), .15, 70, .4); bed('air', at('g1'), T, surf, .09, 71, .4, 1.5); bed('air', at('g1'), at('h1'), wind, .05, 72, .4, .4, .6); gulls(at('g2'), at('h1'), .03, 73, 1.6); gulls(at('h1', .4), T - 1, .08, 74, 1.1)
    # ---------------- the bicycle ----------------
    def ride(s, w0, w1, v0, v1, g, floor=0.):                        # tyres hum, the hub ticks, the wind grows with speed
        a, b = at(s, w0), at(s, w1); n = int((b - a) * FS); k = np.arange(n) / FS; v = lambda q: v0 + (v1 - v0) * q / (b - a); seed = 800 + S[s]
        bed('bike', a, b, lambda f, q: band(f, 160 + .9 * v(q), .8) * .8 + .30 * band(f, 900 + 3 * v(q), .9), g * .30 * (v0 + v1) / 600, seed, .04, .04, 7); bed('bike', a, b, lambda f, q: band(f, 420 + 1.1 * v(q), 1.) + .3 * band(f, 2400, .9), g * .34 * ((v0 + v1) / 760) ** 1.6, seed + 5, .06, .06, 4)
        ph = np.cumsum((v0 + (v1 - v0) * k / (b - a)) / 6.3 * 1.6) / FS; tk = tick(seed, 4300)
        for j in range(1, int(ph[-1])): put('bike', tk, a + float(np.interp(j, ph, k)), .1, g * .10)
        if floor: [put('bike', filt(noise(int(.07 * FS), j % 9), lambda f: band(f, floor, .7)) * np.exp(-U(.07) / .012) + .7 * np.sin(2 * np.pi * 120 * U(.07)) * np.exp(-U(.07) / .02), a + j * floor_gap(v0), (-.2, .2)[j % 2], g * .42) for j in range(int((b - a) / floor_gap(v0)))]
    floor_gap = lambda v: max(21. / v, .035)
    def ring(w, g=.3): [put('fx', sum(np.sin(2 * np.pi * f * U(.7)) * np.exp(-U(.7) * d) for f, d in ((2350, 6), (3920, 8), (5870, 12), (2362, 6))) * .3, w + o, .2, g * (1 if i % 2 == 0 else .8)) for i, o in enumerate((0, .07, .14, .30, .37, .44))]
    ring(at('a4', .06), .42); ride('a4', .3, 2.5, 30, 110, .8, 700); ride('b1', 0, 3.33, 175, 175, .8, 900); ride('b2', 0, 2.5, 215, 215, .85, 900); ride('b3', 0, 2.5, 250, 260, .8); ring(at('b2', .4), .34); ride('b4', .5, 1.67, 160, 260, .4); ride('c1', 0, 3.33, 330, 340, .7); ride('c2', 0, 2.5, 380, 380, .9); ride('c3', 0, 1.67, 420, 430, 1.); ride('c4', 0, 2.5, 440, 450, 1.); ride('c5', 0, 2.5, 520, 540, 1.1); ride('c6', 0, 2.5, 520, 560, 1.1)
    ride('d1', 0, 2.5, 560, 560, .9, 500); ride('d2', 0, 2.083, 560, 560, 1., 420); ride('d3', 0, 1.25, 560, 560, 1., 420); ride('d4', 0, .833, 560, 560, .35)
    [put('fx', whoosh(.26, 900, 3400, 300 + i, .8), at('b1', .2 + i * .33), (-1) ** i * .7, .34) for i in range(9)]; [put('fx', whoosh(.30, 700, 3000, 320 + i, .8), at('b2', .15 + i * .3), (-1) ** i * .8, .40) for i in range(7)]; [put('fx', whoosh(.34, 500, 2600, 340 + i, .8), at('c1', .3 + i * .55), (-1) ** i * .8, .34) for i in range(5)]; [put('fx', whoosh(.2, 600, 2600, 360 + i, .8), at('d2', .05 + i * .2), (-1) ** i * .8, .55) for i in range(9)]
    # ---------------- the pelican ----------------
    def flap(w, g, seed, pan=0.): put('fx', whoosh(.34, 420, 120, seed, .9, .35), w, pan, g); put('fx', whoosh(.14, 2200, 1100, seed + 1, .8), w + .06, pan, g * .22)
    def slap(w, g=.8, f=900): u = U(.12); put('fx', filt(noise(len(u), 12), lambda q: band(q, f, .8)) * np.exp(-u / .012) + .8 * np.sin(2 * np.pi * (160 * u - 300 * u * u)) * np.exp(-u / .03), w, 0, g)
    def blop(w, f0=300, f1=900, g=.5, d=.12): u = U(d); put('fx', np.sin(2 * np.pi * (f0 * u + (f1 - f0) * u * u / (2 * d))) * np.exp(-u / (d * .45)) * np.minimum(u / .004, 1), w, 0, g)
    def squawk(w, d, f=330, g=.5, up=1.35, seed=5, shake=9.):            # a throat: buzzing folds through two moving resonances
        n = int(d * FS); k = np.arange(n) / FS; q = k / d; F = f * np.interp(q, [0, .12, .5, 1], [.8, up, up * .96, up * .72]) * (1 + .045 * np.sin(2 * np.pi * shake * k)) * slowly(60, seed, .97, 1.03, k); p = np.cumsum(F) / FS; x = (p % 1) * 2 - 1 + .5 * ((p * .5) % 1) + .25 * noise(n, seed)
        put('voice', np.tanh(1.5 * filt(x, lambda z: 1.5 * band(z, 900, .28) + 1.1 * band(z, 1650, .22) + .35 * band(z, 3100, .3) + .25 * band(z, 420, .4))) * np.minimum(k / .015, 1) * np.clip((d - k) / .10, 0, 1), w, 0, g)
    def peep(w, f=2700, g=.10, d=.10, pan=.15): u = U(d); p = 2 * np.pi * np.cumsum(f * (1 + .28 * np.sin(np.pi * u / d))) / FS; put('voice', (np.sin(p) + .3 * np.sin(2 * p)) * np.sin(np.pi * u / d) ** .6, w, pan, g)
    def coo(w, f=210, g=.3, d=.7): u = U(d); p = 2 * np.pi * np.cumsum(f * (1 + .10 * np.sin(np.pi * u / d)) * (1 + .012 * np.sin(2 * np.pi * 22 * u))) / FS; put('voice', filt(np.tanh(1.5 * np.sin(p) + .4 * np.sin(2 * p)), low(900, 2)) * np.sin(np.pi * u / d) ** .8, w, -.1, g)
    put('fx', whoosh(.4, 300, 900, 200), at('a2', .5), 0, .35); slap(at('a2', 1.02), 1.0); [put('bike', tick(210 + i, 3000), at('a2', 1.75 + i * .085), .1, .5) for i in range(9)]
    [blop(at('a3', w), 420, 1900, .22, .07) for w in (.82, 2.1)]; blop(at('a3', 1.5), 200, 420, .4, .14); coo(at('a3', 1.5), 240, .30, .55); squawk(at('b1', 1.7), .14, 420, .12); squawk(at('b1', 1.92), .22, 460, .12); squawk(at('b2', 1.0), .5, 430, .14, 1.2, 7, 6)
    squawk(at('c2', .85), .28, 380, .26)
    u = U(1.1); put('fx', np.tanh(2 * np.sin(2 * np.pi * (520 * u - 90 * u * u) + 5 * np.sin(2 * np.pi * 13 * u) * np.exp(-u * 3))) * np.exp(-u / .22) * .8, SNAP, .1, .55); put('fx', filt(noise(int(.2 * FS), 4), lambda f: high(2500, 2)(f)) * np.exp(-U(.2) / .02), SNAP, .1, 1.2); put('fx', glass(98, 1.2), SNAP, .2, .3); [put('fx', tick(220 + i, 5200), SNAP + .03 + .02 * i * (1 + i * .1), .2, .30) for i in range(12)]; put('fx', filt(noise(int(.5 * FS), 6), lambda f: band(f, 3300, .15)) * fade(int(.5 * FS), .05, .05), at('c3', .2), 0, .35)
    squawk(at('c4', .78), 1.55, 400, .55, 1.5, 5, 9); squawk(at('c5', .05), .9, 430, .38, 1.4, 6, 11); squawk(at('c5', 1.15), 1.2, 460, .38, 1.45, 8, 12)
    put('fx', sub(70, .7, 1.), at('c6', .42), 0, .9); put('fx', whoosh(.5, 200, 1200, 230, .9, .6), at('c6', .15), 0, 1.4); bed('fx', at('c6', .45), at('d1'), lambda f, k: band(f, 240, .7) * (.5 + .5 * np.sign(np.sin(k * 52))) + .3 * band(f, 1500, .8), 1.0, 231, .03, .05, 20); [squawk(at('c6', .9 + i * .42), .2, 180, .22, 1.1, 40 + i, 20) for i in range(4)]
    squawk(at('d1', .5), 1.8, 420, .22, 1.4, 9, 10); squawk(at('d2', .4), 1.3, 440, .26, 1.4, 11, 11); blop(at('d4', .1), 900, 1500, .25, .08)
    # wood breaks, then nothing under the wheels
    CR = at('e1'); [put('fx', filt(noise(int(.5 * FS), 240 + i), lambda f, i=i: band(f, (700, 1500, 380, 2600, 900)[i], .7)) * np.exp(-U(.5) / (.05 + .02 * i)), CR + (0, .02, .035, .07, .13)[i], (-.4, .4, 0, .6, -.6)[i], 1.7) for i in range(5)]; put('fx', drum(58, .9, 1.4, 14), CR, 0, 1.2); [put('fx', marimba(q, .3), CR + .15 + i * .11, (-1) ** i * .5, .30) for i, q in enumerate((60, 67, 55, 63, 58, 65))]
    bed('fx', CR, LIP, rush, .5, 241, .02, .05, 9); squawk(LIP - .1, 1.7, 420, .34, 1.5, 15, 7); put('fx', whoosh(1.7, 1700, 180, 242, 1., .15), LIP - .05, 0, 1.4); bed('fx', LIP + .3, at('e3'), lambda f, k: band(f, 380 + 80 * np.sin(k * 2), .9), .20, 243, .5, .3, 2); [put('bike', tick(250, 4300), LIP + .2 + .11 * i, .2, .16) for i in range(20)]
    [blop(at('e2', w), 420, 1900, .30, .07) for w in (.98, 1.66)]; put('fx', whoosh(.5, 300, 900, 244), at('e2', .98), .3, .5); coo(at('e2', 2.0), 300, .40, .40)
    bed('fx', at('e3'), at('f1', .1), lambda f, k: band(f, 380 * 2 ** (k * .7), 1.) + .35 * band(f, 2600, .9), .85, 245, .15, .02, 7); squawk(at('e3', .25), 2.1, 470, .30, 1.4, 16, 8); n = int(2.4 * FS); k = np.arange(n) / n; put('fx', np.sin(2 * np.pi * np.cumsum(1900 * 2 ** (-1.9 * k)) / FS) * np.sin(np.pi * np.minimum(k * 6, .5)) * np.clip((1 - k) / .05, 0, 1), at('e3', .05), 0, .08)
    # wings
    put('fx', whoosh(.9, 1300, 90, 250, 1.1, .16), OPEN - .13, 0, 3.0); put('fx', drum(44, 1.4, 1.2, 15), OPEN, 0, 1.2); bed('fx', OPEN + .2, at('f4'), wind, .22, 251, .3, .3, 2)
    FL = [('f2', 5.2, 0., 4.17, .55), ('f3', 5., 0., 3.33, .5), ('f4', 4.4, 0., 3.33, .3), ('f5', 5., 1., 2.5, .4), ('h1', 3.6, 0., 6.0, .4)]
    for s, om, ph, end, g in FL:
        j = 0
        while (w := (np.pi * .5 + 2 * np.pi * j - ph) / om) < end: flap(at(s, max(w, 0)), g, 400 + S[s] + j * 2); j += 1
    squawk(at('f1', 1.9), .5, 420, .22, 1.35, 17, 6); bed('fx', at('f2'), at('f3'), lambda f, k: band(f, 5200, .9) + .5 * band(f, 1100, 1.), .30, 252, .15, .25, 10); squawk(at('f2', 2.2), .4, 440, .16, 1.3, 18, 6); squawk(at('f3', 1.6), .5, 450, .16, 1.3, 19, 6)
    for w in MK['catch']: slap(at('f4', w + .02), .55, 600); blop(at('f4', w + .22), 420, 130, .7, .2); put('fx', whoosh(.3, 1400, 500, 260), at('f4', w - .28), .1, .35)
    coo(at('f4', 2.75), 230, .35, .5)
    # home
    put('fx', drum(70, .5, .9, 21), LAND, 0, 1.); put('fx', drum(80, .4, .7, 22), at('g1', MK['land'][1]), 0, .7); bed('fx', at('g1', .8), at('g1', MK['stop']), lambda f, k: (band(f, 1500, .9) + .5 * band(f, 420, .8)) * np.exp(-k * .9), .7, 270, .03, .25, 26); [flap(at('g1', .02 + i * .185), .42, 460 + i * 2) for i in range(6)]; ring(at('g1', 2.55), .26); [put('bike', filt(noise(int(.09 * FS), 90), lambda f: band(f, 1200, .6)) * np.exp(-U(.09) / .02), at('g1', w), 0, .25) for w in (.4, .84)]
    q_ = np.random.default_rng(9)
    def peeps(s, w0, w1, g, rate=.17):
        w = w0
        while w < w1: peep(at(s, w), q_.uniform(2400, 3300), g * q_.uniform(.6, 1), q_.uniform(.07, .13)); w += rate * q_.uniform(.7, 1.6)
    peeps('g1', 1.3, 3.2, .06); peeps('g2', 1.0, 2.9, .15); peep(at('g2', .45), 2300, .10, .16); peeps('g3', .0, .8, .10); coo(at('g3', .35), 230, .28, .5); put('fx', whoosh(.4, 500, 1100, 271), at('g3', 1.05), 0, .3); slap(at('g3', 1.66), .5, 1300); blop(GULP, 520, 160, .75, .22); peeps('g3', 2.45, 3.1, .12); blop(at('g3', 2.42), 240, 330, .22, .12)
    peeps('g4', .1, .7, .07, .24); coo(at('g4', 1.35), 205, .42, .9); peep(at('g4', 1.75), 1900, .07, .30); coo(at('g4', 2.4), 195, .30, .8); peeps('h1', .5, 2.2, .05, .4)

if PART: np.savez(os.path.join(work, f'part-{PART}.npz'), KICKS=np.array(KICKS), **{'bus_' + k: x for k, x in BUS.items()}); print(PART, round(time.time() - CLOCK, 1), 's'); sys.exit()
for k in ('one', 'two', 'fx'):
    with np.load(os.path.join(work, f'part-{k}.npz')) as z: KICKS += list(z['KICKS']); BUS.update({q[4:]: z[q] for q in z.files if q[:4] == 'bus_' and q[4:] not in BUS} | {q[4:]: BUS[q[4:]] + z[q] for q in z.files if q[4:] in BUS})
    os.remove(os.path.join(work, f'part-{k}.npz'))
# ---------------- mix ----------------
def hall(sec, bright, seed): n = int(sec * FS); u = np.arange(n) / FS; return np.vstack([filt(noise(n, seed + c) * np.exp(-u * 6.9 / sec) * np.minimum(u / .018, 1), lambda f: low(bright, 1)(f) * high(140, 2)(f)) for c in (0, 1)]) / np.sqrt(FS * sec / 14)
def conv(x, h): n = quick(x.shape[1] + h.shape[1]); return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:, :x.shape[1]]
R1, R2 = hall(2.6, 5200, 300).astype('f4'), hall(4.6, 2600, 310).astype('f4')
G = {'air': (1.7, .22, 0), 'fx': (1.05, .18, .10), 'bike': (.95, .10, 0), 'gull': (1.0, .45, .25), 'voice': (1.0, .22, .05), 'str': (1.45, .55, 0), 'spic': (1.15, .28, 0), 'brass': (.95, .40, 0), 'choir': (1.35, .8, 0), 'pluck': (1.3, .35, .15), 'bell': (.9, .3, .55), 'lead': (.85, .22, 0), 'wind': (1.0, .40, .1), 'bass': (.62, 0, 0), 'kick': (.48, 0, 0), 'drum': (.40, .08, 0), 'cym': (.6, .18, 0)}      # dry, room, big hall
GROUP = {'air': 'world', 'fx': 'world', 'bike': 'bicycle', 'gull': 'birds', 'voice': 'birds', 'kick': 'drums', 'drum': 'drums', 'cym': 'drums'}
pump = np.ones(N)
for w in KICKS: i = int(w * FS); u = U(.30); n = min(len(u), N - i); pump[i:i + n] = np.minimum(pump[i:i + n], 1 - .42 * (1 - sm(0, .28, u[:n])))      # the music leans back for each kick
DRY, S1, S2 = {}, {}, {}                                        # a hall is linear: add up what each group sends to it, then work it out once
for k, (d, r1, r2) in G.items():
    x = BUS.pop(k, None)
    if x is None: continue
    n = GROUP.get(k, 'score'); DRY[n] = DRY.get(n, 0) + d * x
    if r1: S1[n] = S1.get(n, 0) + r1 * x
    if r2: S2[n] = S2.get(n, 0) + r2 * x
mix = np.zeros((2, N)); ST = {}
for n in DRY: y = DRY[n] + (conv(S1[n], R1) if n in S1 else 0) + (conv(S2[n], R2) if n in S2 else 0); ST[n] = y[:, :N] * (pump if n == 'score' else 1); mix += ST[n]
print({k: round(float(20 * np.log10(np.sqrt((x ** 2).mean()))), 1) for k, x in ST.items()})
mix = np.vstack([filt(m, lambda q: high(28, 2)(q) * (1 + .45 / (1 + (2500 / np.maximum(q, 1)) ** 3))) for m in mix])   # a little air on top
def glue(x, thr, ratio, atk, rel):                        # gentle compressor on both channels together
    hop = 240; e = np.sqrt((x ** 2).mean(0)[:N // hop * hop].reshape(-1, hop).mean(1)) + 1e-9; g = np.zeros(len(e)); s = 0.
    for i, v in enumerate(20 * np.log10(e)): c = max(0, v - thr) * (1 - 1 / ratio); k = np.exp(-hop / FS / (atk if c > s else rel)); s = k * s + (1 - k) * c; g[i] = s
    return x * 10 ** (-np.interp(np.arange(N), np.arange(len(g)) * hop, g) / 20)
mix = mix / np.sqrt((mix ** 2).mean()) * .15; mix = glue(mix, -17, 2.0, .02, .25)
def limit(x, top=.74):                          # looks 5 ms ahead, so peaks are turned down and not cut off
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
print('mixed after', round(time.time() - CLOCK, 1), 's')
