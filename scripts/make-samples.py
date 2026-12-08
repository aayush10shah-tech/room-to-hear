"""Makes the three fictional sample recordings with Kokoro (local TTS, Apache-2.0).
Each sentence is spoken separately and joined with a short, natural gap (0.22-0.45 s), then a
quiet room tone is added, so the clips sound like a fast speaker in a real room.
Writes public/samples/<id>.mp3 and tests/fixtures/<id>.json (the true gap between each pair of sentences).
Usage: python scripts/make-samples.py <dir with kokoro-v1.0.int8.onnx and voices-v1.0.bin> <ffmpeg> [samples json, default src/samples.json; tests/heldout.json makes the held-out clips]"""
import json, subprocess, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

KDIR, FF = sys.argv[1], sys.argv[2]
k = Kokoro(f"{KDIR}/kokoro-v1.0.int8.onnx", f"{KDIR}/voices-v1.0.bin")
SR = 24000
rng = np.random.default_rng(7)
SAMPLES = json.load(open(sys.argv[3] if len(sys.argv) > 3 else "src/samples.json", encoding="utf8"))


def trim(x, th=0.006):
    idx = np.where(np.abs(x) > th)[0]
    return x[max(0, idx[0] - 240): idx[-1] + 480] if len(idx) else x


for s in SAMPLES:
    parts, t, gaps = [np.zeros(int(0.35 * SR), np.float32)], 0.35, []
    for i, sentence in enumerate(s["sentences"]):
        a, sr = k.create(sentence, voice=s["voice"], speed=s["speed"], lang="en-us")
        assert sr == SR
        a = trim(a.astype(np.float32))
        parts.append(a); t += len(a) / SR
        if i < len(s["sentences"]) - 1:
            g = float(rng.uniform(0.22, 0.45))
            gaps.append({"start": round(t, 3), "end": round(t + g, 3)})
            parts.append(np.zeros(int(g * SR), np.float32)); t += int(g * SR) / SR
    parts.append(np.zeros(int(0.5 * SR), np.float32))
    y = np.concatenate(parts)
    y = y / np.abs(y).max() * 0.8
    tone = np.convolve(rng.standard_normal(len(y)), np.ones(6) / 6, "same") * 10 ** (-50 / 20) * 2.5
    y = (y + tone).astype(np.float32)
    wav = f"public/samples/{s['id']}.wav"
    sf.write(wav, y, SR)
    subprocess.run([FF, "-y", "-loglevel", "error", "-i", wav, "-ac", "1", "-b:a", "96k", f"public/samples/{s['id']}.mp3"], check=True)
    subprocess.run(["rm", wav])
    json.dump({"id": s["id"], "duration": round(len(y) / SR, 3), "sentences": s["sentences"], "gaps": gaps},
              open(f"tests/fixtures/{s['id']}.json", "w", encoding="utf8"), indent=1)
    print(s["id"], round(len(y) / SR, 1), "s,", len(gaps), "gaps")
