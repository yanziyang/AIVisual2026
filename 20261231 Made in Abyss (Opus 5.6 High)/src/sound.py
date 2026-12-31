"""Makes the whole soundtrack from numbers: no recordings, no samples, no loops. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/events.json (node src/render.mjs events WORKDIR), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   The score is original: 96 beats a minute, four beats to a bar, 1 bar = 60 frames of film. Every cut sits on a beat, nearly all on a bar line.
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; E = json.load(open(os.path.join(work, 'events.json'))); FS = 48000
S = {s['id']: s['start'] for s in E['shots']}; EV = {s['id']: s['ev'] for s in E['shots']}; ev = lambda i, k: S[i] + EV[i][k]
NF = sum(s['n'] for s in E['shots']); N = NF * FS // E['fps']; T = N / FS; t = np.arange(N) / FS; rng = np.random.default_rng(7); B = .625; BAR = 2.5; TAU = 2 * np.pi
sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1)); hz = lambda m: 440 * 2 ** ((m - 69) / 12); U = lambda sec: np.arange(int(sec * FS)) / FS
BUS = {k: np.zeros((2, N), 'f4') for k in ('music', 'hall', 'fx', 'fxhall')}                   # dry and reverberant halves of the music and of the effects

def put(bus, x, when, pan=0., g=1., send=.35):
    x = np.atleast_2d(x); x = np.vstack([x, x]) if len(x) == 1 else x; i = int(round(when * FS)); j = max(0, -i); n = min(x.shape[1], N - i); a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    if n > j:
        for c, w in ((0, np.cos(a)), (1, np.sin(a))): y = x[c, j:n] * (g * w * 1.414); BUS[bus][c, i + j:i + n] += y * (1 - .5 * send); BUS['hall' if bus == 'music' else 'fxhall'][c, i + j:i + n] += y * send
def filt(x, g): n = 1 << int(np.ceil(np.log2(len(x) + 2048))); return np.fft.irfft(np.fft.rfft(x, n) * g(np.fft.rfftfreq(n, 1 / FS)), n)[:len(x)]
low = lambda c, p=2: (lambda f: 1 / (1 + (f / c) ** (2 * p))); high = lambda c, p=2: (lambda f: 1 - 1 / (1 + (f / c) ** (2 * p))); band = lambda c, w: (lambda f: np.exp(-(np.log2(np.maximum(f, 1) / c) / w) ** 2))
def slow(rate, seed, lo=0., hi=1.): k = np.random.default_rng(seed).random(int(T * rate) + 4); x = t * rate; i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f); return lo + (hi - lo) * (k[i] * (1 - f) + k[i + 1] * f)
noise = lambda sec: rng.standard_normal(int(sec * FS)); track = lambda pts: np.interp(t, *zip(*pts))

# ---- the orchestra ----
def rich(ph, w, spin):                                                     # sum of w[k] sin(k ph + k spin): every partial is the last one turned once more, which is far quicker than a sine each
    e = np.exp(1j * (ph + spin)).astype('c8'); p = e.copy(); z = np.zeros(len(ph), 'f4')
    for q in range(1, max(w) + 1):
        if q > 1: p *= e
        if q in w: z += np.float32(w[q]) * p.imag
    return z
KEPT = {}
def kept(fn):                                                              # the same note at the same length is worked out once
    def g(m, sec, v, *a, **k):
        key = (fn.__name__, m, round(sec, 3), a, tuple(sorted(k.items())))
        if key not in KEPT: KEPT[key] = fn(m, sec, .7, *a, **k).astype('f4')
        return KEPT[key] * (v / .7)
    return g
def struck(f, sec, parts, decay, bright=1., inh=0.):                       # anything hit or plucked: partials that die away, the high ones first
    u = U(sec); x = np.zeros(len(u))
    for k, a in parts:
        q = f * k * np.sqrt(1 + inh * k * k)
        if q < 15000: x += a * bright ** (k - 1) * np.sin(TAU * q * u + rng.random() * .3) * np.exp(-u * decay * (.6 + .4 * k ** .9))
    return x * np.minimum(1, u / .002) * np.minimum(1, (sec - u) / .03)
@kept
def piano(m, sec, v): f = hz(m); d = .7 + (m - 40) * .03; s = sec + 1.1; x = struck(f, s, [(k, 1 / k ** 1.15 * (.55 if k % 7 == 0 else 1)) for k in range(1, 13)], max(.5, d), .62 + .30 * v, 4e-4) + .6 * struck(f * 1.0009, s, [(k, 1 / k ** 1.3) for k in range(1, 7)], max(.4, d * .7), .6 + .3 * v, 4e-4); u = U(s); x *= 1 - sm(sec, s, u); h = noise(.03) * np.exp(-U(.03) * 160); x[:len(h)] += filt(h, low(1600)) * .25 * v; return x * v * .30
@kept
def celesta(m, sec, v): return struck(hz(m), 2.2, [(1, 1), (2, .10), (4, .22), (6.3, .05), (10.1, .04)], 1.5, .97) * v * .30
@kept
def box(m, sec, v): return struck(hz(m), 2.4, [(1, 1), (2.98, .35), (5.8, .16), (9.6, .06)], 1.7, .95) * v * .26
@kept
def harp(m, sec, v): return struck(hz(m), 2.4, [(k, 1 / k ** 1.5 * abs(np.sin(k * .9))) for k in range(1, 12)], 1.0 + (m - 50) * .02, .85) * v * .55
@kept
def pizz(m, sec, v): return struck(hz(m), .7, [(k, 1 / k ** 1.4) for k in range(1, 9)], 6.5, .75) * v * .42
@kept
def bowed(m, sec, v, voices=5, att=.09, rel=.22, dark=1., vib=.0045, trem=0.):          # a section of strings: several players, none quite together
    f = hz(m); s = sec + rel; u = U(s); L = np.zeros((2, len(u))); e = np.minimum(1, u / att) ** 1.3 * (1 - sm(sec, s, u)); e *= .82 + .18 * np.sin(np.pi * np.clip(u / sec, 0, 1))
    if trem: e = e * (.62 + .38 * np.abs(np.sin(np.pi * u * trem)))
    K = [k for k in range(1, 22) if f * k < 9500]; w = {k: 1 / k ** (1.05 * dark) * (1 + .9 * np.exp(-((f * k - 480) / 220) ** 2) + .8 * np.exp(-((f * k - 2600) / 900) ** 2)) for k in K}
    for i in range(voices):
        r = rng.random(4); ph = TAU * f * (1 + (r[0] - .5) * .006) * (u + vib / (TAU * (5.0 + r[1])) * -np.cos(TAU * (5.0 + r[1]) * u + r[2] * 6.3) * np.minimum(1, u / .35)); z = rich(ph, w, r[3] * 6.3); p = i / max(1, voices - 1); L[0] += z * np.cos(p * np.pi / 2); L[1] += z * np.sin(p * np.pi / 2)
    return L * e * v * .085 / np.sqrt(voices)
@kept
def flute(m, sec, v): f = hz(m); s = sec + .10; u = U(s); vb = 1 + .10 * np.sin(TAU * 5.1 * u) * sm(.12, .5, u); ph = TAU * f * (u - .0035 / (TAU * 5.1) * np.cos(TAU * 5.1 * u) * sm(.1, .5, u)); e = np.minimum(1, u / .05) * (1 - sm(sec - .02, s, u)); x = np.sin(ph) + .34 * np.sin(2 * ph) + .13 * np.sin(3 * ph) + .04 * np.sin(4 * ph); br = filt(noise(s + .01)[:len(u)], band(f * 2, .7)) * (.10 + .5 * np.exp(-u * 30)); return (x * vb + br) * e * v * .17
@kept
def horn(m, sec, v): f = hz(m); s = sec + .2; u = U(s); e = np.minimum(1, u / .07) * (1 - sm(sec - .02, s, u)); br = sm(0, .22, u) * (.5 + .5 * v); x = sum(np.sin(TAU * f * k * u + k + .15 * np.sin(TAU * 4.6 * u)) * np.exp(-(k - 1) * (.95 - .45 * br)) for k in range(1, 12) if f * k < 7000); return x * e * v * .15
@kept
def choir(m, sec, v, vowel=0):                                             # voices: a buzz seen through the formants of "ah" or "oo"
    f = hz(m); s = sec + .5; u = U(s); F = [((720, 130, 1.), (1150, 150, .6), (2700, 260, .22)), ((330, 90, 1.), (780, 120, .32), (2400, 260, .05))][vowel]; L = np.zeros((2, len(u))); e = sm(0, .45, u) * (1 - sm(sec - .05, s, u)); K = [k for k in range(1, 30) if f * k < 4200]; w = {k: sum(a * np.exp(-((f * k - c) / (b * 1.6)) ** 2) for c, b, a in F) + .10 / k for k in K}
    for i in range(6):
        r = rng.random(4); ph = TAU * f * (1 + (r[0] - .5) * .010) * (u - .006 / (TAU * (4.7 + r[1])) * np.cos(TAU * (4.7 + r[1]) * u + r[2] * 6.3)); z = rich(ph, w, r[3] * 6.3); p = i / 5; L[0] += z * np.cos(p * np.pi / 2); L[1] += z * np.sin(p * np.pi / 2)
    return L * e * v * .105
def timp(m, v, sec=1.8): u = U(sec); f = hz(m); x = sum(a * np.sin(TAU * f * k * (u + .006 * (1 - np.exp(-u * 30)))) * np.exp(-u * d) for k, a, d in ((1, 1, 2.2), (1.5, .55, 3), (1.99, .35, 4), (2.44, .2, 5))); h = filt(noise(.06), low(700)) * np.exp(-U(.06) * 60); x[:len(h)] += h; return x * v * .5
def cymbal(sec, v, rise=False): u = U(sec); x = filt(noise(sec + .001)[:len(u)], lambda f: band(7000, 1.1)(f) + .25 * band(420, .5)(f)); return x * ((u / sec) ** 3 * np.minimum(1, (sec - u) / .04) if rise else np.exp(-u * 2.1) * np.minimum(1, u / .002) + .7 * np.exp(-u * 14)) * v * .12
def gliss(a, b, when, sec, v=.5, sc=(0, 2, 4, 6, 7, 9, 11), root=62, ins=None):         # harp sweep up or down a scale
    r = [m for m in range(min(a, b), max(a, b) + 1) if (m - root) % 12 in sc]; r = r if b > a else r[::-1]
    for i, m in enumerate(r): put('music', (ins or harp)(m, 1, v * (.6 + .4 * i / len(r))), when + sec * i / len(r), -.5 + i / len(r), 1, .5)

def taiko(f, v, sec=1.3): u = U(sec); x = np.sin(TAU * f * (u + .012 * (1 - np.exp(-u * 26)))) * np.exp(-u * 5.5) + .45 * np.sin(TAU * f * 1.63 * u) * np.exp(-u * 11); h = filt(noise(.09), low(1500)) * np.exp(-U(.09) * 55); x[:len(h)] += h * .8; return x * np.minimum(1, u / .001) * np.minimum(1, (sec - u) / .05) * v * .62
def shaker(v): return filt(noise(.10), band(6800, .8)) * np.exp(-U(.10) * 42) * np.minimum(1, U(.10) / .012) * v * .30
def boom(v, f=38, sec=3.5): u = U(sec); return np.tanh(1.7 * np.sin(TAU * f * (u + .05 * (1 - np.exp(-u * 14)))) * np.exp(-u * 1.7)) * np.minimum(1, u / .002) * np.minimum(1, (sec - u) / .2) * v * .55

# ---- the score ----
C = dict(D=(38, 57, 62, 66), Bm=(35, 59, 62, 66), G=(43, 59, 62, 67), A=(45, 57, 61, 64), DF=(42, 57, 62, 66), Em=(40, 59, 64, 67), Asus=(45, 57, 62, 64), Dm=(38, 57, 62, 65), Bb=(34, 58, 62, 65), Eb=(39, 58, 63, 67), GL=(43, 59, 66, 69), AG=(43, 57, 61, 64), Gm=(43, 58, 62, 67), Dim=(38, 56, 59, 65), C=(36, 55, 60, 64))
up = lambda c, k: tuple(m + k for m in C[c])
# the star's tune, eight bars: (pitch, beats). It opens with the leap Pip takes
TUNE = [[(74, 1), (81, 2), (79, .5), (78, .5)], [(76, 1), (78, 2), (74, 1)], [(71, 1), (79, 2), (78, .5), (76, .5)], [(76, 3), (73, 1)], [(74, 1), (81, 1.5), (83, .5), (85, 1)], [(86, 2), (83, 1), (79, 1)], [(81, 1), (79, 1), (78, 1), (76, 1)], [(76, 2), (78, 1), (76, 1)]]
SEQ = ['D', 'Bm', 'G', 'A', 'DF', 'G', 'Em', 'Asus']
# the garden's answer, four bars
SONG = [[(78, 1.5), (81, .5), (85, 2)], [(83, 1), (81, 1), (76, 2)], [(78, 1.5), (76, .5), (73, 1), (76, 1)], [(74, 3), (78, 1)]]
def tune(k, b, ins, v, sh=0, pan=0., legato=1.02, send=.35, book=TUNE):
    p = b * BAR
    for m, d in book[k]: put('music', ins(m + sh, d * B * legato, v * (1.06 if p == b * BAR else .94)), p + rng.normal(0, .006), pan, 1, send); p += d * B
def pad(b, n, ch, v, sh=0, oct_=0, ins=bowed, **k):
    for i, m in enumerate(up(ch, sh)): put('music', ins(m + (oct_ if i else 0), n * BAR, v * (1.15 if i == 0 else .8), **k), b * BAR, 0, 1, .4)
def arp(b, ch, ins, v, sh=0, pat=(1, 2, 3, 4, 5, 4, 3, 2), div=.5, pan=.3):
    c = up(ch, sh); c = [*c, c[1] + 12, c[2] + 12, c[3] + 12, c[1] + 24]
    for i, k in enumerate(pat): put('music', ins(c[k], .6, v * (1.1 if i % 4 == 0 else .85)), b * BAR + i * div * B, pan * (-1) ** i, 1, .45)
def drive(b, ch, v, sh=0, pat=(0, 7, 12, 7, 3, 7, 12, 7), div=.25):          # restless low strings
    r = up(ch, sh)[0]; r = r if r > 38 else r + 12; third = 4 if (up(ch, sh)[0] + 4 - up(ch, sh)[1]) % 12 == 0 or any((m - up(ch, sh)[0]) % 12 == 4 for m in up(ch, sh)) else 3
    for i in range(int(round(4 / div))): k = pat[i % len(pat)]; put('music', soft(r + (third if k == 3 else k), div * B * .92, v * (1.25 if i % 4 == 0 else .8)), b * BAR + i * div * B, .25, 1, .2)
def drums(b, v, pat='X..x..X.x..xX.x.', shake=.0):
    for i, c in enumerate(pat):
        if c != '.': put('music', taiko(58 if c == 'X' else 82, v * (1 if c == 'X' else .6)), b * BAR + i * B / 4, -.15 if c == 'X' else .3, 1, .3)
    if shake: [put('music', shaker(shake * (1 if i % 4 == 2 else .55)), b * BAR + i * B / 4, .4, 1, .2) for i in range(16)]
def rise(end, sec, v): put('music', cymbal(sec, v, True), end - sec)
def roll(a, b, v0, v1, m=38, step=.104):
    n = int((b - a) / step)
    for i in range(n): put('music', timp(m, v0 + (v1 - v0) * i / n, .6), a + i * step)
def crash(w, v=1.): put('music', cymbal(4., 1.2 * v), w); put('music', boom(.9 * v), w, 0, 1, .3); put('music', timp(38, 1.1 * v, 2.6), w)
def voices(b, n, notes, v, vowel=0, late=0.): [put('music', choir(m, n * BAR, v, vowel), b * BAR + late, 0, 1, .7) for m in notes]
soft = lambda m, s, v: bowed(m, s, v, 6, .07, .25); warm = lambda m, s, v: bowed(m, s, v, 6, .10, .3, 1.25)
def grand(b, k, c, sh, v=.8, ch=False, brass=True, bells=False, low_=True):      # everybody plays
    pad(b, 1, c, v * .52, sh, 0); pad(b, 1, c, v * .28, sh, 12); drive(b, c, v * .34, sh, (0, 7, 12, 7), .5) if low_ else None; arp(b, c, harp, v * .45, sh, pan=.5); arp(b, c, piano, v * .30, sh, (1, 3, 2, 4, 3, 5, 4, 3), pan=.2)
    tune(k, b, soft, v * .80, sh, -.25); tune(k, b, soft, v * .52, sh + 12 if sh + max(m for m, _ in TUNE[k]) < 87 else sh, -.05); tune(k, b, warm, v * .60, sh - 12, .3)
    if brass: tune(k, b, horn, v * .62, sh - 12, .2); put('music', timp(up(c, sh)[0] if up(c, sh)[0] > 37 else up(c, sh)[0] + 12, v * .55), b * BAR)
    if ch: voices(b, 1, up(c, sh + 12)[1:], v * .72)
    if bells: tune(k, b, celesta, v * .55, sh + 12, .4)

# 0-7: a quiet night; a star falls; Pip wakes and jumps after it
pad(0, 1.0, 'D', .24, 0, 12, att=1.2, rel=1.2, dark=1.4); hit = ev('a1', 'hit')
for i, (m, w) in enumerate(((86, .2), (93, .75), (90, 1.2), (98, 1.55))): put('music', celesta(m, 1, .42), w, -.3 + .2 * i, 1, .8)
put('music', bowed(93, 1.7, .22, 4, 1.0, .1, 1.3, trem=12.), hit - 1.75, .2, 1, .7); rise(hit, 1.6, .55); put('music', boom(1.0), hit, .1, 1, .6); put('music', timp(38, .7, 2.6), hit, .1, 1, .6)
pad(1.0, 1.0, 'Dm', .20, 0, 0, att=.7, rel=.4, dark=1.5); gliss(98, 50, ev('a2', 'pass') - .5, 1.5, .38, sc=(0, 2, 5, 7, 9)); pad(2, 1, 'Bb', .36, 0, 0, trem=9., att=.2); put('music', timp(34, .6, 2.4), ev('a2', 'pass'), 0, 1, .5)
pad(3, .72, 'GL', .18, 0, 0, att=.5, rel=.6, dark=1.5); w = ev('a3', 'wake')
for m, a, d in ((74, .15, .5), (81, .62, .9)): put('music', box(m, 1, .42), 3 * BAR + a, -.1, 1, .6)
for i, m in enumerate((81, 86, 88)): put('music', pizz(m, .5, .55), w + i * .11, .1, 1, .4)
put('music', flute(74, .5, .5), 4 * BAR - .05, -.2); put('music', flute(81, 1.4, .58), 4 * BAR + .45, -.2, 1, .5); pad(4, 1, 'G', .30, 0, 0, att=.3); arp(4, 'G', celesta, .30, 12, (1, 3, 2, 4))
pad(5, 1, 'Bb', .44, 0, 0, trem=8., att=.3); voices(5, 1, (62, 65, 70, 74), .34, 1); put('music', boom(.45, 34), 5 * BAR, 0, 1, .5); [put('music', celesta(m, 1, .4), 5 * BAR + .4 + i * .31, -.4 + .15 * i, 1, .9) for i, m in enumerate((98, 94, 89, 86, 82))]
for i, m in enumerate((62, 66, 69, 62, 66, 69, 74, 69)): put('music', pizz(m, .5, .42 + .02 * i), 6 * BAR + i * B / 2, -.1)
pad(6, 1, 'D', .22, 0, 0, att=.3); J = ev('a5', 'jump'); pad(7, .55, 'Asus', .36, 0, 0, trem=11.); roll(7 * BAR - .1, J, .10, .5, 45); rise(J + .05, 1.1, .5)
put('music', bowed(93, 1.9, .24, 4, .5, .6, 1.4), J + .02, .2, 1, .7); gliss(57, 98, J + .55, 1.3, .5); rise(8 * BAR, 1.5, 1.); roll(8 * BAR - .9, 8 * BAR, .15, .75, 38)
# 8-15: the falls. The tune, whole, for the first time
crash(8 * BAR, 1.05)
for i in range(6): grand(8 + i, i, SEQ[i], 0, .92 if i < 3 else .84, i < 3 or i == 5, True, i % 2 == 0); drums(8 + i, .55 if i < 3 else .7, shake=.5)
crash(ev('b3', 'splash') + .02, .8)
pad(14, 1, 'Em', .42, 0, 0, att=.2); tune(6, 14, horn, .62, -12, .2, 1.02, .6); arp(14, 'Em', harp, .45); voices(14, 1, (64, 67, 71), .34)
pad(15, 1, 'Asus', .36, 0, 0); tune(7, 15, flute, .55, 0, -.2, 1.02, .6); arp(15, 'Asus', celesta, .30, 12); rise(16 * BAR, 1.6, .4)
# 16-23: the lantern garden, a minor third higher, on bells and voices
gl = lambda b, c, v, sh=3: (arp(b, c, celesta, v, sh + 12, (1, 3, 2, 4, 3, 5, 4, 6)), arp(b, c, harp, v * .9, sh, (1, 2, 3, 4, 5, 4, 3, 2)))
pad(16, 2, 'GL', .20, 3, 0, att=1.6, rel=.6, dark=1.4); voices(16, 1.9, (69, 74, 81), .24, 1, .6); w = ev('c1', 'bloom')
for i, m in enumerate((62, 66, 69, 73, 74, 78, 81, 85, 86, 90, 93, 97)): put('music', celesta(m + 3, 1, .38 + .015 * i), w + i * .13, -.6 + .1 * i, 1, .8)
put('music', cymbal(2.0, .5, True), w - .2); gl(17, 'GL', .36); tune(0, 17, box, .40, 3, .1, 1, .7)
for i, (b, c) in enumerate(((18, 'GL'), (19, 'AG'))): gl(b, c, .52); pad(b, 1, c, .32, 3, 12); drive(b, c, .24, 3, (0, 7, 12, 7), .5); tune(i, b, flute, .66, 3, -.25, book=SONG); tune(i, b, pizz, .45, 3, .3, book=SONG); drums(b, .26, 'X...x...X...x.x.', .45); voices(b, 1, up(c, 3)[1:], .28)
pad(20, 1, 'DF', .22, 3, 0, att=.3); gliss(66, 100, 20 * BAR + .75, .6, .42, sc=(0, 2, 4, 7, 9), root=65, ins=celesta); tune(2, 20, box, .55, 3, .1, 1, .6, SONG); pad(21, 1, 'Bm', .22, 3, 0, att=.3); tune(3, 21, box, .55, 3, .1, 1, .6, SONG); tune(3, 21, flute, .40, 3, -.3, book=SONG); arp(21, 'Bm', harp, .32, 3)
gl(22, 'Em', .46); pad(22, 1, 'Em', .40, 3, 0); tune(6, 22, soft, .50, 3, -.2); tune(6, 22, flute, .5, 3, .2); drums(22, .3, 'X.......X...x...', .4)
dv = ev('c4', 'dive'); pad(23, 1, 'Asus', .46, 3, 0, trem=10.); roll(23 * BAR, dv, .1, .4, 48); gliss(100, 52, dv - .1, 1.2, .5, root=65); rise(24 * BAR, 1.8, 1.)
# 24-28: the crystal gorge, fast and bright, in G; then the light goes
crash(24 * BAR, .95)
for i, (b, c) in enumerate(((24, 'D'), (25, 'Bm'), (26, 'G'))):
    drive(b, c, .58, 5); drums(b, .95, 'X..xX.x.X..xX.xx', .9); tune(i, b, horn, .95, -7, .15); tune(i, b, soft, .80, 5, -.25); tune(i, b, warm, .55, -7, .3); pad(b, 1, c, .36, 5, 12); arp(b, c, celesta, .42, 17, (1, 3, 5, 2, 4, 6, 3, 5) * 2, .25, .6); put('music', timp(43 if b != 25 else 40, .7), b * BAR)
drive(27, 'Gm', .50, 0); drums(27, .8, 'X..xX.x.X..x.x..', .5); pad(27, 1, 'Eb', .40, 0, 0, trem=10.); tune(0, 27, horn, .7, -7 - 5, .15); dk = ev('d3', 'dark')
for i in range(8): put('music', soft(43 + (0, 7, 12, 7)[i % 4], .13, .44 * (1 - i / 9)), 28 * BAR + i * B / 4, .25)
pad(28, .9, 'Dim', .40, 0, 0, att=.1, rel=1.0, trem=6.); put('music', boom(.8, 33, 4.), dk, 0, 1, .6)
# 29-36: the dark
def drone(b, n, v, m=26): u = U(n * BAR); put('music', sum(np.sin(TAU * hz(m) * k * (1 + .002 * j) * u + j) / k ** 1.2 for k in (1, 2, 3, 4) for j in range(3)) * sm(0, 1.2, u) * (1 - sm(n * BAR - 1, n * BAR, u)) * v * .10, b * BAR, 0, 1, .5)
drone(29, 2.1, .55); put('music', bowed(98, 3.6, .10, 3, 1.2, 1., 1.4), 29 * BAR + .4, .4, 1, .9); [put('music', piano(m, .8, .34), 29 * BAR + w, -.2, 1, .9) for m, w in ((74, 1.0), (81, 1.65), (80, 2.3))]; put('music', timp(26, .4, 2.), ev('e1', 'touch'), 0, 1, .7)
w = ev('e2', 'glow'); drone(31, 1.1, .8); pad(31, 1, 'Dim', .34, 0, 0, trem=7., att=.8); put('music', boom(.65, 30), w, 0, 1, .5); [put('music', timp(38, .30 + .1 * i, .9), w + .12 + i * .625, 0, 1, .4) for i in range(3)]
drone(32, 2.0, .9, 25); w = ev('e3', 'eye'); rise(w, 1.1, .5); [put('music', bowed(m, 3.2, .34, 6, .25, .6, 1., trem=12.), w - .05, -.3 + .1 * i, 1, .6) for i, m in enumerate((50, 56, 59, 65, 71, 74))]; put('music', boom(.9, 32), w, 0, 1, .6); voices(32.5, 1.3, (62, 63, 68), .36, 0)
for i in range(6): put('music', timp(38, .25 + .07 * i, .9), 33 * BAR + i * B * (1 if i < 3 else 1) * .66, 0, 1, .4)
r = ev('e4', 'roar'); pad(34, .35, 'Dim', .40, 0, 0, trem=13.); roll(34 * BAR, r, .3, .8, 38)
sg = ev('e4', 'surge'); snap = ev('e4', 'snap')
for w, v in ((r, 1.0), (sg, .8)): put('music', boom(v, 34), w, 0, 1, .4); [put('music', horn(m, .9, 1.0 * v), w, -.2 + .1 * i, 1, .5) for i, m in enumerate((38, 45, 50, 51, 56))]; put('music', cymbal(2.4, 1.0 * v), w)
q0 = 34 * BAR + 3 * B
for i in range(int((snap - q0) / (B / 4))):
    w = q0 + i * B / 4; k = min(1, i / 20); p = (0, 0, 12, 0, 1, 0, 6, 5)[i % 8]; put('music', soft(38 + p + (3 if i // 16 % 2 else 0), .12, .50 + .25 * k), w, .25, 1, .2); put('music', soft(62 + p + (3 if i // 16 % 2 else 0), .12, .34 + .2 * k), w, -.35, 1, .3)
    if 'X.xXx.X.X.xXx.Xx'[i % 16] != '.': put('music', taiko(56 if 'X.xXx.X.X.xXx.Xx'[i % 16] == 'X' else 80, .8 + .3 * k), w, -.1, 1, .3)
for j, (w, n) in enumerate(((2, (38, 50, 53, 57)), (3.5, (39, 51, 54, 58)), (5, (41, 53, 56, 60)), (6, (42, 54, 57, 61)))): t0 = 34 * BAR + 3 * B + (w - 1) * B; [put('music', horn(m, .42, 1.05), t0, -.3 + .2 * i, 1, .45) for i, m in enumerate(n) if t0 < snap - .3]
put('music', boom(1.0, 40), snap, 0, 1, .6); put('music', cymbal(3., 1.1), snap); [put('music', bowed(m, 1.6, .22, 3, .3, .8, 1.4, trem=7.), snap + .5, .3, 1, .9) for m in (74, 81)]
# 37-42: the island and the little star; the heart beats once a beat
for i in range(20): v = .16 + .010 * i; put('music', taiko(46, v, 1.), 37 * BAR + i * B, 0, 1, .3); put('music', taiko(42, v * .6, .9), 37 * BAR + i * B + .22 * B, 0, 1, .3)
pad(37, 1, 'Bm', .20, 0, 0, att=.8, dark=1.5); pad(38, 1, 'G', .24, 0, 0, att=.5, dark=1.5); [put('music', bowed(m, d * B, .52, 2, .16, .4, 1.15, .006), 37 * BAR + w * B, -.15, 1, .6) for m, w, d in ((54, 1, 1), (62, 2, 2), (61, 4, 1), (59, 5, 2.6))]
for i, (b, c) in enumerate(((39, 'D'), (40, 'Bm'))): tune(i, b, piano, .60, 0, .05, 1.1, .55); arp(b, c, piano, .26, -12, (1, 2, 3, 2, 1, 2, 3, 2)); pad(b, 1, c, .24 + .06 * i, 0, 0, att=.4, dark=1.4); tune(i, b, flute, .22 + .14 * i, 0, -.3)
pad(41, 1, 'Gm', .42, 0, 0, trem=9., att=.15); pad(41, 1, 'Dim', .26, 0, 0, trem=6., att=.6); put('music', boom(.75, 32), ev('f3', 'rise') + .1, 0, 1, .6); roll(41 * BAR + 1.0, 42 * BAR, .08, .30, 38)
pad(42, 1, 'A', .40, 0, 0, att=.2, trem=10.); pad(42, 1, 'A', .34, 12, 0, att=1.2, trem=12.); voices(42, .95, (69, 73, 76, 81), .55); roll(42 * BAR + .3, 43 * BAR, .10, .95, 45); rise(43 * BAR, 2.3, 1.3); [put('music', celesta(m, 1, .5), ev('f4', 'ignite') + i * .13, -.5 + .09 * i, 1, .8) for i, m in enumerate((69, 73, 76, 81, 85, 88, 93, 97, 100))]
# 43-52: the way up. The tune, whole, then once more a whole tone higher
crash(43 * BAR, 1.2)
for i in range(8):
    b = 43 + i; hot = b == 45 or b >= 48; grand(b, i, SEQ[i], 0, (.90, .92, .96, .92, .98, 1.0, 1.02, 1.0)[i], True, True, True); drums(b, .5 if i < 2 else .8 if not hot else .95, 'X..x..X.x..xX.x.' if not hot else 'X..xX.x.X..xX.xx', .4 if i < 2 else .8)
    if hot: drive(b, SEQ[i], .34)
crash(46 * BAR, .7); crash(48 * BAR, .8)
out = ev('g5', 'out'); rise(out, 1.4, 1.2); roll(50 * BAR, out, .3, .9, 45); crash(out + .02, 1.1); sky = ev('g5', 'sky')
for i, (b, c) in enumerate(((51, 'D'), (52, 'Bm'))): grand(b, i, c, 2, 1.06 - .16 * i, True, True, True); drums(b, .7 - .3 * i, shake=.5)
gliss(60, 100, sky - .75, .75, .45, root=64); put('music', cymbal(4., 1.1), sky); [put('music', celesta(m, 1, .6), sky + i * .09, -.6 + .12 * i, 1, .9) for i, m in enumerate((100, 95, 92, 88, 104, 100, 95, 107))]; put('music', boom(.5, 42), sky, 0, 1, .7)
# 53-56: home
pad(53, 1, 'G', .24, 2, 0, att=.5, dark=1.3); pad(54, 1, 'Em', .24, 2, 0, att=.4, dark=1.3)
for m, w, d in ((76, 0, 1), (83, 1, 2), (81, 3, .5), (80, 3.5, .5), (78, 4, 1), (80, 5, 2), (76, 7, 1)): put('music', box(m, 1, .60), 53 * BAR + w * B, .1, 1, .65)
arp(53, 'G', harp, .30, 2); arp(54, 'Em', harp, .28, 2); [put('music', flute(m, d * B, .46), 54 * BAR + w * B, -.3, 1, .5) for m, w, d in ((78, 0, 1), (80, 1, 1.5), (76, 2.5, 1.5))]
pad(55, 1.5, 'D', .44, 2, 0, att=.25, rel=1.4); pad(55, 1.5, 'D', .22, 14, 0, att=.6, rel=1.4); voices(55, 1.35, (64, 68, 71, 76), .40, 1); put('music', timp(40, .55, 2.6), 55 * BAR, 0, 1, .5); arp(55, 'D', harp, .42, 2, (0, 1, 2, 3, 4, 5, 6, 7))
for m, w in ((76, 1.6), (83, 2.0), (88, 2.6), (95, 3.25)): put('music', celesta(m, 1, .46), 55 * BAR + w, .2, 1, .85)

# ---- the world ----
LEN = {s['id']: s['n'] / 24 for s in E['shots']}; END = lambda i: S[i] + LEN[i]
shot = lambda i: sm(S[i] - .05, S[i] + .12, t) * (1 - sm(END(i) - .1, END(i) + .1, t))
over = lambda **ids: sum(g * shot(i) for i, g in ids.items())
def bed(colour, env, seed, g):
    for c in (0, 1): BUS['fx'][c] += (filt(np.random.default_rng(seed + c).standard_normal(N), colour) * env * slow(1.3, seed + 5 + c, .55, 1.) * g).astype('f4')
bed(band(380, 1.1), over(a1=.5, a2=.5, a3=.3, a4=.9, a5=.6, b1=1.5, b2=.8, b4=.5, c1=.25, c2=.5, c3=.15, c4=.6, d1=1.3, d2=1.3, d3=.9, g2=1.4, g3=.8, g4=1.4, g5=.5, h1=.3, h2=.45), 11, .050)      # wind
bed(lambda f: band(1500, 1.7)(f) + .9 * band(260, 1.1)(f), over(a1=.10, a2=.7, a3=.12, a4=.7, a5=.35, b1=.8, b2=1.5, b3=2.0, b4=1.1, c1=.10, g4=.8, g5=.14, h1=.10, h2=.12), 33, .042)     # the falls
bed(lambda f: band(110, .7)(f) + .3 * band(500, .8)(f), over(d3=.2, e1=.9, e2=1., e3=1., e4=.8, f1=.6, f2=.35, f3=.7, f4=.3, g1=.3), 51, .050)       # the breath of a very big room
bed(band(700, .7), over(e4=1.6, f1=.35, f3=1.2, g1=.6) * slow(1.1, 61, .2, 1.), 63, .040)                                                         # the lake
cr = np.zeros(N)                                                          # crickets on the meadow
for f, r, sd in ((4300, 17, 1), (4750, 19, 2)): cr += np.sin(TAU * f * t) * np.maximum(0, np.sin(TAU * r * t)) ** 3 * (slow(1.6, 60 + sd) > .45)
BUS['fx'] += (filt(cr, low(9000)) * over(a1=.8, a3=1., a5=.6, g5=.4, h1=.9, h2=.8) * .0085).astype('f4')
def whoosh(when, sec, c0, c1, v, pan0=-.5, pan1=.5, peak=.5, send=.35):
    u = U(sec); x = noise(sec + .01)[:len(u)]; q = u / sec; a = filt(x, band(c0, .8)); b = filt(x, band(c1, .8)); y = (a * (1 - q) + b * q) * np.where(q < peak, sm(0, peak, q), 1 - sm(peak, 1, q)); p = (pan0 + (pan1 - pan0) * q + 1) * np.pi / 4; put('fx', np.vstack([y * np.cos(p), y * np.sin(p)]) * 1.3, when, 0, v, send)
def thump(when, f, v, d=9., pan=0.): u = U(1.2); put('fx', np.sin(TAU * f * (u + .02 * (1 - np.exp(-u * 25)))) * np.exp(-u * d) * np.minimum(1, u / .003), when, pan, v, .4)
def ding(f, when, v, pan=0., d=6., send=.6): put('fx', struck(f, 1.6, [(1, 1), (2.76, .4), (5.4, .2)], d) * v, when, pan, 1, send)
def flap(a, b, rate, v, pan=0.):                                           # wings: soft puffs of air
    w = a
    while w < b: put('fx', filt(noise(.09), band(420, .9)) * np.hanning(int(.09 * FS)), w, pan, v * rng.uniform(.8, 1.1), .25); w += 1 / rate * rng.uniform(.96, 1.04)
def pip(when, notes, v=.05, pan=0., send=.4):                              # Pip says something: short whistled syllables
    for f0, f1, a, d in notes: u = U(d); q = u / d; ph = TAU * np.cumsum(f0 * (f1 / f0) ** q * (1 + .02 * np.sin(TAU * 26 * u))) / FS; put('fx', (np.sin(ph) + .30 * np.sin(2 * ph) + .10 * np.sin(3 * ph)) * np.sin(np.pi * q ** .7) ** 1.2, when + a, pan, v * 1.8, send)
# the star falls
whoosh(hit - 2.2, 2.3, 2200, 500, .42, .1, .1, .93); [ding(rng.uniform(2200, 5200), hit - 2.0 + 2.2 * rng.random() ** .6, .020, rng.uniform(-.5, .5), 9) for _ in range(40)]; thump(hit + .06, 44, .8, 3.); w = ev('a2', 'pass'); whoosh(w - .9, 2.2, 1500, 260, .95, 0, .1, .42); thump(w, 48, .6, 4.)
# Pip: asleep, awake, away
for k in range(2): whoosh(S['a3'] + .05 + k * .95, .8, 500, 380, .05, -.1, .1, .4)
pip(ev('a3', 'wake'), ((1100, 1750, 0, .10), (1500, 2300, .14, .13))); pip(ev('a3', 'wake') + 1.35, ((1300, 2100, 0, .34),), .045); flap(ev('a3', 'wake') + .7, ev('a3', 'wake') + 1.2, 11, .10)
pip(J - .85, ((1250, 1050, 0, .12), (1250, 1500, .18, .10))); whoosh(J - .05, 1.7, 420, 900, .45, -.2, .3, .7); pip(J + .15, ((1300, 2500, 0, .30), (2500, 1900, .30, .55)), .055)
whoosh(S['b1'], 7.4, 420, 520, .32, -.4, .4, .3)
whoosh(S['b2'] + 2.5, 1.2, 600, 1500, .5, -.7, .7, .5); pip(S['b2'] + 2.7, ((1500, 2600, 0, .22), (2000, 2900, .26, .30)), .05, .2); w = ev('b3', 'splash'); whoosh(w - .10, 1.5, 1300, 2600, .9, -.2, .2, .14); thump(w, 58, .6, 7); pip(w + .55, ((1700, 2500, 0, .10), (1900, 2700, .13, .10), (2100, 2900, .26, .16)), .05); flap(S['b4'] + 2.5, END('b4'), 5, .10)
# the garden answers in bells, the gorge in glass
PENTA = [65 + k for k in (0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24)]
for a, b, n, v in ((S['c1'] + 1.6, END('c1'), 26, .020), (S['c2'], END('c2'), 44, .026), (S['c4'], S['c4'] + 3.6, 30, .022), (S['g3'], END('g3'), 60, .020)):
    for k in range(n): w = a + (b - a) * (k + rng.random()) / n; m = PENTA[rng.integers(0, 11)] + 12; u = U(.5); put('fx', np.sin(TAU * hz(m) * u * (1 - .03 * np.exp(-u * 40))) * np.exp(-u * 7) * np.minimum(1, u / .004), w, rng.uniform(-.8, .8), v, .8)
L0 = S['c3'] + .75; thump(L0, 120, .30, 10); thump(L0 + .22, 150, .12, 12); [ding(hz(PENTA[k % 11] + 12), L0 + .03 * k, .024, -.5 + .1 * k, 4) for k in range(11)]; flap(S['c3'], L0, 12, .16); pip(L0 + .9, ((1400, 2000, 0, .20), (1700, 2600, .28, .30)), .05); pip(S['c3'] + 3.2, ((1900, 2400, 0, .08), (2000, 2500, .12, .08), (2100, 2700, .24, .14)), .045)
flap(S['c2'], END('c2'), 8, .08); flap(S['c4'], S['c4'] + 3.3, 8, .12); whoosh(dv - .1, 1.6, 500, 1400, .6, -.3, .3, .8)
for a, b, n in ((S['d1'], END('d2'), 26), (S['d3'], S['d3'] + 2.6, 7), (S['g2'], END('g2'), 10)):
    for k in range(n): w = a + (b - a) * (k + .6 * rng.random()) / n; s = rng.choice((-1, 1)); whoosh(w - .14, .34, 900, 1900, rng.uniform(.14, .34), .9 * s, .3 * s, .5, .2); ding(hz(PENTA[rng.integers(3, 11)] + 26), w, rng.uniform(.012, .028), .8 * s, 5, .8)
pip(S['d1'] + 3.2, ((1500, 2700, 0, .20), (2400, 3000, .22, .28)), .05); whoosh(S['d1'] + 3.0, 1.0, 600, 1500, .45, -.8, .8)
for k in range(9): ding(hz(rng.choice(PENTA) + 24), dk - 1.6 + k * .2, .02 * (1 - k / 10), rng.uniform(-.6, .6), 3, 1.)
# the dark: drops, a landing on something warm, a glow, an eye
def drip(w, v, pan): u = U(.16); f = rng.uniform(900, 1700); put('fx', np.sin(TAU * f * (u + 1.6 * u * u)) * np.exp(-u * 32), w, pan, v, 1.)
for k in range(26): drip(rng.uniform(S['e1'], END('e3')) if k < 14 else rng.uniform(S['f1'], END('f3')), rng.uniform(.02, .06), rng.uniform(-.9, .9))
flap(S['e1'], ev('e1', 'touch'), 7, .16); thump(ev('e1', 'touch'), 90, .30, 9); pip(ev('e1', 'touch') + .7, ((1200, 1000, 0, .18),), .035, 0, .9)
def deep(when, notes, v, pan=0., grit=0.):                                 # the big one's voice
    for f0, f1, a, d in notes:
        u = U(d); q = u / d; f = f0 * (f1 / f0) ** sm(0, 1, q) * (1 + .012 * np.sin(TAU * 4.2 * u) * q); ph = TAU * np.cumsum(f) / FS; x = np.sin(ph) + .55 * np.sin(2 * ph + 1) + .30 * np.sin(3 * ph) + .16 * np.sin(4 * ph + 2) + .07 * np.sin(6 * ph)
        if grit: x = np.tanh(x * (1 + grit * (.6 + .4 * np.sin(TAU * 27 * u + 3 * np.sin(TAU * 7 * u))))) + grit * .30 * filt(noise(d + .01)[:len(u)], band(f0 * 6, 1.2)) * (.5 + .5 * np.sin(TAU * 27 * u))
        put('fx', x * np.sin(np.pi * q ** .6) ** 1.1, when + a, pan, v, .8)
deep(ev('e2', 'glow'), ((46, 58, 0, 1.9),), .30); pip(ev('e2', 'glow') + .7, ((1500, 900, 0, .16), (1100, 800, .22, .20)), .04, 0, .8); w = ev('e3', 'eye'); put('fx', filt(noise(.7), band(340, 1.0)) * np.hanning(int(.7 * FS)), w - .1, .2, .5, .5); thump(w + .15, 38, .7, 3.); deep(w + .8, ((40, 52, 0, 2.2),), .30); pip(w + 1.9, ((1800, 1300, 0, .14),), .04, -.4, .8)
deep(r - .15, ((58, 92, 0, 1.0), (92, 50, .8, 1.5), (175, 120, .1, 1.7)), .42, 0, 1.); put('fx', filt(noise(2.4), lambda f: band(130, 1.0)(f) + .4 * band(700, 1.2)(f)) * np.sin(np.pi * U(2.4) / 2.4) ** 1.5, r - .1, 0, 1.0, .5); pip(r + .25, ((1600, 2900, 0, .18), (2900, 2200, .18, .4)), .05); flap(sg, snap, 14, .16)
whoosh(sg - .3, 4.4, 300, 700, .95, 0, 0, .8, .3); [thump(sg + .2 + k * .62, 46, .5, 6) for k in range(6)]; deep(sg + 1.3, ((70, 110, 0, 1.1), (110, 64, 1.0, 1.2)), .30, .2, 1.); thump(snap, 70, 1.0, 12); thump(snap + .03, 42, .9, 4); put('fx', filt(noise(.30), band(900, 1.5)) * np.exp(-U(.30) * 22), snap, 0, 1.1, .7); whoosh(snap + .1, 1.6, 900, 420, .6, .2, -.2, .15); pip(snap + .55, ((2300, 2900, 0, .10), (2500, 2000, .13, .20)), .045, -.2, .8)
# the little star, and a friend
for k in range(18): ding(rng.uniform(1700, 3400), S['f1'] + k * .55 + rng.random() * .2, .012, rng.uniform(-.3, .3), 5, .9)
pip(ev('f2', 'touch') - .3, ((1100, 1400, 0, .22),), .035, 0, .6); pip(S['f2'] + 3.6, ((1000, 1250, 0, .30), (1250, 1100, .34, .36)), .035, 0, .6); w = ev('f3', 'rise'); whoosh(w, 2.2, 260, 700, .95, .2, -.2, .5, .5); thump(w + .3, 40, .7, 3.); deep(w + .5, ((62, 88, 0, 1.8),), .26); pip(w + 1.0, ((1700, 2500, 0, .16),), .045, .2, .7)
w = ev('f4', 'ignite'); whoosh(w - .2, 2.0, 700, 3200, .50, 0, 0, .9); [ding(rng.uniform(2000, 5600), w + 1.7 * rng.random() ** .7, .024, rng.uniform(-.6, .6), 7) for _ in range(50)]; deep(w, ((88, 176, 0, 1.6),), .18)
thump(S['g1'], 40, 1.0, 2.4); whoosh(S['g1'] - .05, 2.6, 2400, 500, .55, 0, 0, .06); deep(S['g1'] + .7, ((110, 165, 0, 1.7), (220, 247, 1.5, 2.1), (294, 370, 1.6, 2.0)), .14); pip(S['g1'] + 1.0, ((1600, 2600, 0, .24), (2100, 3000, .30, .34)), .045, 0, .8)
whoosh(S['g2'], 2.6, 500, 1500, .55, -.3, .3, .5); pip(S['g2'] + .8, ((1700, 2900, 0, .22), (2300, 3200, .26, .30)), .05); whoosh(S['g3'], 5., 350, 800, .40, .2, -.2, .7); whoosh(S['g4'], 5.6, 400, 1300, .55, 0, 0, .94); whoosh(S['g4'] + 2.7, .9, 220, 600, .7, -.8, .8)
thump(out, 46, .9, 3.); whoosh(out - .1, 2.8, 2400, 700, .60, .1, .1, .08); [ding(rng.uniform(1900, 5200), out + 4.2 * rng.random(), .018, rng.uniform(-.7, .7), 6) for _ in range(60)]; whoosh(sky - .1, 2.2, 3000, 1200, .28, -.1, -.1, .08, .8)
sml = ev('h1', 'smile'); flap(S['h1'] + .2, S['h1'] + .6, 9, .08); pip(sml, ((1250, 1700, 0, .16), (1500, 2100, .20, .16), (1700, 1500, .42, .42)), .045); deep(S['h2'] + 1.2, ((165, 247, 0, 1.4), (247, 220, 1.3, 1.6)), .045, 0)      # far below, somebody answers

# ---- the hall, the balance, the master ----
def hall(x, sec, pre, seed, dark):
    n = int(sec * 1.4 * FS); u = np.arange(n) / FS; out = np.zeros((2, N)); M = 1 << int(np.ceil(np.log2(N + n)))
    for c in (0, 1):
        h = np.random.default_rng(seed + c).standard_normal(n); lo = filt(h, low(dark)) * np.exp(-u * 6.9 / sec); hi = filt(h, high(dark)) * np.exp(-u * 6.9 / (sec * .45)) * .55; h = (lo + hi) * np.minimum(1, u / .012); h /= np.sqrt((h ** 2).sum())
        X = np.fft.rfft(x[c], M); X *= np.fft.rfft(np.concatenate([np.zeros(int(pre * FS)), h]), M); out[c] = np.fft.irfft(X, M)[:N]
    return out
rms = lambda x: float(np.sqrt((x ** 2).mean()))
mu = BUS['music'] + 1.05 * hall(BUS['hall'], 2.3, .022, 100, 2600); fx = BUS['fx'] + .9 * hall(BUS['fxhall'], 2.8, .015, 200, 2200); print('music', round(rms(mu), 4), 'effects', round(rms(fx), 4))
ride = track([(0, 1.05), (4, 1.05), (7.4, 1.25), (12.4, 1.25), (17.5, 1.0), (19.9, 1.0), (20.0, 1.22), (27.5, 1.15), (34, 1.10), (37.5, 1.35), (41.5, 1.35), (43, 1.05), (49.9, .98), (55, 1.0), (59.9, 1.08), (60., 1.18), (67.5, 1.12), (72, 1.25), (79.9, 1.15), (85, 1.0), (92.0, 1.10), (92.6, 1.7), (97, 1.7), (99, 1.15), (102.5, 1.0), (105, 1.0), (107.4, 1.10), (107.5, 1.24), (131, 1.24), (132.5, 1.2), (T, 1.2)])       # quiet scenes step back, so that the big ones have room to grow
x = mu / rms(mu) * .105 * ride + fx * .80; x = np.vstack([filt(c, high(28)) for c in x])
db = lambda y: [round(float(v), 1) for v in 10 * np.log10((y[:, :N // 12000 * 12000] ** 2).mean(0).reshape(-1, 12000).mean(1) + 1e-7)]; json.dump({'step': .25, 'music': db(mu / rms(mu) * .105 * ride), 'world': db(fx * .80)}, open(os.path.join(work, 'levels.json'), 'w'))   # for the picture in the page
e = np.sqrt(np.convolve((x ** 2).mean(0)[::48], np.hanning(301) / np.hanning(301).sum(), 'same')); g = np.minimum(1, (.20 / np.maximum(e, 1e-6)) ** .35); x *= np.interp(np.arange(N), np.arange(len(g)) * 48, g)                                 # a gentle compressor
x *= 1.16; p = np.abs(x).max(0); k = 240; q = p[:N // k * k].reshape(-1, k).max(1); q = np.maximum.reduce([np.roll(q, j) for j in range(-3, 4)]); g = np.minimum(1, .86 / np.maximum(q, 1e-6)); g = np.convolve(np.pad(g, 3, 'edge'), np.ones(7) / 7, 'valid'); x *= np.interp(np.arange(N), (np.arange(len(g)) + .5) * k, g); x = np.clip(x, -.89, .89)
x *= np.minimum(1, t / .05) * (1 - sm(T - .5, T - .02, t))
d = (np.clip(x.T, -1, 1) * 8388607 + rng.uniform(-.5, .5, (N, 2))).astype('<i4'); raw = d.reshape(-1).view('u1').reshape(-1, 4)[:, :3].tobytes(); f = wave.open(os.path.join(work, 'sound.wav'), 'wb'); f.setnchannels(2); f.setsampwidth(3); f.setframerate(FS); f.writeframes(raw); f.close(); print('sound.wav', round(T, 2), 's, peak', round(float(np.abs(x).max()), 3), 'rms', round(rms(x), 3))
