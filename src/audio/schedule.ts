// How long each inserted pause is, and the timeline of the exported file.
import type { Segment } from './align';
import { wordCount } from './text';

export type GapSettings = { seconds: number; adaptive: boolean };

/** Words in a segment; segments with no transcript are estimated at 2.5 words per second. */
export const segWords = (s: Segment) => (s.text ? wordCount(s.text) : Math.round((s.end - s.start) * 2.5));

/** Fixed: the chosen length. Adaptive: scaled by sentence length (12 words = 1x), between 0.5x and 2x. */
export function gapFor(s: Segment, g: GapSettings): number {
  if (!g.adaptive) return g.seconds;
  const k = Math.min(2, Math.max(0.5, segWords(s) / 12));
  return Math.round(g.seconds * k * 10) / 10;
}

export type Piece = { srcStart: number; srcEnd: number; outStart: number; gapAfter: number };

/** Where each segment lands in the output when the pauses are built in. No pause after the last one. */
export function timeline(segs: Segment[], g: GapSettings): { pieces: Piece[]; total: number } {
  let t = 0;
  const pieces = segs.map((s, i) => {
    const gapAfter = i === segs.length - 1 ? 0 : gapFor(s, g);
    const p = { srcStart: s.start, srcEnd: s.end, outStart: t, gapAfter };
    t += s.end - s.start + gapAfter;
    return p;
  });
  return { pieces, total: t };
}
