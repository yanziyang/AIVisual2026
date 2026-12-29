"""Makes the whole soundtrack from numbers: no recordings, no samples. Needs numpy only.
   python src/sound.py WORKDIR     writes WORKDIR/sound.wav (48 kHz, 24 bit) and WORKDIR/levels.json
   Three layers: a small kitchen, the chocolate (timed to the pours in 05-chocolate.js), and six bars of slow electric piano at 90 beats a minute.
"""
import sys, json, wave, os
import numpy as np
work = sys.argv[1]; FS = 48000; T = 385 / 24; N = int(T * FS); BEAT = 60 / 90; BAR = 4 * BEAT
U = lambda s: np.arange(int(s * FS)) / FS; hz = lambda m: 440 * 2 ** ((m - 69) / 12); rng = np.random.default_rng(12)
sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1))
BUS = {}
def put(bus, x, when, pan=0., g=1.):
    b = BUS.setdefault(bus, np.zeros((2, N + 8 * FS))); x = np.atleast_2d(x); x = np.vstack([x, x]) if len(x) == 1 else x; i = int(round(when * FS)); j = max(0, -i); n = min(x.shape[1], b.shape[1] - i); a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    if n > j: b[0, i + j:i + n] += x[0, j:n] * g * np.cos(a) * 1.414; b[1, i + j:i + n] += x[1, j:n] * g * np.sin(a) * 1.414
def filt(x, g): n = 1 << int(np.ceil(np.log2(x.shape[-1] + 4096))); return np.fft.irfft(np.fft.rfft(x, n) * g(np.fft.rfftfreq(n, 1 / FS)), n)[..., :x.shape[-1]]
low = lambda c, p=2: (lambda f: 1 / np.sqrt(1 + (f / c) ** (2 * p))); high = lambda c, p=2: (lambda f: 1 / np.sqrt(1 + (c / np.maximum(f, .1)) ** (2 * p))); bell = lambda f, c, w: np.exp(-(np.log2(np.maximum(f, 1) / c) / w) ** 2)
def wander(t, rate, lo, hi): k = rng.random(int(t[-1] * rate) + 4); y = t * rate; i = y.astype(int); f = y - i; f = f * f * (3 - 2 * f); return lo + (hi - lo) * (k[i] * (1 - f) + k[i + 1] * f)
t = U(T)

# ---------------- the kitchen ----------------
for c in (0, 1):
    hum = sum(np.sin(2 * np.pi * f * t + rng.random() * 6) * a for f, a in ((50, .5), (100, 1.), (150, .3), (200, .35), (301, .12)))                      # the freezer cabinet
    air = filt(rng.standard_normal(N), lambda f: low(420, 1)(f) * high(70, 1)(f) + .02 * low(5000)(f))
    x = np.zeros((2, N)); x[c] = air * wander(t, .7, .7, 1.1) * .03 + hum * .0022; put('room', x, 0)
def clink(m, sec, seed):                                                                    # a spoon somewhere behind us
    u = U(sec); r = np.random.default_rng(seed); return sum(np.sin(2 * np.pi * m * k * u + r.random() * 6) * a * np.exp(-u * d) for k, a, d in ((1, 1, 9), (2.76, .6, 16), (5.4, .35, 28), (8.9, .2, 45)))
for when, m, p, g in ((.62, 2350, -.7, .014), (.71, 2710, -.65, .008), (5.72, 1930, .75, .012), (12.33, 2520, -.55, .010), (12.41, 2210, -.5, .007)): put('far', clink(m, .7, int(when * 100)), when, p, g)

# ---------------- the chocolate ----------------
# [second, how much is falling, where it lands: left -1 .. right 1], read off the stream keys
POUR = [(0, .45, -.1), (.25, .5, -.3), (.5, .5, .1), (.62, .1, 0), (.95, .1, -.2), (1.05, .45, -.2), (1.12, 0, -.2), (1.7, 0, 0), (2.28, .1, .2), (2.36, .6, -.1), (2.6, .9, .1), (2.8, .8, .2), (3.0, .85, -.2), (3.3, 1., -.2), (3.65, .75, .3), (4.0, .6, .6), (4.3, .7, .3), (4.6, .7, -.25), (5.1, .6, -.3), (5.36, .25, -.2), (5.42, 0, -.2),
    (6.42, 0, -.1), (6.5, .7, -.1), (6.9, 1., .8), (7.4, 1., .85), (7.75, .8, .2), (8.1, .8, -.3), (8.5, 1., -.5), (8.8, 1.1, -.1), (9.0, 1.15, .2), (9.3, 1., 0), (9.6, 1., -.3), (10.0, 1.05, -.5), (10.4, .85, -.4), (10.8, .8, .5), (11.2, .8, .7), (11.6, .5, .2), (11.95, .5, -.7), (12.1, 0, -.8), (12.84, 0, 0), (12.9, .7, .1), (13.2, .7, .1), (13.36, 0, -.3), (14.05, 0, -.3), (14.12, .55, -.3), (14.5, .7, -.2), (15.0, .5, 0), (15.3, .3, 0), (15.38, 0, 0)]
