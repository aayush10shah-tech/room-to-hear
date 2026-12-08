// Finds the quiet stretches in a recording. Every cut the app makes lands inside one of these,
// so a pause is never inserted in the middle of a word.
export type Pause = { start: number; end: number };

export const FRAME = 0.01; // seconds per analysis frame

/** Loudness of each 10 ms frame in dBFS. */
export function frameDb(samples: Float32Array, sr: number): Float32Array {
  const n = Math.max(1, Math.round(sr * FRAME));
  const frames = Math.floor(samples.length / n);
  const out = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let s = 0;
    for (let i = f * n; i < (f + 1) * n; i++) s += samples[i] * samples[i];
    out[f] = 10 * Math.log10(s / n + 1e-12);
  }
  return out;
}

function percentile(a: Float32Array, p: number): number {
  const s = Float32Array.from(a).sort();
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(p * (s.length - 1))))];
}

/**
 * Quiet runs of at least `minLen` seconds. The threshold sits between the noise floor (10th
 * percentile) and the speech level (90th percentile), so it adapts to quiet and noisy rooms.
 * Silence touching the very start or end of the file is not a pause and is left out.
 */
export function findPauses(samples: Float32Array, sr: number, minLen = 0.12): Pause[] {
  const db = frameDb(samples, sr);
  if (db.length < 3) return [];
  const floor = percentile(db, 0.1), speech = percentile(db, 0.9);
  if (speech - floor < 6) return []; // no clear speech/silence contrast: nothing to trust
  const thr = floor + 0.3 * (speech - floor);
  const out: Pause[] = [];
  let runStart = -1;
  for (let f = 0; f <= db.length; f++) {
    const quiet = f < db.length && db[f] < thr;
    if (quiet && runStart < 0) runStart = f;
    if (!quiet && runStart >= 0) {
      const len = (f - runStart) * FRAME;
      if (runStart > 0 && f < db.length && len >= minLen) out.push({ start: round(runStart * FRAME), end: round(f * FRAME) });
      runStart = -1;
    }
  }
  return out;
}

const round = (x: number) => Math.round(x * 1000) / 1000;
export const mid = (p: Pause) => round((p.start + p.end) / 2);
export const len = (p: Pause) => p.end - p.start;
