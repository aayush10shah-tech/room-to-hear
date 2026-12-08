"""Music, sound effects, the real app audio, and the final mix. Music and effects are synthesized,
so there is nothing to license. The two clips are the app's own sample (public/samples/bus.mp3)
and the app's own "Download with pauses" export of it (work/paced.wav).
Reads work/voice.wav, timeline.json, events.json, clips.json; writes work/mix.wav.
Usage: python audio.py <ffmpeg>"""
import json, subprocess, sys
import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

FF = sys.argv[1]
SR = 48000
rng = np.random.default_rng(11)
tl = json.load(open("work/timeline.json"))
events = json.load(open("work/events.json"))
clips = json.load(open("work/clips.json"))
N = int((tl["duration"] + 0.8) * SR)


def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], "band", fs=SR, output="sos"), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, "low", fs=SR, output="sos"), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, "high", fs=SR, output="sos"), x)
def tt(d): return np.arange(int(d * SR)) / SR
def noise(d): return rng.standard_normal(int(d * SR))


def put(buf, x, t, g=1.0, pan=0.0):
    i = int(t * SR)
    x = x[: max(0, len(buf) - i)]
    if len(x):
        buf[i:i + len(x), 0] += x * g * np.cos((pan + 1) * np.pi / 4) * 1.414
        buf[i:i + len(x), 1] += x * g * np.sin((pan + 1) * np.pi / 4) * 1.414


def fx(kind):
    if kind in ("key", "tick"):
        t = tt(.06)
        return bp(noise(.06), 1800, 5200) * np.exp(-t * 110) * .5 + (np.sin(2 * np.pi * 1700 * t) * np.exp(-t * 90) * .15 if kind == "tick" else 0)
    if kind == "click":
        t = tt(.09)
        return bp(noise(.09), 900, 4200) * np.exp(-t * 80) * .9 + np.sin(2 * np.pi * 210 * t) * np.exp(-t * 60) * .4
    if kind == "pop":
        t = tt(.18)
        return np.sin(2 * np.pi * (520 + 380 * np.exp(-t * 30)) * t) * np.exp(-t * 26) * .45
    if kind == "snap":
        t = tt(.12)
        return bp(noise(.12), 2500, 8000) * np.exp(-t * 70) * .7 + np.sin(2 * np.pi * 980 * t) * np.exp(-t * 50) * .25
    if kind == "stamp":
        t = tt(.4)
        return np.sin(2 * np.pi * (55 * t + 50 * (1 - np.exp(-t * 28)) / 28)) * np.exp(-t * 12) + lp(noise(.4), 900) * np.exp(-t * 30) * 1.2
    if kind in ("whoosh", "swoosh", "swipe"):
        d = {"whoosh": .55, "swoosh": .45, "swipe": .3}[kind]
        lo, hi = {"whoosh": (300, 1600), "swoosh": (500, 3000), "swipe": (1800, 6000)}[kind]
        t = tt(d)
        return bp(noise(d), lo, hi) * np.sin(np.pi * t / d) ** 2 * .6
    if kind == "chime":
        t = tt(2.0)
        return sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) * a for f, d, a in [(784, 2.2, .3), (1176, 3, .16), (1568, 4, .08), (2352, 6, .04)])
    raise ValueError(kind)


sfx = np.zeros((N, 2))
lib = {}
for e in events:
    lib.setdefault(e["kind"], fx(e["kind"]))
    put(sfx, lib[e["kind"]], max(0, e["t"]), e["gain"] * (.9 + .2 * rng.random()), pan=float(rng.uniform(-.2, .2)))

# --- the real app audio
app = np.zeros((N, 2))
for c in clips:
    src = "../../public/samples/bus.mp3" if c["id"] == "fast" else "work/paced.wav"
    raw = subprocess.run([FF, "-loglevel", "error", "-i", src, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    y = np.frombuffer(raw, np.float32)[: int(c["dur"] * SR)].copy()
    y *= np.minimum(1, np.arange(len(y))[::-1] / (.25 * SR))  # short fade at the cut
    y = y / (np.abs(y).max() + 1e-9) * .8
    put(app, y, c["start"], 1.0)

# --- music: slow, sparse piano; it rests whenever the app audio plays
BPM = 76
B = 60 / BPM
def mid(m): return 440 * 2 ** ((m - 69) / 12)


def piano(m, d):
    t = tt(d + 1.2)
    f = mid(m)
    e = np.exp(-t * 1.1) * np.minimum(1, t * 300) * np.where(t > d, np.exp(-(t - d) * 5), 1)
    return (np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) * np.exp(-t * 2) + .12 * np.sin(6 * np.pi * f * t) * np.exp(-t * 3)) * e


CH = [[57, 64, 69, 72], [53, 60, 65, 69], [48, 55, 64, 67], [55, 62, 67, 71]]  # Am Fmaj C G, spread
keys = np.zeros((N, 2))
t0, bar = 0.0, 0
while t0 < tl["duration"]:
    ch = CH[bar % 4]
    for n, m in enumerate(ch):
        put(keys, piano(m, 2.6 * B), t0 + n * .11, .07, (n - 1.5) * .3)
    put(keys, piano(ch[-1] + 12, B), t0 + 2.5 * B, .035, .4)  # one high note, then space
    t0 += 4 * B
    bar += 1


def verb(x, d=2.2):
    n = int(d * SR)
    t = np.arange(n) / SR
    ir = np.stack([lp(hp(rng.standard_normal(n) * np.exp(-t * 3.2), 200), 6000) for _ in range(2)], 1)
    ir /= np.sqrt((ir ** 2).sum(0))
    return np.stack([fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in (0, 1)], 1)


music = keys + .35 * verb(keys)
music /= np.abs(music).max()
gate = np.ones(N)
for c in clips:  # music fades out under each clip
    a, b = int((c["start"] - .6) * SR), int((c["start"] + c["dur"] + .3) * SR)
    gate[max(0, a):b] = 0
gate = np.clip(fftconvolve(gate, np.hanning(int(.8 * SR)) / (np.hanning(int(.8 * SR)).sum()), "same"), 0, 1)[:, None]

v, vs = sf.read("work/voice.wav")
v = hp(resample_poly(v, SR, vs), 80)
voice = np.zeros((N, 2))
put(voice, v, 0, 1.0)

w = int(.02 * SR)
lvl = np.sqrt(np.maximum(0, fftconvolve(voice[:, 0] ** 2, np.ones(w) / w, "same")))
win = np.hanning(int(.35 * SR))
env = np.clip(fftconvolve((lvl > .012).astype(float), win / win.sum(), "same") * 1.6, 0, 1)[:, None]
fade = np.minimum(1, np.arange(N)[::-1] / (2.0 * SR))[:, None]
bed = music * (.3 - .2 * env) * gate * fade
hits = sfx * (.55 - .2 * env)
mix = voice + bed + hits + app


def rms(x): return 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)


act = env[:, 0] > .9
print("while speaking: voice %.1f dB, music %.1f dB; app clips %.1f dB" % (rms(voice[act]), rms(bed[act]), rms(app[np.abs(app[:, 0]) > 0])))
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
mix *= .93 / np.abs(mix).max()
sf.write("work/mix.wav", mix.astype(np.float32), SR)
print("mix", round(N / SR, 2), "s, events", len(events), "clips", [(c["id"], c["start"], c["dur"]) for c in clips])
