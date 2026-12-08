"""Narration with Kokoro (local, Apache-2.0). Writes work/voice.wav and work/timeline.json.
A scene with "clip" reserves that many seconds for real app audio (mixed in by audio.py).
Usage: python tts.py <dir with kokoro-v1.0.int8.onnx and voices-v1.0.bin>"""
import json, re, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

k = Kokoro(f"{sys.argv[1]}/kokoro-v1.0.int8.onnx", f"{sys.argv[1]}/voices-v1.0.bin")
SR = 24000
FT = json.load(open("work/footage.json"))


def spoken(t):
    for a, b in [("ADHD", "A D H D"), ("thirty-six", "thirty six")]:
        t = t.replace(a, b)
    return t


def trim(x, th=0.006):
    idx = np.where(np.abs(x) > th)[0]
    return x[max(0, idx[0] - 600): idx[-1] + 1800] if len(idx) else x


t, parts, scenes = 0.0, [], []


def silence(s):
    global t
    parts.append(np.zeros(int(s * SR), np.float32)); t += int(s * SR) / SR


for sc in json.load(open("script.json", encoding="utf8")):
    start = t; silence(sc["pre"]); lines = []; clip = None
    if "clip" in sc:
        dur = FT["pacedDur"] if sc["clip"]["id"] == "paced" else sc["clip"]["dur"]
        clip = dict(id=sc["clip"]["id"], start=round(t, 3), dur=round(dur, 3))
        silence(dur + 0.4)
    for text, gap in sc["lines"]:
        a, sr = k.create(spoken(text), voice="af_heart", speed=1.0, lang="en-us"); assert sr == SR
        a = trim(a.astype(np.float32)); lines.append(dict(text=text, start=round(t, 3), end=round(t + len(a) / SR, 3)))
        parts.append(a); t += len(a) / SR; silence(gap)
    silence(sc.get("post", 0))
    scenes.append(dict(scene=sc["scene"], start=round(start, 3), end=round(t, 3), lines=lines, clip=clip))
v = np.concatenate(parts); v = v / np.abs(v).max() * 0.89
sf.write("work/voice.wav", v, SR); json.dump(dict(duration=round(t, 3), scenes=scenes), open("work/timeline.json", "w"), indent=1)
for s in scenes: print(f"{s['start']:7.2f} {s['end']:7.2f} {s['scene']}")
print("total", round(t, 1))
