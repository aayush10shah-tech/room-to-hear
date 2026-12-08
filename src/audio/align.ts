// Turns Whisper's timed transcript plus the measured pauses into playable segments.
// Whisper says roughly where each sentence ends; the pause detector says exactly where the
// speaker was quiet. Each sentence end is moved to the nearest real pause, so cuts never clip words.
import { type Pause, mid, len } from './pauses';
import { type Level, splitUnits, endsSentence } from './text';

export type Chunk = { text: string; start: number; end: number };
export type Segment = { start: number; end: number; text: string };

/** How far (seconds) an estimated sentence end may be from a real pause and still be moved onto it. */
export const SNAP = 1.0;
/** How strongly a longer pause wins over a closer one: sentence gaps are usually longer than comma pauses. */
export const LENGTH_PULL = 1.5;

/** Rough spoken length of text. A digit is short to write but long to say ("8" → "eight", plus a beat). */
export const spokenLength = (t: string) => t.length + (t.match(/\d/g)?.length ?? 0) * 5;

/** Text units with an estimated end time, read from Whisper's segment timestamps. */
export function estimateUnits(chunks: Chunk[], level: Level): { text: string; end: number }[] {
  const out: { text: string; end: number }[] = [];
  let carry = '';
  for (const c of chunks) {
    const text = c.text.trim();
    if (!text) continue;
    const units = splitUnits(text, level);
    const total = units.reduce((n, u) => n + spokenLength(u), 0) || 1;
    let acc = 0;
    units.forEach((u, i) => {
      acc += spokenLength(u);
      const end = c.start + (c.end - c.start) * (acc / total);
      const last = i === units.length - 1;
      const joined = carry ? carry + ' ' + u : u;
      // A Whisper segment can stop mid-sentence; carry the open sentence into the next segment.
      if (last && level === 'sentence' && !endsSentence(u)) { carry = joined; return; }
      out.push({ text: joined, end });
      carry = '';
    });
  }
  if (carry) out.push({ text: carry, end: chunks[chunks.length - 1]?.end ?? 0 });
  return out;
}

/** Distance from time t to a pause (0 inside it). */
const dist = (t: number, p: Pause) => (t < p.start ? p.start - t : t > p.end ? t - p.end : 0);

export function align(chunks: Chunk[], pauses: Pause[], duration: number, level: Level): Segment[] {
  const units = estimateUnits(chunks, level);
  if (!units.length) return [{ start: 0, end: duration, text: '' }];
  const segs: Segment[] = [];
  let start = 0, text = '', lastPause = -1;
  units.forEach((u, i) => {
    text = text ? text + ' ' + u.text : u.text;
    if (i === units.length - 1) return;
    // Best pause: close to the estimate, favouring longer pauses, after the previous cut.
    let best = -1, bestScore = Infinity;
    pauses.forEach((p, j) => {
      if (j <= lastPause || mid(p) <= start + 0.2) return;
      const d = dist(u.end, p);
      if (d > SNAP) return;
      const score = d - LENGTH_PULL * Math.min(len(p), 0.6);
      if (score < bestScore) { bestScore = score; best = j; }
    });
    if (best < 0) return; // no pause near this sentence end: keep it joined to the next one
    const cut = mid(pauses[best]);
    segs.push({ start, end: cut, text });
    start = cut; text = ''; lastPause = best;
  });
  segs.push({ start, end: duration, text });
  return segs;
}

/** No transcript (the model could not run): cut at the longer pauses, at least `minGap` s apart. */
export function fallbackSegments(pauses: Pause[], duration: number, minPause = 0.28, minGap = 2): Segment[] {
  const segs: Segment[] = [];
  let start = 0;
  for (const p of pauses) {
    if (len(p) < minPause || mid(p) - start < minGap || duration - mid(p) < 1) continue;
    segs.push({ start, end: mid(p), text: '' });
    start = mid(p);
  }
  segs.push({ start, end: duration, text: '' });
  return segs;
}
