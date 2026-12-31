"""Render the film's original, sample-free stereo Foley and ambience."""

from array import array
from math import cos, exp, pi, sin, tanh
from pathlib import Path
from random import Random
import json
import os
import subprocess
import sys
import wave


RATE = 48_000
DURATION = 54
SAMPLES = RATE * DURATION
WORK = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / ".work"
WORK.mkdir(parents=True, exist_ok=True)
LEFT = array("f", [0]) * SAMPLES
RIGHT = array("f", [0]) * SAMPLES


def clamp(x, lo=0.0, hi=1.0):
    return max(lo, min(hi, x))


def smooth(lo, hi, t):
    u = clamp((t - lo) / (hi - lo))
    return u * u * (3 - 2 * u)


def envelope(start, attack, release, end, t):
    return smooth(start, attack, t) * (1 - smooth(release, end, t))


def interpolate(points, t):
    for a, b in zip(points, points[1:]):
        if t < b[0]:
            x = smooth(a[0], b[0], t)
            return a[1] * (1 - x) + b[1] * x
    return points[-1][1]


def gains(pan):
    p = (clamp(pan, -.99, .99) + 1) * pi * .25
    return cos(p), sin(p)


class Air:
    def __init__(self, seed):
        self.rng = Random(seed)
        self.dark = self.breath = self.detail = self.turn = 0.0

    def step(self):
        n = self.rng.random() * 2.0 - 1.0
        self.dark += .0031 * (n - self.dark)
        self.breath += .033 * (n - self.breath)
        self.detail += .24 * (n - self.detail)
        self.turn += .00046 * (n - self.turn)
        return self.dark, self.breath, self.detail, self.turn, n