P = np.array(POUR); flow = np.interp(t, P[:, 0], P[:, 1]); side = np.interp(t, P[:, 0], P[:, 2]) * .55; a = (side + 1) * np.pi / 4
sheet = filt(rng.standard_normal(N), lambda f: bell(f, 420, .9) + .22 * bell(f, 1500, .7) + .05 * bell(f, 4200, .6)); body = filt(rng.standard_normal(N), lambda f: bell(f, 150, .7))
x = (sheet * wander(t, 11, .45, 1.25) * .34 + body * wander(t, 6, .3, 1.2) * .55) * flow ** 1.3; put('pour', np.vstack([x * np.cos(a), x * np.sin(a)]) * 1.4, 0, 0, .19)
when = 0.                                                                                   # thick bubbles closing: a short rising whistle, low and soft
while when < T - .3:
    f = float(np.interp(when, P[:, 0], P[:, 1])); when += rng.exponential(.045 if f > .3 else .13)
    if f < .08 or when > T - .3: continue
    m = rng.uniform(170, 520) * (1.25 - .3 * f); u = U(.09); y = np.sin(2 * np.pi * (m * u + m * 3.2 * u * u)) * np.exp(-u * rng.uniform(45, 90)) * np.minimum(u / .003, 1); put('pour', y, when, float(np.interp(when, P[:, 0], P[:, 2])) * .55 + rng.uniform(-.15, .15), rng.uniform(.01, .075) * f)
def plop(size): u = U(.28); f = 95 + 120 / size * np.exp(-u * 30); return np.sin(2 * np.pi * np.cumsum(f) / FS) * np.exp(-u * 19) * np.minimum(u / .004, 1) + filt(np.random.default_rng(int(size * 99)).standard_normal(len(u)), lambda q: bell(q, 600, .8)) * np.exp(-u * 40) * .5
for when, s, p in ((2.34, 1.1, -.1), (2.66, 1.5, .1), (3.0, 1.4, -.2), (6.5, 1.2, -.1), (8.66, 1.7, -.3), (12.88, 1.1, .1), (14.1, 1., -.3)): put('pour', plop(s), when, p, .13 * s)
for when, d, g, p0, p1 in ((1.7, .7, .05, -.5, .6), (2.62, .6, .13, -.4, .3), (8.5, .8, .09, -.6, .5), (10.5, .6, .05, -.5, .7)):                                  # the ladle and the lens moving
    u = U(d); e = np.sin(np.pi * np.clip(u / d, 0, 1)) ** 2; y = filt(np.random.default_rng(int(when * 10)).standard_normal(len(u)), lambda f: bell(f, 700, 1.1)) * e; q = (np.linspace(p0, p1, len(u)) + 1) * np.pi / 4; put('pour', np.vstack([y * np.cos(q), y * np.sin(q)]) * 1.4, when, 0, g)

# ---------------- the music ----------------
def keys(m, sec, v=1.):                                                                      # a tine piano: a sine bent by its own octave, a bell in the attack, slow tremolo between the speakers
    u = U(sec + .5); f = hz(m); d = np.exp(-u * (.75 + (m - 40) * .018)); e = np.minimum(u / .004, 1) * np.clip((sec + .5 - u) / .5, 0, 1) ** 1.5
    x = np.sin(2 * np.pi * f * u + (1.1 * v) * np.exp(-u * 3) * np.sin(2 * np.pi * f * u) + .32 * v * np.exp(-u * 13) * np.sin(2 * np.pi * f * 14 * u)) * d * e; w = .22 * np.sin(2 * np.pi * 2.25 * u); return np.vstack([x * (1 + w), x * (1 - w)]) * v
