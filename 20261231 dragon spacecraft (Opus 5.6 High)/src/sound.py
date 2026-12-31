"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     reads WORKDIR/shots.json (written by node src/render.mjs film), writes WORKDIR/sound.wav (48 kHz, 24 bit)
   MIX=1 python src/sound.py WORKDIR     only mixes again, from the parts saved in WORKDIR/stems.npz
   The radio calls are the one exception: Windows' own voices speak them (voices.ps1) and this script turns them into radio.
   90 beats a minute, the grid the picture is cut to: one beat = 16 frames, one bar = 2.67 seconds. D minor until the ships touch, D major after.
"""
import sys, json, wave, os, subprocess
import numpy as np
work = sys.argv[1]; FS = 48000; FPS = 24; L = json.load(open(os.path.join(work, 'shots.json'))); S = {}; T = 0
for i, n in L: S[i] = T / FPS; T += n
T /= FPS; N = int(T * FS); B = 2 / 3; BAR = 8 / 3
sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1)); U = lambda sec: np.arange(int(sec * FS)) / FS; hz = lambda m: 440 * 2 ** ((m - 69) / 12)
BUS = {}; KICKS = []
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
def heart(g=1.): u = U(.9); a = np.sin(2 * np.pi * (46 * u + 1.0 * (1 - np.exp(-u / .03)))) * np.exp(-u / .085); v = np.maximum(u - .27, 0); return g * np.tanh(1.7 * (a + .72 * np.where(u > .27, np.sin(2 * np.pi * (41 * v + .8 * (1 - np.exp(-v / .03)))) * np.exp(-v / .10), 0)))
def rumble(sec, seed, c=70): n = int(sec * FS); return np.vstack([filt(noise(n, seed + q), lambda f: band(f, c, .9) + .25 * band(f, c * 3, .8)) for q in (0, 1)]) * 1.6
def boom(sec=6., seed=1): u = U(sec); return np.vstack([np.tanh(2.6 * np.sin(2 * np.pi * (27 * u + 9 * (1 - np.exp(-u / .22)))) * np.exp(-u / 1.5)) * 1.1 + filt(noise(len(u), seed + c), lambda f: band(f, 160, 1.6)) * np.exp(-u / .7) * 2.2 + filt(noise(len(u), seed + 9 + c), lambda f: high(1800, 1)(f)) * np.exp(-u / .35) * .35 for c in (0, 1)]) * np.minimum(u / .002, 1)
def endless(sec, up=1, rate=.16, f0=55.):                      # tones that seem to rise for ever: each octave fades in at the bottom and out at the top
    u = U(sec); x = np.zeros((2, len(u)))
    for k in range(8):
        p = (k / 8 + up * rate * u / 8 * (1 + .9 * u / sec)) % 1; f = f0 * 2 ** (p * 7); a = np.sin(np.pi * p) ** 2; ph = 2 * np.pi * np.cumsum(f) / FS; x[0] += a * np.sin(ph) + .3 * a * np.sin(2 * ph); x[1] += a * np.sin(ph * 1.003) + .3 * a * np.sin(2.006 * ph)
    return x * .22
def radio(name, when, g=1., pan=0.):
    f = os.path.join(work, f'say-{name}.wav')
    if not os.path.exists(f): return
    w = wave.open(f); x = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768; k = np.where(np.abs(x) > .01)[0]; x = x[max(0, k[0] - 200):k[-1] + 1200]; r = np.random.default_rng(len(x)); pre, post = int(.05 * FS), int(.10 * FS); x = np.concatenate([np.zeros(pre), x, np.zeros(post)])
    y = np.tanh(5.5 * filt(x, lambda f: high(420, 3)(f) * low(2900, 4)(f)) / np.abs(x).max()); hiss = filt(r.standard_normal(len(x)), lambda f: band(f, 1700, .8)); y = filt(.8 * y * (1 + .10 * hiss) + .22 * hiss, lambda f: high(380, 3)(f) * low(3300, 4)(f)); e = sm(0, .008, np.arange(len(x)) / FS); e *= e[::-1]; click = np.zeros(len(x)); click[[60, len(x) - 900]] = 14
    put('radio', y * e + filt(click, lambda f: band(f, 1300, .9)), when, pan, g); print(f'radio {name:8} {when:6.2f} to {when + len(x) / FS:6.2f} s')
if os.name == 'nt' and not os.path.exists(os.path.join(work, 'say-welcome.wav')): subprocess.run(['powershell.exe', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voices.ps1'), os.path.abspath(work)], check=True)
STEMS = os.path.join(work, 'stems.npz')
BT = lambda b: b * B                                          # beat number -> second
# ---------------- machines, heard through the hull ----------------
def clank(f0, sec, seed, dull=1.):                              # struck metal: a handful of tones that do not fit together
    u = U(sec); r = np.random.default_rng(seed); return sum(np.sin(2 * np.pi * f0 * k * u + r.random() * 6) * np.exp(-u * (1.6 + 1.1 * k * dull)) / k ** .8 for k in (1, 1.483, 1.932, 2.546, 2.63, 3.897, 5.21, 7.3)) * np.minimum(u / .0015, 1) * .35
def jet(sec, seed): n = int((sec + .5) * FS); u = np.arange(n) / FS; e = np.minimum(u / .012, 1) * np.where(u < sec, 1, np.exp(-(u - sec) / .09)); return e * np.array(shaped(seed, lambda f, k: band(f, 260, 1.0) + .5 * band(f, 1500, 1.3) * np.clip(1.1 - k, .2, 1), n)) + np.exp(-u / .05) * np.sin(2 * np.pi * 62 * u) * .8
def motor(sec, f0, f1, seed): u = U(sec); f = f0 + (f1 - f0) * sm(0, .5, u) - (f1 - f0) * .7 * sm(sec - .4, sec, u); p = 2 * np.pi * np.cumsum(f) / FS; return filt((np.sin(p) + .5 * np.sin(2.01 * p) + .3 * np.sin(5.02 * p) + .25 * noise(len(u), seed) * (.6 + .4 * np.sin(p * .125))) * sm(0, .25, u) * (1 - sm(sec - .3, sec, u)), lambda q: low(900, 2)(q) * high(70, 2)(q)) * .3
def beep(f, sec=.07): u = U(sec); return np.sin(2 * np.pi * f * u) * np.minimum(u / .003, 1) * np.clip((sec - u) / .01, 0, 1) * .3
def organ(m, sec, atk=.25, rel=.8, bright=1.):
    key = ('o', m, round(sec, 3), atk, bright)
    if key not in memo: u = U(sec + rel); f = hz(m); e = sm(0, atk, u) * np.clip((sec + rel - u) / rel, 0, 1) ** 1.5; memo[key] = np.vstack([sum(a * np.sin(2 * np.pi * f * h * (1 + c * .0009) * u + c * h + .12 * np.sin(2 * np.pi * 5.4 * u + h)) for h, a in ((.5, .5), (1, 1), (2, .7), (3, .28 * bright), (4, .42 * bright), (6, .16 * bright), (8, .20 * bright))) * e for c in (0, 1)]) * .30
    return memo[key]

if not (os.environ.get('MIX') and os.path.exists(STEMS)):
    # ---------------- score ----------------
    CH = {'Dm': (38, [50, 57, 62, 65, 69]), 'Bb': (34, [50, 58, 62, 65, 70]), 'F': (41, [53, 57, 60, 65, 72]), 'C': (36, [52, 55, 60, 64, 67]), 'Gm': (43, [50, 55, 58, 62, 67]), 'A': (33, [49, 52, 57, 61, 64]), 'D': (38, [50, 57, 62, 66, 69]), 'G': (43, [50, 55, 59, 62, 67]), 'Bm': (35, [50, 54, 59, 62, 66]), 'As': (33, [50, 52, 57, 62, 64]), 'D9': (38, [52, 57, 62, 66, 69])}
    def pad(c, b, n, g=1., bright=1700, ch=.5, org=.5, atk=.4):
        r, v = CH[c]
        for i, m in enumerate(v): put('strings', section(m, BT(n), bright, atk, .7, 3 + i), BT(b), 0, .15 * g); put('organ', organ(m, BT(n), .3, 1., .7), BT(b), 0, .10 * g * org * 2)
        if ch:
            for i, m in enumerate(v[2:]): put('choir', choir(m + (12 if i == 0 else 0), BT(n), .5), BT(b), (i - 1) * .5, .13 * g * ch * 2)
        put('bass', section(r, BT(n), 700, .08, .4, 1), BT(b), 0, .34 * g); put('bass', organ(r, BT(n), .1, .5, .3), BT(b), 0, .26 * g)
    def ost(c, b, n, g=1., div=2, bright=2400, up=0):              # the engine of the piece: a broken chord that never stops
        v = CH[c][1]; P = [0, 2, 3, 2, 4, 2, 3, 2] if div == 2 else [0, 2, 3, 4, 2, 3, 4, 3]
        for i in range(int(n * div)): m = v[P[i % 8]] + 12 * (up > 0); put('spic', spic(m, bright, .16), BT(b + i / div), .35 * (-1) ** i, g * (.36 if i % div == 0 else .24)); 
    def horn(notes, b, g=1., p=1., oct=0, lead=0):
        for n, m in notes:
            if m: 
                put('brass', brass(m + oct, BT(n) * .96, p), BT(b), -.15, .30 * g)
                if lead: put('strings', section(m + 12 + oct, BT(n) * .97, 3800, .06, .35, 9), BT(b), .2, .34 * g * lead)
            b += n
    def hit(b, g=1.): put('drums', drum(55, 1.5, .8, 3), BT(b), 0, g); put('drums', drum(41, 2.0, .4, 4), BT(b), 0, .8 * g)
    def groove(b, n, g=1., dense=1):
        for i in range(int(n * 4)):
            k = i % 16
            if k in (0, 6, 10): put('drums', drum(58, 1.1, .7, 1), BT(b + i / 4), -.1, .62 * g)
            elif dense and k in (3, 7, 12, 14, 15): put('drums', drum(96, .6, 1., 2 + k % 3), BT(b + i / 4), .5 * (-1) ** i, .30 * g)
            if dense > 1 and i % 2 == 0: put('drums', tick(i % 7, 4200), BT(b + i / 4), .4, .16 * g)
    THEME = [(3, 69), (1, 72), (2, 74), (2, 72), (3, 69), (1, 67), (4, 65)]       # a climb, a look back, a landing; over Dm Bb F C
    THEME2 = [(3, 69), (1, 72), (2, 77), (2, 76), (3, 74), (1, 72), (4, 72)]
    # night
    u = U(BT(26)); drone = np.vstack([np.sin(2 * np.pi * 36.7 * u + c) * .5 + np.sin(2 * np.pi * 73.4 * (1 + .0006 * c) * u) * .28 + .10 * np.sin(2 * np.pi * 110 * u + c * 2) for c in (0, 1)]) * sm(0, 3, u) * (1 - sm(BT(23), BT(26), u)); put('bass', drone, 0, 0, .17)
    for i, (b, m) in enumerate([(1, 86), (2.5, 81), (4, 88), (6.5, 93), (8, 84), (9.5, 89), (11, 86), (12.5, 93), (14, 96), (15, 98), (16, 93), (16.5, 96), (17, 98), (17.5, 101)]): put('keys', glass(m, 3.5), BT(b), .7 * (-1) ** i, .16)
    for i, m in enumerate([62, 69, 76]): put('choir', choir(m, BT(11), 3., 2.), BT(2), (i - 1) * .6, .13)
    # sunrise: everything leans into beat 18
    for i, m in enumerate([50, 57, 62, 64, 69]): x = section(m, BT(8), 2600, 3.5, .4, i); put('strings', x * np.linspace(.15, 1, x.shape[1]) ** 1.6, BT(10), 0, .26)
    u = U(BT(6)); put('rise', filt(noise(len(u), 8), lambda f: high(2500, 1)(f) * low(9000, 1)(f)) * (u / u[-1]) ** 3.2, BT(12), 0, .10); put('rise', endless(BT(6), 1, .5) * (u / u[-1]) ** 2, BT(12), 0, .30)
    put('boom', boom(5.5, 5), BT(18), 0, .42); hit(18, .9); pad('D', 18, 6, 1.25, 3000, .8, .9, .10); horn([(1.5, 62), (.5, 66), (4, 69)], 18, 1.15, .9, 0, .7)
    for i, m in enumerate([62, 66, 69, 74, 78, 81, 86, 90, 93]): put('keys', harp(m, 2.2), BT(18) + i * .055, -.8 + .2 * i, .32)
    # the nose cone: pulse begins
    for k, c in enumerate(['Dm', 'Bb', 'Gm']): pad(c, 24 + 4 * k, 4, .62, 1500, .25, .4); ost(c, 24 + 4 * k, 4, .55 + .12 * k, 2, 1500 + 350 * k)
    horn([(3, 57), (1, 60), (2, 62), (2, 60), (4, 58)], 24, .55, .45); [put('drums', drum(52, 1.2, .3, 6), BT(24 + 2 * k), 0, .34) for k in range(5)]
    for i in range(8): put('drums', drum(80 + 6 * i, .5, .9, i), BT(34 + i / 4), .3 * (-1) ** i, .16 + .05 * i)
    # the station: full orchestra
    put('boom', boom(4.5, 6), BT(36), 0, .30)
    for k, c in enumerate(['Dm', 'Bb', 'F']): pad(c, 36 + 4 * k, 4, 1.0, 2600, .7, .8, .12); ost(c, 36 + 4 * k, 4, .85, 2, 3000); hit(36 + 4 * k, .75)
    groove(36, 12, .8, 1); horn(THEME[:4] + [(3, 69), (1, 72)], 36, 1.05, .95, 0, .8)
    # the run: twice as many notes
    put('boom', boom(3.5, 7), BT(48), 0, .26)
    for k, c in enumerate(['Dm', 'Bb', 'C']): pad(c, 48 + 4 * k, 4, 1.05, 3200, .7, .8, .10); ost(c, 48 + 4 * k, 4, .95, 4, 3400, 0); ost(c, 48 + 4 * k, 4, .5, 2, 4200, 1); hit(48 + 4 * k, .85)
    groove(48, 11, 1., 2); horn(THEME2[:4] + [(2, 74), (2, 76)], 48, 1.15, 1.1, 0, .9)
    # the ship's camera: only a clock is left
    hit(60, .9); put('boom', boom(3., 9), BT(60), 0, .22)
    for i in range(48): put('spic', spic([38, 50, 50, 50][i % 4], 1300, .12), BT(60 + i / 4), .3 * (-1) ** i, .42 if i % 4 == 0 else .20)
    for k, (c, n) in enumerate([('Dm', 4), ('Gm', 4), ('Bb', 4)]): put('strings', section(CH[c][1][3] + 12, BT(n), 1500, .8, .6, 2), BT(60 + 4 * k), .3, .12); put('strings', section(CH[c][1][1], BT(n), 900, .8, .6, 2), BT(60 + 4 * k), -.3, .22); put('bass', section(CH[c][0], BT(n), 420, .3, .5, 2), BT(60 + 4 * k), 0, .30)
    # the last metres
    for k, (c, n) in enumerate([('Gm', 4), ('A', 4)]): pad(c, 72 + 4 * k, n, .55 + .15 * k, 1500 + 500 * k, .3, .5); ost(c, 72 + 4 * k, n, .55 + .15 * k, 2, 1700); put('drums', drum(48, 1.4, .3, 6), BT(72 + 4 * k), 0, .5); put('drums', drum(48, 1.4, .3, 6), BT(74 + 4 * k), 0, .35)
    horn([(4, 62), (4, 61)], 72, .5, .5)
    # petals: down to a heartbeat and one held note
    for b in (80, 82, 84, 86, 87.6, 89): put('heart', heart(), BT(b), 0, .75 + .05 * (b - 80))
    x = section(81, BT(10.6), 2600, 2., .10, 4); put('strings', x * np.linspace(.4, 1, x.shape[1]), BT(80), 0, .13); x = section(82, BT(4.6), 2600, 2., .10, 5); put('strings', x, BT(86), .2, .09)
    put('bass', drone[:, FS * 3:FS * 10] * sm(0, 1, U(7)) * (1 - sm(5.6, 6.9, U(7))), BT(80), 0, .15)
    # contact, at beat 91; then air
    TC = S['contact'] + 2.0; TH = S['hooks'] + 2.95; put('boom', boom(6.5, 11), TC, 0, .62); put('machine', clank(74, 4.5, 3, .8), TC, -.1, .95); put('machine', clank(183, 2.6, 4), TC + .012, .2, .45); put('machine', clank(97, 2.2, 6), TC + .21, .1, .22)
    for i, m in enumerate([62, 69, 74, 78]): put('choir', choir(m, BT(4), 1.2, 1.5), TC + .9, (i - 1.5) * .5, .15)
    for i, m in enumerate([86, 90, 93, 98]): put('keys', glass(m, 3.5), TC + 1.3 + i * B / 2, .6 * (-1) ** i, .15)
    # hooks: the machine finds the beat
    for i in range(12): b = 97 + i * .25; put('machine', clank(420 + 35 * (i % 3), .30, 20 + i, 1.4), BT(b), .45 * (-1) ** i, .16 + .01 * i); put('drums', tick(i, 2300), BT(b), .3 * (-1) ** i, .30)
    put('machine', motor(2.6, 70, 190, 5), S['hooks'] + .3, 0, .55); put('boom', boom(4., 12), TH, 0, .46); put('machine', clank(58, 4., 8, .7), TH, 0, 1.0); put('machine', clank(141, 2.2, 9), TH + .01, .2, .5); hit(TH / B, .7)
    for i, m in enumerate([74, 78, 81, 86, 90, 93, 98]): put('keys', glass(m, 2.4), TH + .06 + i * .08, -.6 + .2 * i, .16)      # the lights turn green, one after the other
    for k, c in enumerate(['G', 'As']): pad(c, 96 + 4 * k, 4, .55 + .25 * k, 1600 + 700 * k, .45, .5, .8)
    ost('As', 101, 3, .6, 2, 2400); horn([(2, 62), (1, 64), (1, 66)], 100, .6, .6)
    # home: the theme in the major, everything playing
    put('boom', boom(4.5, 13), BT(104), 0, .34); pad('G', 104, 4, 1.05, 3000, .8, .9, .08); ost('G', 104, 4, .85, 4, 3200); groove(104, 4, .9, 1); hit(104, .8); horn([(1, 67), (1, 69), (2, 71)], 104, 1.0, 1., 0, .8)
    put('boom', boom(5.5, 14), BT(108), 0, .44)
    for k, c in enumerate(['D', 'Bm', 'G']): pad(c, 108 + 4 * k, 4, 1.25, 3300, .95, 1.1, .08); ost(c, 108 + 4 * k, 4, .9, 4, 3400); ost(c, 108 + 4 * k, 4, .5, 2, 4200, 1); hit(108 + 4 * k, .95)
    groove(108, 11, 1.05, 2); horn([(3, 69), (1, 74), (2, 78), (2, 76), (3, 74), (1, 71)], 108, 1.3, 1.15, 0, 1.); horn([(4, 57), (4, 59), (4, 62)], 108, .8, .8)
    put('boom', boom(6., 15), BT(120), 0, .46); hit(120, 1.); pad('D9', 120, 5.6, 1.15, 2600, 1., 1.1, .08); horn([(5, 74)], 120, 1.1, .9, 0, .8); horn([(5, 66)], 120, .8, .8)
    for i, m in enumerate([62, 66, 69, 74, 78, 81, 86, 90, 93, 98]): put('keys', harp(m, 2.4), BT(120) + i * .06, -.8 + .17 * i, .30); put('keys', glass(98, 4), BT(122), .3, .05)
    # ---------------- effects ----------------
    G24 = lambda s, f: S[s] + f
    for s, a, d, p in [('cone', 1.2, .30, -.3), ('cone', 3.35, .22, .3), ('cone', 3.75, .16, .3), ('cone', 6.1, .30, .2), ('puff', .30, .20, -.1), ('puff', .98, .13, .3), ('puff', 1.35, .13, -.3), ('puff', 1.62, .32, 0), ('side', 1.1, .16, .4), ('side', 2.9, .14, .4), ('side', 4.1, .12, .5)]: put('jets', jet(d, int(a * 100)), S[s] + a, p, 1.0 if s == 'puff' else .5)
    put('machine', motor(4.9, 55, 128, 3), S['cone'] + 1.0, -.1, .55); put('machine', clank(88, 1.8, 14), S['cone'] + .95, -.2, .35); put('machine', clank(66, 2.2, 15), S['cone'] + 5.9, .1, .5)
    for a, d, c0, c1, p0, sd in [(.0, 1.5, 300, 1400, -.7, 1), (1.3, 1.4, 1700, 380, -.5, 2), (3.0, 1.4, 500, 1900, .6, 3), (4.2, 1.5, 2100, 420, -.6, 4), (5.2, 1.3, 700, 180, -.2, 5)]: put('whoosh', whoosh(d, c0, c1, 30 + sd), S['run'] + a, p0, .55)
    put('whoosh', whoosh(3.2, 200, 1100, 41, 1.1, .75), S['reveal'] - 1.6, -.4, .40); put('whoosh', whoosh(2.6, 160, 900, 42, 1.1, .85), S['away'] - 1.9, 0, .42)
    for i in range(8): put('beeps', beep(1480 if i % 4 else 1975), S['eye'] + .02 + i * B, .3, .30)
    for s, b, r in [('morning', 2.2, .15), ('copy', 8.0, -.15), ('go', 29.2, .15), ('ten', 65.2, -.12), ('capture', 92.6, -.1), ('welcome', 105.3, .12)]: radio(s, BT(b), 1., r)
    put('air', rumble(T, 3, 92) * .5, 0, 0, .10)
# ---------------- rooms and mix ----------------
if BUS: np.savez(STEMS, **{k: v[:, :N].astype('f4') for k, v in BUS.items()}); BUS.clear(); memo.clear()
with np.load(STEMS) as z: X = {k: z[k] for k in z.files}
t = np.arange(N) / FS
def hall(x, sec, seed, dark=3600, pre=.03):
    n = int(sec * 1.25 * FS); r = np.random.default_rng(seed); u = np.arange(n) / FS; m = quick(N + n + 4096); out = []
    for c in (0, 1): ir = filt(r.standard_normal(n), low(dark, 1)) * 10 ** (-3 * u / sec) * np.clip(u / .015, 0, 1); ir = np.concatenate([np.zeros(int(pre * FS)), ir / np.sqrt(np.sum(ir ** 2))]); out.append(np.fft.irfft(np.fft.rfft(x[c], m) * np.fft.rfft(ir, m), m)[:N])
    return np.array(out, 'f4')
GAIN = dict(strings=2.7, organ=1.25, choir=2.1, bass=2.0, spic=4.2, brass=2.3, drums=.80, keys=1.7, rise=1.5, boom=.95, heart=.85, machine=1.5, jets=.75, whoosh=1.6, beeps=.8, radio=1.0, air=1.4); GAIN.update(eval('dict(%s)' % os.environ.get('GAIN', '')))
for k in X: X[k] *= GAIN[k]
def follow(x, ms): e = np.convolve(np.abs(x).max(0)[::48], np.ones(ms) / ms, 'same'); return np.interp(np.arange(N), np.arange(len(e)) * 48, e).astype('f4')
MUS = ('strings', 'organ', 'choir', 'bass', 'spic', 'brass', 'keys', 'rise', 'drums'); duck = 1 - .30 * np.clip(follow(X['drums'], 25) * 1.2, 0, 1); say = 1 - .50 * np.clip(follow(X['radio'], 200) * 2.2, 0, 1); big = 1 - .45 * np.clip(follow(X['boom'], 90) * 1.4, 0, 1)
for k in ('strings', 'organ', 'bass'): X[k] *= duck
for k in X:
    if k != 'radio': X[k] *= say
    if k in MUS and k != 'drums': X[k] *= big
thin = lambda x, c=170: np.array([filt(q, high(c, 1)) for q in x], 'f4')
X['room'] = hall(thin(X['strings'] + 1.3 * X['choir'] + X['brass'] + X['keys'] + .8 * X['spic'], 120), 3.4, 5) * .30 + hall(thin(X['drums'] + X['machine'] * 1.2 + .7 * X['whoosh'] + .6 * X['boom']), 2.6, 7, 2400, .05) * .22
mix = sum(x.astype('f8') for x in X.values()); mix = np.array([filt(c, lambda f: (f / 25) ** 4 / (1 + (f / 25) ** 4)) for c in mix]); mix *= sm(0, .5, t) * (1 - sm(T - 1.6, T - .05, t))
gain = .225 / np.sqrt(np.convolve((mix ** 2).mean(0)[::48], np.ones(3000) / 3000, 'valid').max()); mix *= gain
lift = np.interp(t, [0, 7, 11, 12, 24, 36, 58, 60.4, 61, 64, 72, T], [1.45, 1.45, 1.2, 1., 1.15, 1., 1., 1.2, 1., 1.05, 1., 1.]); mix *= lift; mix = np.tanh(mix * 1.05) / 1.05      # quiet passages are lifted a little, as on any film
pk = np.abs(mix).max(0); top = 10 ** (-1.6 / 20); W = 240; blk = np.pad(pk, (0, -N % W)).reshape(-1, W).max(1); need = np.minimum(1, top / np.maximum(blk, 1e-9)); need = np.min([np.roll(need, i) for i in range(-3, 4)], 0); g = need.copy()
for i in range(1, len(g)): g[i] = min(need[i], g[i - 1] + (1 - g[i - 1]) * .05)
g = np.convolve(np.pad(g, 2, mode='edge'), np.ones(5) / 5, 'valid'); mix *= np.interp(np.arange(N), np.arange(len(g)) * W + W / 2, g)
db = lambda x: 20 * np.log10(np.sqrt(np.mean(np.square(x, dtype='f8'))) + 1e-9); print(f'gain {gain:.2f}, limiter to {20 * np.log10(g.min()):.1f} dB, active {100 * np.mean(g < .98):.0f} %, peak {np.abs(mix).max():.3f}'); print('shot    ' + ' '.join(f'{k[:7]:>7}' for k in X) + '     mix')
for i, n in L: a = int(S[i] * FS); b = a + n * FS // FPS; print(f'{i:>8}' + ' '.join(f'{max(-99, db(x[:, a:b] * gain)):7.1f}' for x in X.values()) + f'{db(mix[:, a:b]):8.1f}')
d = (np.clip(mix.T, -1, 1) * 8388607).astype('<i4').reshape(-1).view('u1').reshape(-1, 4)[:, :3].tobytes(); w = wave.open(os.path.join(work, 'sound.wav'), 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(FS); w.writeframes(d); w.close(); print('sound.wav', round(T, 2), 's')
# loudness of every part, twenty times a second, for the chart on the page
h = FS // 20; json.dump({'step': .05, 'parts': {k: [int(max(-60, db(x[:, i:i + h] * gain))) for i in range(0, N - h + 1, h)] for k, x in {**X, 'mix': mix / gain}.items()}}, open(os.path.join(work, 'levels.json'), 'w'))
