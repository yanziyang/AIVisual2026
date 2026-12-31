"""Makes the whole soundtrack from numbers: no recordings, no samples, no loops. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/events.json (node src/render.mjs events WORKDIR), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   The score is an original waltz: 120 beats a minute, three beats to a bar, 1 bar = 36 frames. Every cut of the film sits on a bar line.
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; E = json.load(open(os.path.join(work, 'events.json'))); FS = 48000
S = {s['id']: s['start'] for s in E['shots']}; EV = {s['id']: s['ev'] for s in E['shots']}; ev = lambda i, k: S[i] + EV[i][k]
NF = sum(s['n'] for s in E['shots']); N = NF * FS // E['fps']; T = N / FS; t = np.arange(N) / FS; rng = np.random.default_rng(7); B = .5; BAR = 1.5; TAU = 2 * np.pi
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

# ---- the score ----
C = dict(D=(38, 57, 62, 66), Bm=(35, 59, 62, 66), G=(43, 59, 62, 67), A=(45, 57, 61, 64), A7=(45, 57, 61, 67), Fm=(42, 57, 61, 66), Em=(40, 59, 64, 67), DF=(42, 57, 62, 69), Asus=(45, 57, 62, 64), Bb=(34, 58, 62, 65), C=(36, 55, 60, 64), Gm=(43, 58, 62, 67))
up = lambda c, k: tuple(m + k for m in C[c])
# the tune, one list per bar: (pitch, beats)
TUNE = [[(81, 2), (78, 1)], [(79, .5), (78, .5), (76, 1), (74, 1)], [(71, 1), (74, 1), (79, 1)], [(78, 2), (76, 1)], [(81, 2), (85, 1)], [(83, .5), (81, .5), (78, 1), (74, 1)], [(76, 1), (79, 1), (83, 1)], [(81, 1.5), (79, .5), (76, 1)], [(83, 2), (81, 1)], [(81, 1), (78, 1), (74, 1)], [(79, 1), (76, .5), (78, .5), (73, 1)], [(74, 3)]]
def tune(k, b, ins, v, sh=0, pan=0., legato=1.02, send=.35):
    p = b * BAR
    for m, d in TUNE[k]: put('music', ins(m + sh, d * B * legato, v * (1.06 if p == b * BAR else .94)), p + rng.normal(0, .006), pan, 1, send); p += d * B
def oom(b, ch, v=.5, bass=pizz, chord=piano, sh=0):                         # bass on one, chords on two and three
    c = up(ch, sh); put('music', bass(c[0], .9 * B if bass is pizz else B * 2.6, v * 1.35), b * BAR, -.1)
    for j in (1, 2):
        for m in c[1:]: put('music', chord(m, .30, v * (.62 if j == 1 else .52)), (b + j / 3) * BAR + rng.normal(0, .005), .15, 1, .3)
def pad(b, n, ch, v, sh=0, oct_=0, ins=bowed, **k):
    for i, m in enumerate(up(ch, sh)): put('music', ins(m + (oct_ if i else 0), n * BAR, v * (1.15 if i == 0 else .8), **k), b * BAR, 0, 1, .4)
def arp(b, ch, ins, v, sh=0, pat=(1, 2, 3, 4, 3, 2), div=.5, pan=.3):
    c = up(ch, sh); c = [*c, c[1] + 12, c[2] + 12, c[3] + 12]
    for i, k in enumerate(pat): put('music', ins(c[k], .6, v * (1.1 if i == 0 else .85)), b * BAR + i * div * B, pan * (-1) ** i, 1, .45)
soft = lambda m, s, v: bowed(m, s, v, 6, .07, .25); warm = lambda m, s, v: bowed(m, s, v, 6, .10, .3, 1.25)

# a morning in the meadow, 0-17
for b, c in ((0, 'D'), (1, 'G'), (2, 'D'), (3, 'A7')): arp(b, c, celesta, .55, 12); pad(b, 1, c, .32, 0, 12, dark=1.3, att=.4)
put('music', flute(74, 1.0, .5), 1 * BAR + .5, -.25); put('music', flute(79, .5, .5), 2 * BAR - .0, -.25); put('music', flute(78, 1.0, .55), 2 * BAR + .5, -.25)
for i, m in enumerate((76, 79, 78, 76, 73, 76)): put('music', flute(m, .27, .5), 3 * BAR + i * .25, -.25)
SEQ = ['D', 'Bm', 'G', 'A', 'Fm', 'Bm', 'Em', 'A7', 'G', 'DF', 'Em']
for i, c in enumerate(SEQ):
    b = 4 + i; oom(b, c, .46 + .018 * i); tune(i, b, piano, .62 + .02 * i, 0, .05)
    if i >= 4: tune(i, b, flute, .44, 0, -.35)
    if i >= 7: pad(b, 1, c, .30 + .07 * (i - 7), 0, 0); tune(i, b, soft, .40 + .05 * (i - 7), -12, -.2)
gliss(62, 93, ev('a6', 'snap') - .12, .42, .5)
pad(15, .95, 'Asus', .55, 0, 0, trem=11.); pad(15, .95, 'A7', .3, 12, 0, trem=11.); lp = ev('a7', 'leap')
for i in range(14): put('music', timp(45, .10 + .035 * i, .5), 15 * BAR + i * .103, 0)
put('music', cymbal(1.35, .8, True), 15 * BAR + .08); put('music', bowed(93, 1.7, .20, 4, .5, .8, 1.4), lp + .05, .2, 1, .7); put('music', celesta(86, 1, .6), lp + .12, .3, 1, .8); put('music', celesta(93, 1, .5), lp + .42, -.3, 1, .8); put('music', celesta(98, 1, .4), lp + .72, .3, 1, .8)
gliss(98, 50, 17 * BAR - .25, 1.6, .42, sc=(0, 2, 4, 7, 9))
# the dive and the sea, 18-35. From here to the climb the tune stands a fourth higher
for b, c in ((18, 'Bm'), (19, 'G')):
    pad(b, 1, c, .55, 0, 0, trem=9.); c4 = up(c, 12)
    for i in range(12): put('music', soft([c4[1], c4[2], c4[3], c4[2]][i % 4] + (0 if i < 6 else (3 if c == 'Bm' else 0)), .13, .42 + .02 * i), b * BAR + i * .125, -.2 + .04 * i)
put('music', timp(38, .9), 18 * BAR); put('music', timp(43, .7), 19 * BAR); pad(20, 1, 'A7', .62, 5, 0); gliss(57, 98, 20 * BAR + .35, 1.1, .55, root=67); put('music', cymbal(1.4, 1., True), 20 * BAR + .08)
for i in range(9): put('music', timp(38, .25 + .06 * i, .6), 20 * BAR + .4 + i * .12)
def grand(b, k, c, sh, v=.8, ch=False, brass=True, bells=False):                 # everybody plays
    pad(b, 1, c, v * .60, sh, 0); pad(b, 1, c, v * .32, sh, 12); oom(b, c, v * .62, bowed, piano, sh)
    tune(k, b, soft, v * .78, sh, -.25); tune(k, b, soft, v * .62, sh + 12 if sh + max(m for m, _ in TUNE[k]) < 87 else sh, -.05); tune(k, b, warm, v * .62, sh - 12, .3); arp(b, c, harp, v * .5, sh, (1, 2, 3, 4, 5, 6), pan=.5)
    if brass: tune(k, b, horn, v * .55, sh - 12, .2); put('music', timp(up(c, sh)[0] if up(c, sh)[0] > 37 else up(c, sh)[0] + 12, v * .55), b * BAR)
    if ch: [put('music', choir(m, BAR, v * .75), b * BAR, 0, 1, .55) for m in up(c, sh + 12)[1:]]
    if bells: tune(k, b, celesta, v * .6, sh + 12, .4)
put('music', cymbal(3.2, 1.0), 21 * BAR)
for i, (b, c) in enumerate(zip(range(21, 25), SEQ)): grand(b, i, c, 5, .86, bells=i % 2 == 0)
for i, b in ((4, 25), (5, 26), (6, 27)):                                    # the train gives the rhythm
    grand(b, i, SEQ[i], 5, .74, brass=i != 4)
    for j in range(6): put('music', filt(noise(.09), band(5200, .9)) * np.exp(-U(.09) * 48) * (.5 if j % 2 == 0 else .28), b * BAR + j * .25, .3, .30)
for i, b in ((7, 28), (8, 29), (9, 30), (10, 31)):                          # over the roofs: light feet
    oom(b, SEQ[i], .55, pizz, pizz, 5); tune(i, b, flute, .62, 5, -.3); tune(i, b, pizz, .55, 5, .2); arp(b, SEQ[i], celesta, .28, 17, (1, 3, 2, 4, 3, 5))
oom(32, 'D', .5, pizz, pizz, 5); tune(11, 32, flute, .55, 5, -.3); pad(32, 1, 'D', .35, 5, 0); gliss(67, 91, 32 * BAR + .55, .7, .4, root=67)
for i, (b, c, r) in enumerate(((33, 'C', 60), (34, 'D', 62), (35, 'A', 64))):          # the climb: C, D, E
    k = 7 if c == 'A' else 0; pad(b, 1, c, .50 + .10 * i, k, 0); pad(b, 1, c, .26 + .07 * i, k + 12, 0); put('music', timp(r - 24 + 12, .5 + .12 * i), b * BAR)
    for j, d in enumerate((0, 4, 7, 12, 11, 12)): put('music', soft(r + 12 + d, .27, .50 + .05 * i), b * BAR + j * .25, -.2); put('music', horn(r + d, .27, .40 + .07 * i), b * BAR + j * .25, .25)
put('music', cymbal(1.45, .8, True), 35 * BAR)
# inside the cloud, 36-37; above it, 38-40
pad(36, 2.05, 'Bb', .42, 0, 0, trem=7.); [put('music', choir(m, 2.9, .30, 1), 36 * BAR + .1, 0, 1, .8) for m in (58, 65, 69)]; put('music', celesta(89, 1, .3), 36 * BAR + .5, .4, 1, .9); put('music', celesta(88, 1, .3), 37 * BAR, -.4, 1, .9); put('music', cymbal(1.2, .7, True), 38 * BAR + EV['c2']['burst'] - 1.22)
for b, c, v in ((38, 'D', .55), (39, 'Bb', .62), (40, 'C', .70)):
    pad(b, 1, c, v * .8, 0, 12); [put('music', choir(m, BAR, v * .62), b * BAR + (.3 if b == 38 else 0), 0, 1, .7) for m in up(c, 0)[1:]]; arp(b, c, harp, v * .7, 0, (1, 2, 3, 4, 5, 6))
for m, w, d in ((69, 0., 1), (74, .5, .5), (76, .75, .5), (78, 1.0, 2.9), (77, 3, .5), (74, 3.5, 1.0), (72, 4.5, .5), (76, 5.0, .5), (79, 5.5, .5)): put('music', horn(m - 12 if m > 76 else m, d * .5 if d < 2 else 1.0, .6), 38 * BAR + w * .5 , .2, 1, .6)
# the whale rises, 41-44
pad(41, 1, 'Gm', .30, 0, 0, trem=8.); pad(42, 1, 'Bb', .46, 0, 0, trem=10.)
for i in range(22): put('music', timp(38, .06 + .030 * i, .6), 41.35 * BAR + i * .112)
put('music', cymbal(2.3, 1.2, True), 43 * BAR - 2.3); put('music', cymbal(4., 1.3), 43 * BAR); put('music', timp(38, 1.5, 3.), 43 * BAR); put('music', timp(26, 1.2, 3.), 43 * BAR)
grand(43, 0, 'D', 0, 1.0, True); grand(44, 1, 'Bm', 0, .92, True)
# the eye, 45-46: almost nothing
pad(45, 2, 'G', .30, 0, 0, att=.6, rel=.8, dark=1.4); [put('music', choir(m, 2.6, .22, 1), 45 * BAR + .2, 0, 1, .8) for m in (62, 67, 71)]
for m, w, d in ((50, .5, 1.5), (55, 2, 1), (59, 3, 1), (57, 4, 2)): put('music', bowed(m, d * B, .55, 2, .14, .4, 1.1, .006), 45 * BAR + w * B, -.15, 1, .5)
# the garden, the post box, the way down, 47-56
for i, (b, c) in enumerate(((47, 'G'), (48, 'DF'), (49, 'Em'))): arp(b, c, harp, .55, 0, (1, 2, 3, 4, 5, 4)); pad(b, 1, c, .30, 0, 0); tune(8 + i, b, flute, .60, 0, -.2); tune(8 + i, b, celesta, .40, 12, .3)
for m, w in ((76, 0), (79, 1), (83, 2)): put('music', box(m + 12, 1, .55), 50 * BAR + w * B, .2, 1, .5)
pad(50, 1, 'A7', .20, 0, 0, att=.5)
for i, m in enumerate((74, 78, 81, 86, 90, 93)): put('music', box(m, 1, .6), 51 * BAR + .06 + i * .07, -.3 + .1 * i, 1, .6)
pad(51, 1, 'D', .34, 0, 0, att=.3)
for i, (b, c, k) in enumerate(((52, 'G', 8), (53, 'A7', 7))): grand(b, k, c, 0, .62, False, False, True)
for i, (b, c, v) in enumerate(((54, 'Bm', .7), (55, 'G', .55), (56, 'A', .34))): pad(b, 1, c, v * .8, 0, 0); [put('music', choir(m, BAR, v * .5, 1), b * BAR, 0, 1, .7) for m in up(c, 0)[1:]]; tune((5, 2, 3)[i], b, horn, v * .6, -12, .2)
gliss(93, 57, 56 * BAR + .3, 1.1, .28)
# the festival, 57-64: the tune on a music box
for i, b in enumerate(range(57, 65)):
    c = SEQ[i]; v = 1 if i < 6 else 1.1; tune(i, b, box, .60 * v, 0, .1, 1., .5); arp(b, c, harp, .30, 0, (0, 2, 3, 4, 3, 2), pan=.25); pad(b, 1, c, .18 + .02 * i, 0, 0, att=.35, dark=1.3)
    if i >= 3: tune(i, b, flute, .36 + .03 * i, 0, -.3)
pad(64, 1, 'A7', .4, 12, 0, trem=10.); put('music', cymbal(1.9, 1.2, True), 65 * BAR - 1.9); gliss(57, 95, 64 * BAR + .55, .9, .55)
for i in range(12): put('music', timp(45, .12 + .06 * i, .5), 64 * BAR + .2 + i * .108)
# the whale over the town, 65-77: the tune once, whole
put('music', cymbal(4., 1.3), 65 * BAR); put('music', timp(38, 1.3, 2.6), 65 * BAR); put('music', timp(26, 1.0, 2.6), 65 * BAR)
for i in range(6): grand(65 + i, i, SEQ[i], 0, 1.0, True, True, True)
put('music', cymbal(3., .9), 69 * BAR)
for i in (6, 7): b = 65 + i; pad(b, 1, SEQ[i], .42, 0, 0); arp(b, SEQ[i], harp, .5, 0, (1, 2, 3, 4, 5, 4)); tune(i, b, flute, .55, 0, -.3); tune(i, b, soft, .45, 0, .2); tune(i, b, celesta, .4, 12, .3)
put('music', cymbal(1.4, .8, True), 73 * BAR - 1.4)
grand(73, 8, 'G', 0, .92, True, True, True); grand(74, 9, 'DF', 0, .84, True, True, True); pad(75, .67, 'Em', .5, 0, 0); pad(75.667, .333, 'A7', .5, 0, 0); tune(10, 75, soft, .6, 0, -.2); tune(10, 75, box, .5, 12, .3); [put('music', choir(m, BAR, .4), 75 * BAR, 0, 1, .7) for m in (59, 64, 67)]
pad(76, 1.25, 'D', .5, 0, 0, rel=1.1); pad(76, 1.25, 'D', .26, 12, 0, rel=1.1); [put('music', choir(m, 2.0, .42, 1), 76 * BAR, 0, 1, .8) for m in (62, 66, 69, 74)]; put('music', timp(38, .8, 2.4), 76 * BAR); gliss(50, 98, 76 * BAR, .9, .45)
for i, m in enumerate((81, 78, 74, 86)): put('music', box(m + (12 if i < 3 else 0), 1, .5), 76.45 * BAR + i * .30, .2, 1, .7)

# ---- the world ----
shot = lambda i, a=0., b=0.: sm(S[i] - .05 + a, S[i] + .12 + a, t) * (1 - sm(S[i] + next(s['n'] for s in E['shots'] if s['id'] == i) / 24 - .1 + b, S[i] + next(s['n'] for s in E['shots'] if s['id'] == i) / 24 + .1 + b, t))
over = lambda ids: sum(g * shot(i) for i, g in ids.items())
def bed(colour, env, seed, g):
    for c in (0, 1): BUS['fx'][c] += (filt(np.random.default_rng(seed + c).standard_normal(N), colour) * env * slow(1.3, seed + 5 + c, .55, 1.) * g).astype('f4')
bed(band(420, 1.1), over(dict(a1=.35, a2=.3, a3=.3, a4=.5, a5=.8, a6=.8, a7=1.1, b1=1.6, b2=.9, b3=.9, b4=.7, b5=.7, b6=1.1, c1=1.2, c2=.8, c3=.7, c4=.4, c5=.6, c6=.25, c7=.6, c8=.8, n1=.4, n4=.3, n5=.5)), 11, .055)       # wind
bed(band(1700, .8), over(dict(a1=.4, a2=.2, a3=.2, a4=.5, a5=1., a6=.5)), 21, .018)                                             # grass
bed(lambda f: band(900, 1.4)(f) + .8 * band(160, .8)(f), over(dict(a7=.25, b1=.9, b2=1., b3=.9, b4=.15)) * slow(.45, 31, .5, 1.1), 33, .055)            # sea
bed(band(600, .8), over(dict(n1=.4, n2=1., n3=.9, n4=.5, n6=.3)) * slow(.8, 41, .1, 1.) ** 2, 43, .05)                          # water at the jetty
def bird(when, pan, v):                                                    # a small meadow bird
    f0 = rng.uniform(2700, 4300)
    for j in range(rng.integers(2, 7)): d = rng.uniform(.05, .11); u = U(d); f = f0 * (1 + rng.uniform(-.12, .16)) * (1 + rng.uniform(-.25, .3) * u / d); put('fx', np.sin(TAU * np.cumsum(f) / FS) * np.sin(np.pi * u / d) ** 2, when + j * rng.uniform(.09, .14), pan, v, .5)
for k in range(26): bird(rng.uniform(0, 19), rng.uniform(-.9, .9), rng.uniform(.012, .035))
def gull(when, pan, v): d = rng.uniform(.28, .5); u = U(d); f = rng.uniform(950, 1300) * (1 + .5 * np.sin(np.pi * np.minimum(1, u / d * 1.3)) - .25 * u / d); ph = TAU * np.cumsum(f) / FS; put('fx', (np.sin(ph) + .6 * np.sin(2 * ph) + .4 * np.sin(3 * ph)) * np.sin(np.pi * u / d) * v, when, pan, 1, .5)
for a, b, n in ((23.5, 27, 3), (32, 37, 8), (42.2, 49, 7), (49.6, 53, 3)):
    for k in range(n): w = rng.uniform(a, b); p = rng.uniform(-.9, .9); g = rng.uniform(.010, .026); [gull(w + j * .42, p, g * (1 - .2 * j)) for j in range(rng.integers(1, 4))]
def ding(f, when, v, pan=0., d=6.): put('fx', struck(f, 1.2, [(1, 1), (2.76, .5), (5.4, .3), (8.9, .12)], d) * v, when, pan, 1, .4)
for j in range(2): [ding(2350 * (1 + .01 * (k % 2)), ev('a1', 'bell') + j * .34 + k * .045, .085, .2) for k in range(5)]        # the bicycle bell
for i, r in dict(a1=12, a2=13, a3=13, a4=14, a5=17, a6=19).items():                    # the freewheel
    e = S[i] + next(s['n'] for s in E['shots'] if s['id'] == i) / 24; w = S[i]
    while w < e: put('fx', filt(noise(.012), band(4200, .5)) * np.exp(-U(.012) * 500), w, rng.uniform(-.1, .2), .05, .1); w += 1 / r
def whoosh(when, sec, c0, c1, v, pan0=-.5, pan1=.5, peak=.5):
    u = U(sec); x = noise(sec + .01)[:len(u)]; q = u / sec; a = filt(x, band(c0, .8)); b = filt(x, band(c1, .8)); y = (a * (1 - q) + b * q) * np.where(q < peak, sm(0, peak, q), 1 - sm(peak, 1, q)); p = (pan0 + (pan1 - pan0) * q + 1) * np.pi / 4; put('fx', np.vstack([y * np.cos(p), y * np.sin(p)]) * 1.3, when, 0, v, .35)
def thump(when, f, v, d=9., pan=0.): u = U(1.2); put('fx', np.sin(TAU * f * (u + .02 * (1 - np.exp(-u * 25)))) * np.exp(-u * d) * np.minimum(1, u / .003), when, pan, v, .3)
w = ev('a6', 'snap'); thump(w, 85, .35, 16); put('fx', filt(noise(.16), band(1300, 1.3)) * np.exp(-U(.16) * 34), w, 0, .55, .3); thump(w + .16, 70, .2, 16); whoosh(w - .15, .7, 300, 900, .30)
whoosh(lp - .1, 1.6, 500, 220, .35, .3, -.4, .25); whoosh(S['b1'], 2.9, 350, 1500, .62, 0, 0, .85); w = ev('b1', 'splash'); whoosh(w - .05, 1.3, 1400, 700, .5, -.3, .5, .12); thump(w, 60, .35, 8)
whoosh(ev('b3', 'arch') - .45, .8, 260, 700, .70, -.8, .8, .5); whoosh(ev('b3', 'arch') + .1, .6, 260, 600, .35, .6, -.6, .5)
w = ev('b3', 'whistle')                                                    # the steam engine
for a, d in ((0, .28), (.40, .85)): u = U(d); e = np.minimum(1, u / .05) * np.minimum(1, (d - u) / .12); put('fx', sum(np.sin(TAU * f * u * (1 + .004 * np.sin(33 * u))) for f in (587, 740, 880)) * e + filt(noise(d + .01)[:len(u)], band(2600, .8)) * e * .5, w + a, .5, .030, .7)
for k in range(20): put('fx', filt(noise(.17), band(520, 1.)) * np.exp(-U(.17) * 20), S['b3'] + k * .1875, .6 - .05 * k, .15 * (1 - k / 26) * (1.3 if k % 4 == 0 else .8), .5)
for k, m in enumerate((74, 69, 71, 66, 74, 69, 78)): put('fx', struck(hz(m), 3.2, [(.5, .4), (1, 1), (1.19, .45), (1.56, .3), (2, .5), (2.66, .25), (4.1, .12)], 1.1), ev('b4', 'bells') + k * .5, .35, .055, .8)
def deep(when, notes, v, pan=0.):                                          # the whale: slow glides in a huge space
    for f0, f1, a, d in notes: u = U(d); q = u / d; f = f0 * (f1 / f0) ** sm(0, 1, q) * (1 + .012 * np.sin(TAU * 4.2 * u) * q); ph = TAU * np.cumsum(f) / FS; put('fx', (np.sin(ph) + .55 * np.sin(2 * ph + 1) + .30 * np.sin(3 * ph) + .16 * np.sin(4 * ph + 2) + .07 * np.sin(6 * ph)) * np.sin(np.pi * q ** .8) ** 1.2, when + a, pan, v, 1.)
deep(ev('c1', 'hum'), ((62, 78, 0, 1.9), (93, 104, .5, 1.6)), .085); w = 38 * BAR + EV['c2']['burst']; whoosh(w - .3, 1.8, 300, 1300, .45, 0, 0, .2)
w = ev('c3', 'breach'); u = U(4.5); put('fx', filt(noise(4.51)[:len(u)], lambda f: band(75, .9)(f) * 1.6 + band(420, 1.2)(f) * .5) * sm(0, .20, u / 4.5) * (1 - sm(.35, 1, u / 4.5)), w - .2, 0, .95, .5); thump(43 * BAR, 42, .6, 2.6); deep(43 * BAR + .5, ((110, 185, 0, 1.6), (185, 147, 1.3, 1.6)), .14)
deep(ev('c4', 'song'), ((98, 147, 0, 1.2), (196, 165, 1.0, 1.6)), .22); w = ev('c6', 'drop')
for a, f, v in ((0, 210, .22), (.05, 160, .18), (.13, 240, .10)): thump(w + a, f, v, 30)
ding(1568, w + .16, .05, .2, 3.); ding(2093, w + .30, .05, .3, 3.)
for k, (f, a) in enumerate(((1150, 0), (1380, .17), (1700, .36))): u = U(.11); put('fx', np.sin(TAU * np.cumsum(f * (1 + .5 * np.sin(np.pi * u / .11))) / FS) * np.sin(np.pi * u / .11) ** 1.5, ev('c7', 'laugh') + a, -.45, .045, .3)      # the fox is pleased
whoosh(ev('c8', 'dive') - .9, 2.6, 700, 180, .8, -.4, 0, .5); deep(S['c8'] + .8, ((147, 98, 0, 2.0),), .12)
cr = np.zeros(N)                                                          # crickets
for f, r, sd in ((4300, 17, 1), (4750, 19, 2)): cr += np.sin(TAU * f * t) * np.maximum(0, np.sin(TAU * r * t)) ** 3 * (slow(1.6, 60 + sd) > .45)
BUS['fx'] += (filt(cr, low(9000)) * over(dict(n1=.7, n2=1., n3=.8, n4=.25, n6=.5)) * .0045).astype('f4'); whoosh(ev('n2', 'release') - .1, 1.4, 500, 900, .16, -.1, .1, .3)
deep(ev('n4', 'song'), ((98, 147, 0, 1.6), (147, 220, 1.4, 1.5), (220, 165, 2.7, 2.0)), .20)
def rocket(when, v, pan): whoosh(when - 1.1, 1.1, 1500, 2600, .07 * v, pan, pan, .3); thump(when + .22, 52, .45 * v, 6, pan); put('fx', filt(noise(.5), band(260, 1.3)) * np.exp(-U(.5) * 11), when + .22, pan, .50 * v, .7); [put('fx', filt(noise(.01), band(5200, .7)) * np.exp(-U(.01) * 500), when + .4 + rng.random() * 1.3, pan + rng.uniform(-.3, .3), rng.uniform(.03, .10) * v, .4) for _ in range(46)]
for a, p in ((3.2, -.4), (4.2, 0), (5.1, -.6), (5.8, .3), (6.4, -.4), (7.0, .1), (7.4, .4), (8.0, -.5)): rocket(S['n4'] + a, .9, p)
for a, p in ((.2, -.3), (1.1, .2), (2.3, .4)): rocket(S['n6'] + a, .5, p)

# ---- the hall, the balance, the master ----
def hall(x, sec, pre, seed, dark):
    n = int(sec * 1.4 * FS); u = np.arange(n) / FS; out = np.zeros((2, N)); M = 1 << int(np.ceil(np.log2(N + n)))
    for c in (0, 1):
        h = np.random.default_rng(seed + c).standard_normal(n); lo = filt(h, low(dark)) * np.exp(-u * 6.9 / sec); hi = filt(h, high(dark)) * np.exp(-u * 6.9 / (sec * .45)) * .55; h = (lo + hi) * np.minimum(1, u / .012); h /= np.sqrt((h ** 2).sum())
        X = np.fft.rfft(x[c], M); X *= np.fft.rfft(np.concatenate([np.zeros(int(pre * FS)), h]), M); out[c] = np.fft.irfft(X, M)[:N]
    return out
rms = lambda x: float(np.sqrt((x ** 2).mean()))
mu = BUS['music'] + 1.05 * hall(BUS['hall'], 2.3, .022, 100, 2600); fx = BUS['fx'] + .9 * hall(BUS['fxhall'], 2.8, .015, 200, 2200); print('music', round(rms(mu), 4), 'effects', round(rms(fx), 4))
ride = track([(0, .95), (5.5, .95), (6, .76), (15, .80), (22, .80), (31.3, 1.10), (31.5, 1.22), (37.5, 1.15), (42, .92), (49, .92), (54, .85), (60, .95), (64.4, 1.05), (67.4, 1.), (67.6, .78), (78, .85), (85.4, .80), (94, .82), (97.4, 1.16), (106.4, 1.), (109.4, 1.08), (T, 1.)])       # the quiet scenes step back, so that the title and the whale have room to grow
x = mu / rms(mu) * .115 * ride + fx * .62; x = np.vstack([filt(c, high(28)) for c in x])
db = lambda y: [round(float(v), 1) for v in 10 * np.log10((y[:, :N // 12000 * 12000] ** 2).mean(0).reshape(-1, 12000).mean(1) + 1e-7)]; json.dump({'step': .25, 'music': db(mu / rms(mu) * .115 * ride), 'world': db(fx * .62)}, open(os.path.join(work, 'levels.json'), 'w'))   # for the picture in the page
e = np.sqrt(np.convolve((x ** 2).mean(0)[::48], np.hanning(301) / np.hanning(301).sum(), 'same')); g = np.minimum(1, (.20 / np.maximum(e, 1e-6)) ** .35); x *= np.interp(np.arange(N), np.arange(len(g)) * 48, g)                                 # a gentle compressor
x *= 1.16; p = np.abs(x).max(0); k = 240; q = p[:N // k * k].reshape(-1, k).max(1); q = np.maximum.reduce([np.roll(q, j) for j in range(-3, 4)]); g = np.minimum(1, .86 / np.maximum(q, 1e-6)); g = np.convolve(np.pad(g, 3, 'edge'), np.ones(7) / 7, 'valid'); x *= np.interp(np.arange(N), (np.arange(len(g)) + .5) * k, g); x = np.clip(x, -.89, .89)
x *= np.minimum(1, t / .05) * (1 - sm(T - .5, T - .02, t))
d = (np.clip(x.T, -1, 1) * 8388607 + rng.uniform(-.5, .5, (N, 2))).astype('<i4'); raw = d.reshape(-1).view('u1').reshape(-1, 4)[:, :3].tobytes(); f = wave.open(os.path.join(work, 'sound.wav'), 'wb'); f.setnchannels(2); f.setsampwidth(3); f.setframerate(FS); f.writeframes(raw); f.close(); print('sound.wav', round(T, 2), 's, peak', round(float(np.abs(x).max()), 3), 'rms', round(rms(x), 3))