def bass(m, sec): u = U(sec + .1); f = hz(m); return (np.sin(2 * np.pi * f * u) + .35 * np.sin(4 * np.pi * f * u) * np.exp(-u * 5) + .1 * np.sin(6 * np.pi * f * u) * np.exp(-u * 9)) * np.minimum(u / .008, 1) * np.exp(-u * 1.4) * np.clip((sec + .1 - u) / .1, 0, 1)
def brush(sec, c, seed): u = U(sec); return filt(np.random.default_rng(seed).standard_normal(len(u)), lambda f: bell(f, c, .7)) * np.minimum(u / .01, 1) * np.exp(-u * 5 / sec)
CH = [(29, [57, 60, 64, 67]), (28, [55, 59, 62, 66]), (26, [53, 57, 60, 64]), (31, [53, 57, 59, 64]), (24, [52, 55, 59, 62]), (24, [52, 57, 62, 67])]        # Fmaj9  Em9  Dm9  G13  Cmaj9  C6/9
CH[1] = (28, [55, 59, 62, 64])
TUNE = [(1.5, 72, 1), (2.5, 76, 1.4), (4, 79, 1.2), (5.5, 78, .5), (6, 74, 1.8), (8.5, 77, 1), (9.5, 76, .5), (10, 72, 1.8), (12.5, 71, 1), (13.5, 74, .5), (14, 76, 1.8), (16.5, 79, .5), (17, 83, 1), (18, 79, 1.8), (20, 84, 4)]
for i, (r, c) in enumerate(CH):
    b = i * BAR
    for k, m in enumerate(c): put('keys', keys(m, BAR * (1. if i < 5 else 1.2), .62), b + k * .014 + (.01 if i else .05), 0, .085)
    if i < 5:
        for k, m in enumerate(c[1:]): put('keys', keys(m, BEAT * 1.2, .45), b + 2.5 * BEAT + k * .009, 0, .055)
    put('bass', bass(r + 12, BEAT * (2.3 if i < 5 else 3.6)), b + .012, 0, .17)
    if i < 5: put('bass', bass(r + 12 + (7 if i % 2 else 12), BEAT * 1.2), b + 2.5 * BEAT, 0, .11)
    if i > 0:
        for q in range(8 if i < 5 else 1): put('brush', brush(.16 if q % 2 else .10, 6200, i * 9 + q), b + (q * .5 + (.06 if q % 2 else 0)) * BEAT, .25, .02 * (1.3 if q in (2, 6) else .7))
        if i < 5:
            for q in (1, 3): put('brush', brush(.34, 2300, i * 31 + q), b + q * BEAT, -.15, .022)
for b, m, d in TUNE: put('tune', keys(m, d * BEAT + .5, .8), b * BEAT, .1, .075)

# ---------------- mix ----------------
def hall(x, sec, seed, c): u = U(sec); r = np.random.default_rng(seed); ir = np.vstack([filt(r.standard_normal(len(u)), lambda f: low(c, 1)(f) * high(220)(f)) * np.exp(-u * 6.9 / sec) for _ in (0, 1)]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True)); n = 1 << int(np.ceil(np.log2(x.shape[1] + ir.shape[1]))); return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)[:, :x.shape[1]]
music = BUS['keys'] + BUS['tune']; duck = 1 - .28 * np.pad(filt(np.minimum(flow, 1), low(3, 1)), (0, BUS['keys'].shape[1] - N))
mix = BUS['room'] + BUS['pour'] + hall(BUS['pour'], .35, 5, 3000) * .22 + hall(BUS['far'], .9, 6, 6000) * .9 + BUS['far'] * .4 + (music * .9 + hall(music, 1.7, 7, 4200) * .28 + BUS['bass'] + BUS['brush'] + hall(BUS['brush'], .8, 8, 7000) * .15) * duck
mix = filt(mix, high(32))[:, :N]; mix *= sm(0, .12, t) * (1 - sm(T - .55, T - .02, t))
k = filt(mix, lambda f: high(60)(f) * (1 + .58 * f * f / (f * f + 1500 ** 2))); w = int(.4 * FS); e = np.array([(k[:, i:i + w] ** 2).mean(1).sum() for i in range(0, N - w, w // 4)]); e = e[e > 1e-7]; e = e[e > .1 * e.mean()]; mix *= 10 ** ((-16 - (10 * np.log10(e.mean()) - .69)) / 20); mix = np.tanh(mix / .86) * .86
raw = (np.clip(mix.T, -1, 1) * 8388607).astype('<i4').reshape(-1, 1).view('u1').reshape(-1, 4)[:, :3].tobytes()
with wave.open(os.path.join(work, 'sound.wav'), 'wb') as f: f.setnchannels(2); f.setsampwidth(3); f.setframerate(FS); f.writeframes(raw)
B = 480; lev = lambda x: [round(float(np.sqrt((x[:, i * N // B:(i + 1) * N // B] ** 2).mean())), 4) for i in range(B)]
json.dump({'mix': lev(mix), 'pour': lev(BUS['pour'][:, :N]), 'music': lev((music + BUS['bass'])[:, :N]), 'flow': [round(float(v), 3) for v in flow[::N // B][:B]]}, open(os.path.join(work, 'levels.json'), 'w')); print('sound.wav', round(T, 2), 's, peak', round(float(abs(mix).max()), 3))
