"""Makes the whole soundtrack from numbers: no recordings, no samples, no loops. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/events.json (node src/render.mjs events WORKDIR), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   The score is an original foxtrot, "Last Dance": 120 beats a minute, four beats to a bar, one bar = 2 seconds = 48 frames.
   It starts as a scratchy gramophone record inside the scene and turns into a full orchestra when the lights come on.
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; E = json.load(open(os.path.join(work, 'events.json'))); FS = 48000
S = {s['id']: s['start'] for s in E['shots']}; DUR = {s['id']: s['dur'] for s in E['shots']}; EV = {s['id']: s['ev'] for s in E['shots']}; ev = lambda i, k: S[i] + EV[i][k]
T = E['end']; N = int(round(T * FS)); t = np.arange(N) / FS; rng = np.random.default_rng(7); B = .5; BAR = 2.; TAU = 2 * np.pi
sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1)); hz = lambda m: 440 * 2 ** ((m - 69) / 12); U = lambda sec: np.arange(int(sec * FS)) / FS
BUS = {k: np.zeros((2, N), 'f4') for k in ('music', 'hall', 'gram', 'gramhall', 'fx', 'fxhall')}      # orchestra, gramophone and effects, each with a reverberant half

def put(bus, x, when, pan=0., g=1., send=.35):
    x = np.atleast_2d(x); x = np.vstack([x, x]) if len(x) == 1 else x; i = int(round(when * FS)); j = max(0, -i); n = min(x.shape[1], N - i); a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    if n > j:
        for c, w in ((0, np.cos(a)), (1, np.sin(a))): y = x[c, j:n] * (g * w * 1.414); BUS[bus][c, i + j:i + n] += y * (1 - .5 * send); BUS[{'music': 'hall', 'gram': 'gramhall'}.get(bus, 'fxhall')][c, i + j:i + n] += y * send
def filt(x, g): n = 1 << int(np.ceil(np.log2(len(x) + 2048))); return np.fft.irfft(np.fft.rfft(x, n) * g(np.fft.rfftfreq(n, 1 / FS)), n)[:len(x)]
low = lambda c, p=2: (lambda f: 1 / (1 + (f / c) ** (2 * p))); high = lambda c, p=2: (lambda f: 1 - 1 / (1 + (f / c) ** (2 * p))); band = lambda c, w: (lambda f: np.exp(-(np.log2(np.maximum(f, 1) / c) / w) ** 2))
def slow(rate, seed, lo=0., hi=1.): k = np.random.default_rng(seed).random(int(T * rate) + 4); x = np.arange(0, N + 64, 64) / FS * rate; i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f); return np.interp(np.arange(N), np.arange(len(x)) * 64, lo + (hi - lo) * (k[i] * (1 - f) + k[i + 1] * f))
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

# two voices of a dance band
@kept
def clar(m, sec, v): f = hz(m); s = sec + .07; u = U(s); vb = .0030 / (TAU * 5.3) * np.cos(TAU * 5.3 * u) * sm(.14, .4, u); ph = TAU * f * (u - vb); e = np.minimum(1, u / .035) * (1 - sm(sec - .02, s, u)); return sum(a * np.sin(k * ph) for k, a in ((1, 1), (2, .06), (3, .42), (4, .05), (5, .22), (7, .11), (9, .05)) if f * k < 9000) * e * v * .16
@kept
def mute(m, sec, v): f = hz(m); s = sec + .06; u = U(s); vb = .0035 / (TAU * 5.6) * np.cos(TAU * 5.6 * u) * sm(.12, .35, u); ph = TAU * f * (u - vb); e = np.minimum(1, u / .02) * (1 - sm(sec - .02, s, u)) * (.75 + .25 * np.exp(-u * 9)); return sum(np.sin(k * ph + k) * (np.exp(-((f * k - 1500) / 700) ** 2) + .16 / k) for k in range(1, 16) if f * k < 8000) * e * v * .15
@kept
def tuba(m, sec, v): f = hz(m); s = sec + .08; u = U(s); e = np.minimum(1, u / .03) * (1 - sm(sec, s, u)) * np.exp(-u * 1.1); return sum(np.sin(TAU * f * k * u) * a for k, a in ((1, 1), (2, .6), (3, .32), (4, .15), (5, .07))) * e * v * .30
def brush(v, sec=.13, c=6200): return filt(noise(sec), band(c, .9)) * np.exp(-U(sec) * 26) * v
def snare(v): x = filt(noise(.16), band(3200, 1.2)) * np.exp(-U(.16) * 30); return (x + .5 * np.sin(TAU * 190 * U(.16)) * np.exp(-U(.16) * 34)) * v
def kick(v): u = U(.28); return np.sin(TAU * 58 * (u + .018 * (1 - np.exp(-u * 40)))) * np.exp(-u * 13) * v

# ---- the score ----
# "Last Dance", eight bars, six bars of bridge: one list per bar, (pitch or None, beats)
TUNE = [[(None, .5), (72, .5), (77, .5), (81, .5), (84, 2)], [(81, 1.5), (78, .5), (81, 1), (74, 1)], [(None, .5), (74, .5), (79, .5), (82, .5), (86, 2)], [(84, 1.5), (82, .5), (79, 1), (76, 1)], [(81, 1.5), (79, .5), (77, 1), (72, 1)], [(80, 1.5), (77, .5), (74, 1), (71, 1)], [(70, 1), (74, 1), (76, 1), (79, 1)], [(77, 3), (None, 1)], [(82, 1.5), (81, .5), (82, 1), (86, 1)], [(85, 1.5), (82, .5), (77, 2)], [(84, 1.5), (81, .5), (77, 1), (81, 1)], [(78, 3), (74, 1)], [(83, 1), (79, 1), (83, 1), (86, 1)], [(84, 3), (82, 1)]]
# bass, fifth, and the chord above
C = dict(F=(41, 48, 57, 60, 62, 65), D7=(38, 45, 57, 60, 62, 66), Gm=(43, 38, 58, 62, 65, 67), C7=(36, 43, 58, 60, 64, 67), Ao=(44, 38, 56, 59, 62, 65), GC=(43, 36, 58, 62, 64, 67), Bb=(46, 41, 58, 62, 65, 67), Bm=(46, 41, 58, 61, 65, 67), G7=(43, 38, 59, 62, 65, 67))
CH = ['F', 'D7', 'Gm', 'C7', 'F', 'Ao', 'GC', 'F', 'Bb', 'Bm', 'F', 'D7', 'G7', 'C7']
swing = lambda p: np.floor(p) + (.5 + .10 if abs(p % 1 - .5) < .01 else p % 1)
def tune(k, when, ins, v, sh=0, pan=0., send=.35, bus='music', slow_=1., legato=.96):
    p = 0.
    for m, d in TUNE[k]:
        if m: a = when + swing(p) * B * slow_; put(bus, ins(m + sh, (swing(p + d) - swing(p)) * B * slow_ * legato, v * (1.08 if p % 2 == 0 else .94)), a + rng.normal(0, .004), pan, 1, send)
        p += d
def stride(k, when, v, bass=tuba, chord=piano, bus='music', sh=0, n=2):                       # bass on one and three, chords on two and four
    c = C[CH[k]]
    for j in range(n):
        put(bus, bass(c[j % 2] + sh, .42, v * 1.2), when + j * 2 * B, -.1, 1, .2)
        for m in c[2:]: put(bus, chord(m + sh, .16, v * .55), when + (j * 2 + 1) * B + rng.normal(0, .004), .2, 1, .25)
def pad(k, when, sec, v, oct_=0, ins=bowed, bass=True, **kw):
    c = C[k] if isinstance(k, str) else C[CH[k]]
    for i, m in enumerate((c[0],) * bass + c[2:]): put('music', ins(m + (oct_ if i or not bass else 0), sec, v * (1.15 if i == 0 and bass else .75), **kw), when, 0, 1, .4)
def arp(k, when, ins, v, sh=0, div=.5, n=8, pan=.4):
    c = C[k] if isinstance(k, str) else C[CH[k]]; c = [*c[2:], *(m + 12 for m in c[2:])]
    for i in range(n): put('music', ins(c[[0, 1, 2, 3, 5, 6, 5, 3][i % 8]] + sh, .6, v * (1.1 if i % 4 == 0 else .85)), when + i * div * B, pan * (-1) ** i, 1, .45)
def drums(when, v, busy=0, bus='music'):
    for j in range(4):
        put(bus, brush(.32 * v if j % 2 else .20 * v), when + j * B, .25, 1, .2); put(bus, brush(.16 * v), when + (j + .60) * B, .3, 1, .2)
        if j % 2 == 0: put(bus, kick(.45 * v), when + j * B, 0, 1, .1)
        else: put(bus, snare(.22 * v), when + j * B, .1, 1, .25)
        if busy: [put(bus, snare(.13 * v * (1.4 if q == 0 else 1)), when + (j + q * .25) * B, .1, 1, .2) for q in range(4)]
soft = lambda m, s, v: bowed(m, s, v, 6, .06, .22); warm = lambda m, s, v: bowed(m, s, v, 6, .10, .3, 1.25)
def grand(k, when, v=.8, choir_=False, bells=False, brass=True, drum=True, busy=0):           # everybody plays
    pad(k, when, BAR, v * .50); pad(k, when, BAR, v * .30, 12, bass=False); stride(k, when, v * .62); tune(k, when, soft, v * .85, 0, -.3); tune(k, when, soft, v * .55, 12 if max(m or 0 for m, _ in TUNE[k]) < 84 else 0, -.1); tune(k, when, warm, v * .55, -12, .3)
    if brass: tune(k, when, mute, v * .55, 0, .35); tune(k, when, horn, v * .50, -12, .2)
    if drum: drums(when, v, busy)
    if choir_: [put('music', choir(m, BAR, v * .70), when, 0, 1, .55) for m in C[CH[k]][2:]]
    if bells: tune(k, when, celesta, v * .55, 12, .4); arp(k, when, harp, v * .45)
F6 = (0, 2, 4, 5, 7, 9, 10)

# morning, 0-28: a few notes, far apart
drop, bell_ = ev('a1', 'fall'), ev('a2', 'hit')
pad('F', .4, 5.2, .15, 12, bass=False, att=1.6, rel=1.5, dark=1.5)
for m, w in ((84, .9), (81, 1.65), (77, 2.4)): put('music', celesta(m, 1, .30), w, .2, 1, .7)
put('music', bowed(89, 3.0, .10, 3, 1.0, 1.0, 1.5), bell_ + .05, .2, 1, .8)
pad('Gm', 8.2, 3.6, .17, 0, bass=False, att=1.4, rel=1.2, dark=1.5); pad('Bm', 11.6, 2.8, .15, 0, bass=False, att=1.2, rel=1.2, dark=1.5)
for m, w in ((86, 9.0), (82, 9.75), (79, 10.5), (85, 12.0), (82, 12.75)): put('music', piano(m, 1.4, .30), w, -.2, 1, .7)
for m, w in ((72, 14.6), (77, 14.9), (81, 15.2), (84, 16.25), (81, 17.0)): put('music', pizz(m, .4, .42), w, .15, 1, .5)
for i, w in enumerate((18.5, 18.75, 19.0, 19.25, 19.5)): put('music', pizz((60, 63, 66, 69, 72)[i], .3, .45), w, 0, 1, .4)
pad('C7', 20.1, 1.8, .24, 0, bass=False, att=.5, rel=.5)
w = 22.; pad('F', w, 2, .30, 0, att=.4); arp('F', w, harp, .42); tune(0, w, celesta, .55, 0, .2, .6); tune(0, w, soft, .30, -12, -.2)      # the title: the tune, once, small
pad('D7', w + 2, 2, .30); arp('D7', w + 2, harp, .38); tune(1, w + 2, celesta, .50, 0, .2, .6); tune(1, w + 2, soft, .28, -12, -.2); pad('Gm', w + 4, 2., .26, 0, rel=.9); arp('GC', w + 4, harp, .30, n=6)
# the stairs, 28-32: a bassoon-like clarinet climbs with him
for j in range(16): put('music', pizz((41, 48, 53, 48, 43, 50, 55, 50, 45, 52, 57, 52, 48, 55, 60, 64)[j], .3, .50), 28 + j * .25, -.2 + .025 * j, 1, .35)
for m, w, d in ((60, 28.5, .4), (65, 29.0, .4), (69, 29.5, .4), (67, 30.0, .7), (70, 31.0, .4), (74, 31.5, .4)): put('music', clar(m - 12, d, .5), w, .2, 1, .4)
# the lobby, 32-38
pad('Bb', 32, 3, .34, 0, att=.8, rel=1.); pad('Bb', 32, 3, .22, 12, bass=False, att=1.0, rel=1.); pad('Bm', 35, 2.6, .28, 0, att=.5, rel=1.4); [put('music', choir(m, 4.6, .24, 1), 32.4, 0, 1, .8) for m in (62, 65, 70)]; gliss(58, 94, 32.4, 1.6, .30, F6, 65)
for m, w in ((82, 34), (86, 34.5), (85, 35.5), (82, 36), (77, 36.5)): put('music', flute(m, .6, .40), w, -.3, 1, .6)
# the record, from the needle on; first on its own, then with everybody
nd = ev('b3', 'needle'); G = 'gram'
for m, w in ((72, 0), (74, .25), (76, .5), (79, .75), (82, 1.0), (79, 1.25)): put(G, piano(m, .2, .7), nd + w, 0, 1, .1); put(G, piano(m - 12, .2, .5), nd + w, 0, 1, .1)
for i in range(6):
    w = 42 + i * BAR; stride(i, w, .72, bus=G); tune(i, w, clar, .80, 0, 0, .1, G); tune(i, w, mute, .42, -12 if i % 2 else 0, 0, .1, G); drums(w, .8, 0, G); [put(G, bowed(m, BAR, .22), w, 0, 1, .1) for m in C[CH[i]][2:]]
on = ev('b7', 'on'); put('music', cymbal(1.6, .9, True), on - 1.55 + .5); gliss(48, 96, on - .15, .65, .55, F6, 65)
for i in range(9): put('music', timp(36 + 12, .15 + .05 * i, .5), on - .45 + i * .105)
put('music', cymbal(3.4, 1.1), 54); put('music', timp(41, 1.1, 2.), 54)
for i in range(4): grand(i, 54 + i * BAR, .92, choir_=i in (0, 2), bells=True)
gliss(55, 91, 61.4, .6, .4, F6, 65)
for i in (4, 5):                                                                              # music for a lift
    w = 54 + i * BAR; stride(i, w, .50, pizz, pizz); tune(i, w, celesta, .75, 0, .2, .5); tune(i, w, flute, .38, 0, -.3); drums(w, .5)
for i, k in enumerate((6, 7)): grand(k, 66 + i * BAR, .62 + .12 * i, bells=i == 1, brass=i == 1)
crack = ev('c4', 'crack')
for i, k in enumerate((8, 9)):                                                                # the race down the corridor
    w = 70 + i * BAR; grand(k, w, .90, busy=1)
    for j in range(8): put('music', soft(C[CH[k]][2 + j % 4] + 12, .12, .5), w + j * .25, -.3)
drums(74, .8, 1); put('music', piano(77, .1, .6), 74.0); put('music', horn(65, .3, .7), 74, .2)
BUS['music'][:, int((crack + .02) * FS):int(76 * FS)] *= .0; BUS['hall'][:, int((crack + .25) * FS):int(76 * FS)] *= .0
# the floor goes, the jump, 74.5-84
jp, ld = ev('c5', 'jump'), ev('c6', 'land')
for i, m in enumerate((41, 42, 43, 44)): put('music', bowed(m, 1.5, .34 + .05 * i, 4, .3, .15, .9, trem=12.), crack + .3 + i * .0, -.3 + .2 * i, 1, .4)
put('music', cymbal(1.5, .9, True), jp - 1.5)
for m in (77, 81, 84, 89): put('music', bowed(m, ld - jp - .1, .24, 5, .25, .25, 1.2, trem=7.), jp, .1, 1, .7)
for i, (m, q) in enumerate(((60, 0), (65, .55), (69, 1.10), (72, 1.65), (77, 2.75))): put('music', horn(m, 1.0 if i < 3 else 1.2, .60 + .05 * i), jp + .2 + q, .15, 1, .7); put('music', choir(m, 1.1, .34, 1), jp + .2 + q, 0, 1, .8)
for q in (0, .72, 1.44, 2.16, 2.88, 3.4): put('music', timp(36, .55, 1.), jp + .15 + q)
put('music', cymbal(1.2, 1.0, True), ld - 1.2); put('music', cymbal(3., 1.1), ld); put('music', timp(41, 1.3, 2.), ld); pad('Bb', ld, .8, .75, 0); pad('Bb', ld, .8, .4, 12, bass=False); [put('music', horn(m, .7, .7), ld, .2) for m in (58, 65, 70)]
for i in range(8): put('music', soft((82, 81, 79, 77, 76, 74, 72, 70)[i], .12, .5), ld + .5 + i * .115, -.2)
st = ev('c6', 'stop')
for w, m in ((0, 'C7'), (.5, 'F')): pad(m, st + w, .16, .85, 0, rel=.12); put('music', piano(C[m][0] - 0, .2, .8), st + w); put('music', mute(79 if m == 'C7' else 84, .15, .8), st + w, .2)
put('music', timp(41, .9, 1.5), st + .5); put('music', cymbal(1.4, .5), st + .5)
for m, w in ((72, 84.55), (77, 84.80)): put('music', clar(m, .18, .45), w, .2, 1, .5)
# the room, 87-103: the same tune at half speed, on a piano that is only half sure
pad('F', 88.3, 4.2, .20, 0, bass=False, att=1.5, rel=1.4, dark=1.5); pad('D7', 92.2, 3.8, .22, 0, bass=False, att=1., rel=1.4, dark=1.4)
tune(0, 88, piano, .52, 0, -.05, .6, slow_=2.); put('music', piano(53, 2., .30), 88, -.2, 1, .6); put('music', piano(57, 2., .26), 90, -.2, 1, .6); tune(1, 92, piano, .55, 0, -.05, .6, slow_=2.); put('music', piano(50, 2., .32), 92, -.2, 1, .6); put('music', piano(54, 2., .28), 94, -.2, 1, .6); tune(1, 92, flute, .24, 0, .3, .8, slow_=2.)
pad('Gm', 96, 2.2, .24, 0, att=.6, rel=1.2, dark=1.4)
cello = lambda m, s, v: bowed(m, s, v, 2, .12, .4, 1.1, .006)
sd = ev('d3', 'sad'); pad('Bm', sd - .2, 3.2, .13, 0, bass=False, att=1.0, rel=1.2, dark=1.6)
for m, w, d in ((61, -.1, 1.0), (58, .9, .5), (53, 1.4, 1.6)): put('music', cello(m, d, .52), sd + w, -.15, 1, .6)
# the suitcase and the kite, 103-126
op, fy, sg = ev('d4', 'open'), ev('d5', 'fly'), ev('e1', 'sign')
for i, w in enumerate(np.arange(103.5, 105, .125)): put('music', pizz((60, 64, 67, 70)[i % 4], .2, .16 + .02 * i), w, -.3 + .05 * i, 1, .4)
gliss(60, 98, op, .9, .5, F6, 65); pad('C7', op, 1.0, .42, 12, bass=False, trem=11.); put('music', cymbal(1.05, 1., True), op)
put('music', cymbal(3.6, 1.2), 106); put('music', timp(46 - 12, 1.2, 2.4), 106)
for i in range(4): grand(8 + i, 106 + i * BAR, .92, choir_=True, bells=True, drum=i > 1, brass=True)
for i in range(3): grand(i, 114 + i * BAR, .98 + .03 * i, choir_=True, bells=True)
put('music', cymbal(3.2, .9), 114); pad('C7', 120, 2, .70, 0, trem=10.); pad('C7', 120, 2, .45, 12, bass=False, trem=10.); tune(3, 120, soft, .8, 0, -.2); tune(3, 120, horn, .7, -12, .2); [put('music', choir(m, 2., .6), 120, 0, 1, .6) for m in C['C7'][2:]]
for i in range(20): put('music', timp(36 + 12, .10 + .035 * i, .5), 120 + i * .1)
put('music', cymbal(2., 1.2, True), 120); [put('music', celesta(m, 1, .5), sg + .05 + i * .075, -.5 + i * .08, 1, .7) for i, m in enumerate((72, 74, 76, 77, 79, 81, 82, 84, 86, 88, 89, 93))]                  # one bell for every letter
put('music', cymbal(4.5, 1.4), 122); put('music', timp(41, 1.5, 3.), 122); put('music', timp(29, 1.2, 3.), 122); gliss(53, 101, 122, 1.2, .5, F6, 65)
pad('F', 122, 3.6, .85, 0, rel=1.6); pad('F', 122, 3.6, .5, 12, bass=False, rel=1.6); [put('music', choir(m, 3.4, .75), 122, 0, 1, .6) for m in (60, 65, 69, 72, 77)]; [put('music', horn(m, 3.2, .7), 122, .2, 1, .5) for m in (53, 60, 65, 69)]
for m, w, d in ((84, 0, 1.5), (81, .75, .5), (84, 1.0, .5), (89, 1.25, 2.4)): put('music', soft(m, d if d > 1 else .3, .85), 122 + w * 1.0, -.2)
# the record again, very small, under the last title
for i, k in enumerate((6, 7)): w = 131 + i * BAR; stride(k, w, .72, bus=G, n=2 if i == 0 else 1); tune(k, w, clar, .80, 0, 0, .1, G); tune(k, w, mute, .40, -12, 0, .1, G); drums(w, .7, 0, G) if i == 0 else None
for m in (65, 69, 72, 74): put(G, piano(m, 1.2, .5), 134.0, 0, 1, .1)

# ---- the world ----
shot = lambda i, a=0., b=0.: sm(S[i] - .05 + a, S[i] + .10 + a, t) * (1 - sm(S[i] + DUR[i] - .1 + b, S[i] + DUR[i] + .05 + b, t))
over = lambda ids: sum(g * shot(i) for i, g in ids.items())
def bed(colour, env, seed, g):                                                                # a steady noise: 22 seconds, filtered in a circle so that it repeats without a seam
    M = 1 << 20; q = np.fft.rfftfreq(M, 1 / FS)
    for c in (0, 1): loop = np.fft.irfft(np.fft.rfft(np.random.default_rng(seed + c).standard_normal(M)) * colour(q), M); BUS['fx'][c] += (np.resize(loop, N) * env * slow(1.3, seed + 5 + c, .55, 1.) * g).astype('f4')
LOB = dict(a1=.6, a2=.6, b1=.3, b2=1., b3=.5, b4=.9, b5=.5, b6=.3, b7=.6, b8=.4, f1=.7); SEA = dict(c7=.10, d1=.35, d2=.8, d3=1., d4=.9, d5=1.1, d6=.9, e1=1.0)
bed(band(420, 1.1), over({**LOB, 'a3': .4, 'a4': .5, 'a5': .3, 'a6': .4, 'a7': .5, 'c2': .5, 'c5': .7, 'd2': .5, 'd4': .7, 'd5': 1.4, 'd6': 1., 'e1': 1.5}), 11, .040)      # wind and room
bed(lambda f: band(900, 1.4)(f) + .8 * band(160, .8)(f), over(SEA) * slow(.33, 31, .35, 1.1), 33, .060)                                                      # the sea
bed(band(1100, 1.), over(dict(a3=.4, a4=1., a5=.7, a6=1., a7=1.1)) * slow(1.6, 41, .2, 1.) ** 2, 43, .030)                                               # water in the garage
def tone(when, f0, f1, sec, v, pan=0., send=.5, k2=.0): u = U(sec); q = u / sec; ph = TAU * np.cumsum(f0 * (f1 / f0) ** q) / FS; put('fx', (np.sin(ph) + k2 * np.sin(2 * ph) + k2 * .5 * np.sin(3 * ph)) * np.sin(np.pi * q ** .7) ** 1.3 * v, when, pan, 1, send)
def drip(when, v, pan): f = rng.uniform(900, 2100); u = U(.09); put('fx', np.sin(TAU * f * (u + 1.6 * u * u)) * np.exp(-u * 60) * v, when, pan, 1, .85); tone(when + .02, f * .45, f * .8, .06, v * .5, pan, .8)
for k in range(34): drip(rng.uniform(6.2, 28), rng.uniform(.03, .11), rng.uniform(-.8, .8))
def click(when, v, c=2600, d=260, pan=0., send=.3): put('fx', filt(noise(.05), band(c, .8)) * np.exp(-U(.05) * d) * v, when, pan, 1, send)
def thump(when, f, v, d=9., pan=0., send=.3): u = U(1.2); put('fx', np.sin(TAU * f * (u + .02 * (1 - np.exp(-u * 25)))) * np.exp(-u * d) * np.minimum(1, u / .003), when, pan, v, send)
def whoosh(when, sec, c0, c1, v, pan0=-.5, pan1=.5, peak=.5):
    u = U(sec); x = noise(sec + .01)[:len(u)]; q = u / sec; a = filt(x, band(c0, .8)); b = filt(x, band(c1, .8)); y = (a * (1 - q) + b * q) * np.where(q < peak, sm(0, peak, q), 1 - sm(peak, 1, q)); p = (pan0 + (pan1 - pan0) * q + 1) * np.pi / 4; put('fx', np.vstack([y * np.cos(p), y * np.sin(p)]) * 1.3, when, 0, v, .35)
def ring(when, v, f=2093., sec=3.4): put('fx', struck(f, sec, [(1, 1), (1.004, .5), (2.71, .55), (5.15, .30), (8.4, .14), (11.9, .06)], 1.5, 1.) * v, when, 0, 1, .7)
def servo(when, sec, f0, f1, v, pan=0.): u = U(sec); q = u / sec; ph = TAU * np.cumsum(f0 * (f1 / f0) ** sm(0, 1, q)) / FS; put('fx', filt(np.sign(np.sin(ph)) * .5 + np.sin(2.01 * ph), band(1400, 1.1)) * np.minimum(1, u / .02) * np.minimum(1, (sec - u) / .04) * v, when, pan, 1, .3)
def voice(when, notes, v=.10, pan=0.):                                                        # Otto speaks in little whistles
    for a, d, m0, m1 in notes: u = U(d); q = u / d; f = hz(m0 + (m1 - m0) * sm(0, 1, q)) * (1 + .010 * np.sin(TAU * 11 * u) * q); ph = TAU * np.cumsum(f) / FS; put('fx', (np.sin(ph) + .30 * np.sin(2 * ph) + .22 * np.sin(3 * ph) + .05 * np.sign(np.sin(ph))) * np.minimum(1, u / .012) * np.minimum(1, (d - u) / .03) * (.8 + .2 * np.sin(TAU * 27 * u)), when + a, pan, v, .4)
def birdsong(when, pan, v):
    f0 = rng.uniform(2700, 4300)
    for j in range(rng.integers(2, 7)): d = rng.uniform(.05, .11); u = U(d); f = f0 * (1 + rng.uniform(-.12, .16)) * (1 + rng.uniform(-.25, .3) * u / d); put('fx', np.sin(TAU * np.cumsum(f) / FS) * np.sin(np.pi * u / d) ** 2, when + j * rng.uniform(.09, .14), pan, v, .7)
for a, b, n in ((0, 6, 7), (32, 53, 12), (87, 115, 9), (126, 131, 6)): [birdsong(rng.uniform(a, b), rng.uniform(-.9, .9), rng.uniform(.010, .028)) for _ in range(n)]
def gull(when, pan, v): d = rng.uniform(.28, .5); u = U(d); f = rng.uniform(950, 1300) * (1 + .5 * np.sin(np.pi * np.minimum(1, u / d * 1.3)) - .25 * u / d); ph = TAU * np.cumsum(f) / FS; put('fx', (np.sin(ph) + .6 * np.sin(2 * ph) + .4 * np.sin(3 * ph)) * np.sin(np.pi * u / d) * v, when, pan, 1, .5)
for a, b, n in ((90, 106, 6), (107, 125, 8)):
    for _ in range(n): w = rng.uniform(a, b); p = rng.uniform(-.9, .9); g = rng.uniform(.008, .020); [gull(w + j * .42, p, g * (1 - .2 * j)) for j in range(rng.integers(1, 4))]
def flaps(when, sec, rate, v, pan0=-.4, pan1=.4):
    for k in range(int(sec * rate)): q = k / (sec * rate); put('fx', filt(noise(.07), band(900 + 500 * rng.random(), 1.)) * np.sin(np.pi * U(.07) / .07) ** 2, when + k / rate + rng.uniform(-.015, .015), pan0 + (pan1 - pan0) * q + rng.uniform(-.2, .2), v * (1 - .7 * q), .5)
def splash(when, v, sec=.7, pan=0.): u = U(sec); put('fx', filt(noise(sec + .01)[:len(u)], band(1500, 1.2)) * np.exp(-u * 5) * np.minimum(1, u / .02), when, pan, v, .6); [drip(when + rng.uniform(.05, sec), v * .25, pan + rng.uniform(-.3, .3)) for _ in range(7)]
def zap(when, v): u = U(.22); put('fx', filt(noise(.22) * (np.random.default_rng(int(when * 100)).random(len(u)) > .82), high(1400)) * np.exp(-u * 16), when, .1, v, .5); put('fx', np.sign(np.sin(TAU * 100 * u)) * np.exp(-u * 14), when, .1, v * .18, .4)
def rubble(when, sec, n, v, lo_=90, hi_=900):
    for _ in range(n): a = when + sec * rng.random() ** 1.5; f = np.exp(rng.uniform(np.log(lo_), np.log(hi_))); d = rng.uniform(.05, .16); put('fx', (filt(noise(d), band(f * 2, 1.)) + np.sin(TAU * f * U(d))) * np.exp(-U(d) * 38), a, rng.uniform(-.7, .7), v * rng.uniform(.3, 1.), .5)
def roll(ids, rate, v, rough=1.):                                                             # rubber wheels on tiles, boards, carpet
    for i in ids: bed(band(230, 1.), shot(i), 300 + ord(i[1]) * 3 + ord(i[0]), v); [click(S[i] + k / rate + rng.uniform(-.02, .02), v * 1.6 * rough * rng.uniform(.4, 1.), 700, 120) for k in range(int(DUR[i] * rate))]
def glass(when, v, pan): put('fx', struck(rng.uniform(2600, 4200), .5, [(1, 1), (2.3, .4), (4.1, .2)], 9) * v, when, pan, 1, .6); click(when, v * 1.6, 3400, 300, pan)
# the drop, the bell, the lamp
tone(drop, 700, 1500, .07, .05); whoosh(drop + .1, .7, 900, 2200, .05, 0, 0, .9); ring(bell_, .36); splash(bell_, .05, .3); w = ev('a3', 'on'); [click(w + q, .30, 1500, 200, .2) for q in (0, .16, .30)]; u = U(1.1); put('fx', np.sign(np.sin(TAU * 118 * u)) * (np.sin(TAU * 9 * u) > -.3) * np.minimum(1, (1.1 - u) / .1), w + .30, .2, .030, .6)
# Otto wakes
w = ev('a4', 'eyes'); [click(w + q, .16, 1900, 200, .3) for q in (0, .13, .33)]; servo(w, .8, 90, 260, .06, .3); w = ev('a5', 'on'); [click(w + q, .22, 1900, 200) for q in (0, .1, .3)]; servo(w, 1.0, 110, 420, .09); lk = ev('a5', 'look'); servo(lk, .25, 420, 620, .07); servo(S['a5'] + 3.0, .25, 600, 440, .07); voice(S['a5'] + 1.6, ((0, .10, 79, 81), (.15, .16, 81, 88)), .075); voice(S['a5'] + 3.2, ((0, .10, 88, 84), (.14, .12, 84, 89)), .06)
w = ev('a6', 'shake'); [click(w + k * .078, .20 * np.sin(np.pi * k / 14), 1300, 150, (-1) ** k * .3) for k in range(14)]; splash(w + .1, .20, 1.); flaps(w, 1.0, 13, .20); w = ev('a6', 'lift'); servo(w, .7, 180, 260, .08); splash(w + .1, .28, 1.3); [drip(w + .3 + k * .09, .10, rng.uniform(-.3, .3)) for k in range(16)]
for k in range(16): splash(S['a7'] + k * .38, .07 + .004 * k, .5, -.4 + .05 * k)
servo(S['a7'], 6, 120, 190, .022); voice(S['a7'] + .5, ((0, .09, 84, 84), (.13, .09, 84, 84), (.26, .2, 84, 91)), .05)
# up the stairs, across the lobby
for k in range(18): w = 28 + k * .31; thump(w, 95 + 12 * (k % 3), .16, 24, .1); click(w, .16, 1100, 110, .1)
servo(28, 5.4, 140, 210, .030); roll(('b2', 'b4', 'b8'), 7, .05); splash(28.3, .06); click(nd - 1.9, .10, 1700, 200); servo(nd - 1.4, .7, 90, 150, .03); w = ev('b4', 'birds'); flaps(w, 2.8, 26, .30, -.2, .5); rubble(w + .5, 1.8, 14, .05, 400, 1800); voice(S['b4'] + 1.0, ((0, .12, 84, 86), (.25, .12, 88, 86), (.5, .12, 84, 86), (.75, .2, 81, 84)), .05)
# the dead lift
e = EV['b5']
for q in ('tap', 'tap2'): click(S['b5'] + e[q], .30, 1000, 130, .2); thump(S['b5'] + e[q], 210, .10, 40, .2)
voice(ev('b5', 'sad'), ((0, .18, 79, 77), (.24, .42, 76, 69)), .075); servo(ev('b5', 'sad') + .5, .5, 200, 320, .06); voice(ev('b5', 'plug') - .5, ((0, .08, 84, 88), (.1, .12, 88, 91)), .06); servo(ev('b5', 'plug') - .7, .7, 260, 180, .05)
w = ev('b6', 'spark'); click(w - .02, .5, 800, 100); [zap(w + q, v) for q, v in ((0, .85), (.16, .45), (.42, .75), (.55, .3))]; u = U(1.4); put('fx', sum(np.sin(TAU * 50 * k * u) / k for k in (1, 2, 3, 4, 6)) * sm(0, .6, u) * np.minimum(1, (1.4 - u) / .2), w + .4, 0, .10, .3); thump(w, 55, .4, 6)
for k in range(24): q = (k / 24) ** 1.0 * 2.2; glass(on + q + rng.uniform(-.03, .03), rng.uniform(.02, .05), 1 - 2 * k / 24)
thump(on, 48, .5, 5); [zap(on + .26 + k * .16, .22) for k in range(3)]; flaps(S['b7'] + 1.6, 2., 20, .10)
def doors(when, sec, v): whoosh(when, sec, 300, 520, v * .5, -.3, .3, .5); servo(when, sec, 70, 85, v * .22); thump(when + sec, 80, v * .5, 14); click(when + sec, v * .5, 900, 90)
doors(ev('b8', 'open'), .7, .5); doors(ev('b8', 'close'), .75, .5); voice(S['b8'] + 2.45, ((0, .09, 88, 88), (.13, .18, 93, 93)), .075); click(S['b8'] + 2.4, .10, 1500, 200)
u = U(2.6); put('fx', filt(sum(np.sin(TAU * 46 * k * u * (1 + .004 * np.sin(7 * u))) / k for k in range(1, 9)) + .3 * noise(2.6), low(420)) * sm(0, .3, u) * (1 - sm(2.3, 2.6, u)), 62.9, 0, .11, .3); [click(63 + k * .38, .10, 1200, 160) for k in range(6)]; ring(65.1, .13, 1318.5, 2.2)
doors(ev('c2', 'open'), .8, .45); w = ev('c2', 'run'); [glass(w + 2.0 * (k / 14) ** .74, .05, (-1) ** k * .5) for k in range(14)]; [click(w + 2.0 * (k / 14) ** .74, .16, 1500, 150, (-1) ** k * .4) for k in range(14)]; voice(S['c2'] + 1.9, ((0, .10, 81, 84), (.13, .24, 84, 93)), .06)
# the corridor
roll(('c3',), 15, .10, 1.4); servo(70, 4.5, 150, 340, .05); flaps(70.2, 4., 9, .12); voice(70.6, ((0, .1, 84, 88), (.2, .1, 86, 89), (.4, .3, 88, 96)), .055)
for q, v in ((0, 1.), (.45, .6), (.9, .85), (1.2, .7)): click(crack + q, .8 * v, 520, 60, 0, .5); thump(crack + q, 70, .6 * v, 10, 0, .5); rubble(crack + q, .4, 10, .16 * v)
u = U(2.2); put('fx', filt(noise(2.2), band(130, .6)) * sm(0, 1.2, u) * (1 - sm(1.8, 2.2, u)), crack, 0, .55, .5); voice(crack + .6, ((0, .07, 93, 93), (.11, .07, 93, 93), (.22, .07, 93, 93)), .06)
w = ev('c5', 'fall'); u = U(3.2); put('fx', filt(noise(3.21)[:len(u)], lambda f: band(85, .9)(f) * 1.5 + band(420, 1.2)(f) * .5) * sm(0, .15, u) * np.exp(-u * 1.3), w, 0, 1.1, .5); rubble(w, 1.0, 46, .34); rubble(w + 1.9, 1.5, 40, .22, 60, 500); thump(jp, 60, .5, 7); whoosh(jp - .1, 1.1, 300, 1300, .7, .3, -.2, .3); whoosh(jp + .8, 2.8, 500, 260, .30, -.4, .4, .4); voice(jp, ((0, 1.1, 84, 98), (1.2, .9, 98, 91)), .065)
thump(ld, 52, 1.0, 7); click(ld, .7, 700, 60); rubble(ld, .6, 18, .15); [tone(ld + .1 + k * .13, 160 + 30 * k, 210 + 30 * k, .12, .10 * .75 ** k, 0, .3, .5) for k in range(5)]; whoosh(ld, 1.5, 900, 420, .42, -.3, .3, .1); tone(ld + .5, 1250, 860, .7, .045, 0, .4, .6); whoosh(ld + .25, 1.8, 500, 350, .22, -.2, .4, .15); voice(st + .75, ((0, .5, 88, 76),), .055)
w = ev('c7', 'hat'); [thump(w + q, 180, .12, 40) for q in (0, .14)]; flaps(w, .3, 10, .08); servo(w - .4, .4, 240, 360, .04)
for k in ('k1', 'k2', 'k3'): thump(ev('c7', k), 165, .75, 26, 0, .6); click(ev('c7', k), .55, 900, 110, 0, .6)
# room 512
w = ev('d1', 'open'); u = U(1.7); f = 210 + 130 * slow(3., 77)[:len(u)] + 60 * u; ph = TAU * np.cumsum(f) / FS; put('fx', filt(np.sin(ph) + .6 * np.sin(2 * ph) + .5 * np.sin(3 * ph) + .3 * np.sin(5 * ph), band(1200, 1.2)) * (slow(17., 78)[:len(u)] > .3) * np.sin(np.pi * u / 1.7), w, .1, .10, .6); click(w - .1, .3, 1100, 120); voice(S['d1'] + 2.3, ((0, .5, 81, 86),), .05); roll(('d2',), 5, .035)
flaps(S['d2'] + 2.4, 2., 15, .10); w = ev('d3', 'put'); thump(w, 110, .45, 16); click(w, .25, 800, 90); servo(w - .8, .8, 260, 170, .04); voice(sd + .2, ((0, .30, 81, 79), (.42, .75, 78, 69)), .065); servo(sd, .5, 220, 150, .03)
for q in ('pop', 'pop2'): click(ev('d4', q), .7, 2100, 160); ring(ev('d4', q), .07, 2637, .6); voice(ev('d4', q) + .06, ((0, .08, 88, 91),), .05)
[click(S['d4'] + .55 + k * .085, .10, 700, 130) for k in range(16)]; thump(op, 95, .5, 12); whoosh(op - .05, .9, 500, 1700, .5, -.2, .2, .2); whoosh(fy, 1.8, 350, 1100, .55, -.1, .5, .35); flaps(fy, 7.5, 11, .16, -.1, .4); voice(fy + .5, ((0, .10, 86, 91), (.14, .10, 88, 93), (.28, .5, 91, 100)), .075); voice(S['d6'] + 1.4, ((0, .5, 84, 89), (.6, .6, 89, 88)), .05)
flaps(115, 6, 8, .12, 0, .3); [zap(sg + .04 + k * .13, .16) for k in range(12)]; thump(sg, 50, .5, 5); u = U(3.8); put('fx', sum(np.sin(TAU * 100 * k * u) / k for k in (1, 2, 3)) * sm(0, .4, u) * (1 - sm(2.4, 3.8, u)), sg, 0, .035, .4)
# the next guest
w = ev('f1', 'land'); flaps(w - .8, .8, 24, .16, -.6, .1); [click(q, .14, 2400, 260) for q in (w, w + .06, S['f1'] + 2.12)]; w = ev('f1', 'ding'); ring(w, .36); birdsong(w - 1.0, .1, .06); birdsong(w + .75, .1, .07)

# ---- the gramophone: a small horn, a worn record, a motor that is not quite steady ----
g = BUS['gram'].sum(0) + BUS['gramhall'].sum(0) * .5; wow = .0022 * np.sin(TAU * 1.3 * t) + .0006 * np.sin(TAU * 7.1 * t); g = np.interp(t + wow, t, g); g = filt(g, lambda f: high(330, 2)(f) * low(3300, 3)(f) * (1 + .9 * np.exp(-((f - 1300) / 500) ** 2))); g = np.tanh(g / (np.abs(g).max() + 1e-9) * 2.4) * .5
rec = sm(nd - .02, nd + .02, t) * (1 - sm(54.0, 55.0, t)) + sm(130.9, 131.0, t) * (1 - sm(135.0, 135.6, t)); cr = np.zeros(N); k = rng.random(N) > .99975; cr[k] = rng.normal(0, 1, k.sum()); cr = filt(cr, band(2300, 1.1)) * 3.2 + filt(rng.standard_normal(N), band(3000, 1.)) * .018; thp = np.sin(TAU * 60 * t) * np.maximum(0, np.sin(TAU * 1.3 * t)) ** 40 * .10
near = np.interp(t, *zip((0, .9), (42, .9), (42.2, 1.), (46.9, .95), (47.1, .52), (51, .5), (51.1, .36), (53.4, .5), (54, .35), (55, 0), (130.8, 0), (130.9, .62), (T, .62)));
def hall(x, sec, pre, seed, dark):
    n = int(sec * 1.4 * FS); u = np.arange(n) / FS; out = np.zeros((2, N)); M = 1 << int(np.ceil(np.log2(N + n)))
    for c in (0, 1):
        h = np.random.default_rng(seed + c).standard_normal(n); lo = filt(h, low(dark)) * np.exp(-u * 6.9 / sec); hi = filt(h, high(dark)) * np.exp(-u * 6.9 / (sec * .45)) * .55; h = (lo + hi) * np.minimum(1, u / .012); h /= np.sqrt((h ** 2).sum())
        X = np.fft.rfft(x[c], M); X *= np.fft.rfft(np.concatenate([np.zeros(int(pre * FS)), h]), M); out[c] = np.fft.irfft(X, M)[:N]
    return out
rms = lambda x: float(np.sqrt((x ** 2).mean()))
gm = (g * .62 + (cr + thp) * .30) * rec * near; gr = hall(np.vstack([gm, gm]), 1.5, .012, 300, 2200); far = np.interp(t, (0, 46.9, 47.1, 130.8, 130.9, T), (.18, .18, .55, .55, .22, .22)); gm = gm * np.vstack([np.full(N, .72), np.full(N, 1.)]) * (1 - .4 * far) + gr * far
mu = BUS['music'] + 1.05 * hall(BUS['hall'], 2.3, .022, 100, 2600); fx = BUS['fx'] + .9 * hall(BUS['fxhall'], 2.4, .012, 200, 2300); print('music', round(rms(mu), 4), 'gramophone', round(rms(gm[:, int(42 * FS):int(47 * FS)]), 4), 'effects', round(rms(fx), 4))
MU = mu / rms(mu[:, int(54 * FS):int(62 * FS)]) * .150; GM = gm / rms(gm[:, int(42 * FS):int(47 * FS)]) * .080; FXL = fx * .62
x = MU + GM + FXL; x = np.vstack([filt(c, high(28)) for c in x])
db = lambda y: [round(float(v), 1) for v in 10 * np.log10((y[:, :N // 12000 * 12000] ** 2).mean(0).reshape(-1, 12000).mean(1) + 1e-7)]; json.dump({'step': .25, 'music': db(MU), 'record': db(GM), 'world': db(FXL)}, open(os.path.join(work, 'levels.json'), 'w'))   # for the picture in the page
e = np.sqrt(np.convolve((x ** 2).mean(0)[::48], np.hanning(301) / np.hanning(301).sum(), 'same')); g = np.minimum(1, (.20 / np.maximum(e, 1e-6)) ** .35); x *= np.interp(np.arange(N), np.arange(len(g)) * 48, g)                                 # a gentle compressor
x *= 1.10; p = np.abs(x).max(0); k = 240; q = p[:N // k * k].reshape(-1, k).max(1); q = np.maximum.reduce([np.roll(q, j) for j in range(-3, 4)]); g = np.minimum(1, .83 / np.maximum(q, 1e-6)); g = np.convolve(np.pad(g, 3, 'edge'), np.ones(7) / 7, 'valid'); x *= np.interp(np.arange(N), (np.arange(len(g)) + .5) * k, g); x = np.clip(x, -.86, .86)
x *= np.minimum(1, t / .05) * (1 - sm(T - .5, T - .02, t))
d = (np.clip(x.T, -1, 1) * 8388607 + rng.uniform(-.5, .5, (N, 2))).astype('<i4'); raw = d.reshape(-1).view('u1').reshape(-1, 4)[:, :3].tobytes(); f = wave.open(os.path.join(work, 'sound.wav'), 'wb'); f.setnchannels(2); f.setsampwidth(3); f.setframerate(FS); f.writeframes(raw); f.close(); print('sound.wav', round(T, 2), 's, peak', round(float(np.abs(x).max()), 3), 'rms', round(rms(x), 3))