def beds():
    """A moving, three-band wind field and a decorrelated coast and rain field."""
    left, right, middle = Air(813), Air(1081), Air(533)
    wind_curve = [
        (0, .12), (4.80, .14), (8.84, .85), (12.20, .53), (15.8, .68),
        (19.0, .59), (23.99, .76), (26.0, .94), (31.0, .91),
        (34.3, 1.0), (36.0, .56), (38.0, .36), (41.30, .099),
        (44.18, .065), (48.22, .28), (51.60, .31), (54, .13),
    ]
    params = []
    for k in range(0, SAMPLES, 384):
        t = k / RATE
        fly = interpolate(wind_curve, t)
        gain = fly * (.88 + .11 * sin(t * 5.3) + .075 * sin(t * 1.91 + .38))
        pan = .27 * sin(t * .72) + .12 * sin(t * 1.82)
        surf = envelope(13.44, 16.5, 18.18, 21.52, t)
        surf += .14 * envelope(0.0, .58, 4.11, 6.99, t)
        surf += .19 * envelope(47.20, 49.7, 52.41, 54.4, t)
        rain = envelope(24.30, 26.25, 33.85, 35.65, t)
        focus = envelope(43.74, 44.12, 44.56, 44.96, t)
        params.append((gain, pan, surf, rain, focus))

    for k in range(SAMPLES):
        wl, al, hl, lowl, nl = left.step()
        wr, ar, hr, lowr, nr = right.step()
        wc, ac, hc, lowc, nc = middle.step()
        wind, pan, surf, rain, focus = params[k // 384]
        plane = wind * .86 * (1 - .42 * focus)
        center = plane * (.44 * wc + .42 * lowc)
        left_wind = plane * (1 - pan) * (.83 * wl + .147 * al + .037 * hl)
        right_wind = plane * (1 + pan) * (.83 * wr + .147 * ar + .037 * hr)
        washed = .13 * rain * (.28 + .72 * abs(ac) * 5)
        left_rain = washed * (.28 * (nl - hl) + 1.11 * al + .23 * hc)
        right_rain = washed * (.28 * (nr - hr) + 1.11 * ar + .23 * hc)
        surf_l = surf * (.43 * (hl - al) + .19 * ac + .48 * wl)
        surf_r = surf * (.43 * (hr - ar) + .19 * ac + .48 * wr)
        LEFT[k] += center + left_wind + left_rain + surf_l
        RIGHT[k] += center + right_wind + right_rain + surf_r


def noise_event(start, duration, amount, pan, seed, kind):
    """Short bursts, with unequal delays for the reflections in each channel."""
    gl, gr = gains(pan)
    air = Air(seed)
    first = round(start * RATE)
    count = round(duration * RATE)
    phase = 0.0
    for j in range(count):
        t = j / RATE
        u = j / count
        lo, mid, high, sub, white = air.step()
        if kind == "gust":
            e = sin(pi * u) ** 1.35
            sample = e * (2.6 * lo + .77 * mid + .162 * high + 1.33 * sub)
        elif kind == "thunder":
            e = (1 - exp(-t * 18)) * exp(-u * 4.1)
            phase += (43 + 24 * exp(-u * 10) + 9 * sin(u * 26)) / RATE
            sample = (e * (4.9 * sub + 2.27 * lo + .17 * mid + .24 * sin(2*pi*phase))
                      + exp(-t * 38) * .53 * (white + high))
        elif kind == "impact":
            e = exp(-t * 21)
            phase += (49 + 92 * exp(-t * 45)) / RATE
            sample = e * (2.7 * lo + .31 * mid + .29 * sin(2*pi*phase)) + exp(-t * 180) * white * .29
        elif kind == "cloth":
            e = exp(-u * 6.2) * smooth(0, .028, u)
            sample = e * (.54 * white + .62 * high + .71 * mid)
        elif kind == "spray":
            e = sin(pi * u) ** 1.8
            sample = e * (.17 * white + .67 * high + .41 * mid + 1.31 * lo + .29 * sub)
        else:
            e = exp(-u * 7)
            sample = e * (.65 * white + .84 * mid + .30 * high)
        k = first + j
        s = amount * sample
        if 0 <= k < SAMPLES:
            LEFT[k] += gl * s
            RIGHT[k] += gr * s
        if kind in {"thunder", "impact", "gust"}:
            delay = 4321 if kind == "thunder" else 1173
            if 0 <= k+delay < SAMPLES:
                LEFT[k+delay] += gr * s * .19
            if 0 <= k+delay+612 < SAMPLES:
                RIGHT[k+delay+612] += gl * s * .17


def bird(start, duration, pan, amount, seed):
    """A little moving coast bird, made from one chirped resonator and noise."""
    first = round(start * RATE)
    count = round(duration * RATE)
    gl, gr = gains(pan)
    phase = 0
    noise = Random(seed)
    for j in range(count):
        t = j / RATE
        u = j / count
        flap = (0.6 + .4 * sin(t * 50 + .95)) ** 2
        f = 1020 + 830 * sin(u * pi * .96) - 410 * u + 86 * sin(t * 68)
        phase += 2 * pi * f / RATE
        e = sin(pi * u) ** 1.9
        out = amount * e * flap * (.56 * sin(phase) + .22 * sin(phase * 2.013) + .13 * (noise.random()*2-1))
        k = first + j
        LEFT[k] += gl * out
        RIGHT[k] += gr * out
        if k + 1341 < SAMPLES:
            LEFT[k+1341] += gr * out * .11
            RIGHT[k+1341] += gl * out * .11


def brass_click(start, duration, impact, pan, seed):
    """An impulse into inharmonic metal modes with a separately modeled attack."""
    noise = Random(seed)
    freqs = tuple(f * (.88 + noise.random() * .24) for f in (989, 1642, 2661, 3702, 5775))
    amps = (.38, .31, .25, .125, .09)
    decays = (10, 15, 22, 31, 58)
    start_sample = round(start * RATE)
    gl, gr = gains(pan)
    for i in range(round(duration * RATE)):
        t = i / RATE
        k = i + start_sample
        if k >= SAMPLES:
            break
        s = sum(a * sin(2*pi*f*t) * exp(-t*d) for f, a, d in zip(freqs, amps, decays))
        s = impact * (s * (1-exp(-t*2600)) + .21 * exp(-t*260) * (noise.random()*2-1))
        LEFT[k] += gl * s
        RIGHT[k] += gr * s
        if k+2570 < SAMPLES:
            LEFT[k+2570] += gr * s * .17
            RIGHT[k+2570] += gl * s * .17


def cue_edit():
    r = Random(6742)
    for start, duration, pan, strength in [
        (.55,.241,-.49,.028),(.81,.152,-.64,.020),(2.88,.31,.57,.026),(3.23,.18,.40,.019),
        (10.17,.291,.67,.025),(10.49,.24,.52,.022),(11.45,.41,.42,.032),
        (15.28,.30,-.64,.023),(36.81,.45,.49,.021),(38.30,.29,-.69,.017),
        (50.77,.22,.42,.021),(51.34,.24,.52,.018),
    ]:
        bird(start,duration,pan,strength,r.randrange(100_000))
    for start, width, power, pan, kind in [
        (1.06,.17,.050,-.23,"cloth"),(1.62,.21,.045,.27,"cloth"),(4.20,.37,.052,-.35,"cloth"),
        (5.04,.45,.191,.12,"impact"),(5.69,.47,.168,-.23,"impact"),(6.28,.59,.139,.24,"impact"),
        (6.92,.39,.103,-.04,"impact"),(7.60,.25,.093,.21,"cloth"),(7.41,2.33,.238,.15,"gust"),
        (8.75,.34,.068,.49,"cloth"),(10.40,.99,.135,-.43,"gust"),(12.49,1.80,.158,.56,"gust"),
        (14.83,4.01,.167,-.21,"spray"),(16.46,2.85,.165,.67,"spray"),
        (17.61,1.74,.241,-.62,"spray"),(18.31,.94,.161,.21,"spray"),
        (19.80,1.81,.183,.49,"gust"),(21.98,1.25,.184,-.66,"gust"),(23.60,1.25,.157,.65,"gust"),
        (25.78,2.1,.83,.38,"thunder"),(26.72,.27,.118,-.39,"cloth"),(28.13,.482,.101,.71,"cloth"),
        (28.65,1.02,.179,-.35,"gust"),(30.84,2.02,.70,-.65,"thunder"),
        (32.77,1.93,.286,.14,"gust"),(33.96,2.07,1.04,.44,"thunder"),(34.53,1.94,.259,-.43,"gust"),
        (37.0,2.82,.110,-.29,"gust"),(39.60,.52,.104,-.24,"cloth"),(40.31,.41,.181,.22,"impact"),
        (40.52,.305,.091,.04,"cloth"),(41.98,.12,.043,-.21,"cloth"),(42.50,.20,.060,-.12,"cloth"),
        (43.39,.14,.040,.24,"cloth"),(44.138,.24,.142,.17,"impact"),(44.33,1.96,.224,.11,"gust"),
        (44.47,2.6,.326,.03,"thunder"),(45.42,3.72,.224,-.32,"gust"),(47.31,2.8,.140,.53,"spray"),
        (49.90,1.43,.088,-.37,"gust"),
    ]:
        noise_event(start,width,power,pan,r.randrange(100_000),kind)

    for start, duration, strength, pan in [
        (1.60,.53,.010,.02),(5.28,.20,.045,.29),(6.15,.21,.039,-.32),(7.46,.33,.059,.11),
        (13.32,.35,.042,-.38),(25.11,.33,.037,.41),(27.54,.27,.061,.20),(30.18,.21,.032,-.26),
        (34.51,.23,.051,.14),(40.61,.26,.065,-.31),(42.38,.22,.016,.26),(44.05,.61,.079,.22),
        (44.67,.80,.045,-.35),(46.51,.67,.041,-.14),(47.28,.68,.029,.41),(50.89,.82,.021,-.17),
    ]:
        brass_click(start,duration,strength,pan,r.randrange(100_000))

    # Individual drops strike the stretched wing during the squall.
    for _ in range(128):
        t = r.uniform(24.59, 34.83)
        openness = envelope(24.35, 26.65, 33.64, 35.02, t)
        noise_event(t,r.uniform(.017,.061),openness*r.uniform(.025,.087),r.uniform(-.9,.9),
                    r.randrange(100_000),"tap")

    # A moving bed of pollen and opening stems under the wave of light.
    for i in range(164):
        t = 44.47+r.random()**1.66*4.91
        direction = r.uniform(-.93,.93)
        n = 1 - smooth(44.72,49.31,t)
        noise_event(t,r.uniform(.025,.095),r.uniform(.035,.115)*n,direction,r.randrange(100_000),"tap")
        if i % 9 == 0:
            brass_click(t,.39,.017*n,direction,r.randrange(100_000))


def write_mix():
    data = array("h")
    ceiling = 0
    for k, (left, right) in enumerate(zip(LEFT, RIGHT)):
        sec = k / RATE
        gate = envelope(0,.39,53.18,54,sec)
        a, b = (tanh(1.23 * x) * gate * .91 for x in (left, right))
        ceiling = max(ceiling, abs(a), abs(b))
        data.extend((round(a*32767), round(b*32767)))
    if sys.byteorder != "little":
        data.byteswap()
    foley=WORK / "foley.wav"
    with wave.open(str(foley),"wb") as track:
        track.setparams((2,2,RATE,0,"NONE","not compressed"))
        track.writeframes(data.tobytes())
    print(f"{DURATION:.2f} s stereo effects, peak {ceiling:.3f} FS")
    return foley


def master(foley):
    ffmpeg=os.environ.get("FFMPEG","ffmpeg")
    settings="loudnorm=I=-17.5:LRA=13:TP=-1.6"
    cmd=[ffmpeg,"-nostdin","-hide_banner","-i",str(foley)]
    measured=subprocess.run(
        [*cmd,"-af",settings+":print_format=json","-f","null","-"],
        capture_output=True,text=True,check=True,
    ).stderr
    stats,_=json.JSONDecoder().raw_decode(measured[measured.rfind("{"):])
    values=":".join(f"measured_{key}={stats['input_'+key]}" for key in ("i","lra","tp","thresh"))
    adjusted=settings+":"+values+":offset="+stats["target_offset"]+":linear=true"
    subprocess.run(
        [*cmd,"-loglevel","error","-y","-af",adjusted,"-ar",str(RATE),"-ac","2",
         "-c:a","pcm_s24le","-t",str(DURATION),str(WORK / "mix.wav")],
        check=True,
    )


if __name__ == "__main__":
    beds()
    cue_edit()
    master(write_mix())
