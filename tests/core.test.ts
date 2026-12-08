import { describe, expect, it } from 'vitest';
import { splitUnits } from '../src/audio/text';
import { findPauses } from '../src/audio/pauses';
import { align, estimateUnits, fallbackSegments } from '../src/audio/align';
import { gapFor, timeline } from '../src/audio/schedule';
import { bake, encodeWav } from '../src/audio/wav';
import { joinOverlap } from '../src/ai/tail';

const SR = 16000;
/** Speech-like bursts (noisy tone) separated by silences; returns samples and the true silences. */
function synth(parts: [number, number][]) {
  const out: number[] = [];
  const quiet: { start: number; end: number }[] = [];
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  for (const [speech, silence] of parts) {
    for (let i = 0; i < speech * SR; i++) out.push(0.4 * Math.sin(i / 7) * (0.6 + rnd()));
    const s = out.length / SR;
    for (let i = 0; i < silence * SR; i++) out.push(0.001 * rnd());
    if (silence) quiet.push({ start: s, end: out.length / SR });
  }
  return { samples: Float32Array.from(out), quiet };
}

describe('splitUnits', () => {
  it('splits sentences and keeps abbreviations together', () => {
    expect(splitUnits('Questions go to Ms. Ortega today. Thank you!', 'sentence')).toEqual(['Questions go to Ms. Ortega today.', 'Thank you!']);
  });
  it('splits phrases at commas but keeps short openers attached', () => {
    expect(splitUnits('First, copy your measurements into the table, then make a graph.', 'phrase'))
      .toEqual(['First, copy your measurements into the table,', 'then make a graph.']);
  });
  it('handles a question with a closing quote', () => {
    expect(splitUnits('She asked "Can you come?" Then she left.', 'sentence')).toEqual(['She asked "Can you come?"', 'Then she left.']);
  });
});

describe('findPauses', () => {
  it('finds each silence between bursts, not the leading or trailing silence', () => {
    const { samples, quiet } = synth([[0, 0.3], [1.2, 0.3], [0.9, 0.25], [1.5, 0.4]]);
    const p = findPauses(samples, SR);
    expect(p.length).toBe(2);
    p.forEach((x, i) => {
      expect(Math.abs(x.start - quiet[i + 1].start)).toBeLessThan(0.03);
      expect(Math.abs(x.end - quiet[i + 1].end)).toBeLessThan(0.03);
    });
  });
  it('returns nothing for flat noise', () => {
    expect(findPauses(Float32Array.from({ length: SR }, (_, i) => Math.sin(i)), SR)).toEqual([]);
  });
});

describe('align', () => {
  const pauses = [{ start: 2.0, end: 2.3 }, { start: 3.0, end: 3.1 }, { start: 5.1, end: 5.5 }];
  const chunks = [{ text: 'One two three four. Five six seven eight nine', start: 0, end: 4.8 }, { text: 'ten. Last one here.', start: 4.8, end: 7 }];
  it('carries a sentence across Whisper segments', () => {
    expect(estimateUnits(chunks, 'sentence').map((u) => u.text)).toEqual(['One two three four.', 'Five six seven eight nine ten.', 'Last one here.']);
  });
  it('moves every cut into a real pause', () => {
    const segs = align(chunks, pauses, 7, 'sentence');
    expect(segs.map((s) => s.text)).toEqual(['One two three four.', 'Five six seven eight nine ten.', 'Last one here.']);
    expect(segs[0].end).toBe(2.15);
    expect(segs[1].end).toBe(5.3);
    expect(segs[2].end).toBe(7);
    segs.slice(1).forEach((s, i) => expect(s.start).toBe(segs[i].end));
  });
  it('joins sentences when no pause is near', () => {
    const segs = align(chunks, [], 7, 'sentence');
    expect(segs.length).toBe(1);
    expect(segs[0].text).toBe('One two three four. Five six seven eight nine ten. Last one here.');
  });
  it('fallback cuts at long pauses only', () => {
    expect(fallbackSegments(pauses, 7).map((s) => s.end)).toEqual([2.15, 5.3, 7]);
  });
});

describe('schedule and export', () => {
  const segs = [{ start: 0, end: 1, text: 'one two three four five six' }, { start: 1, end: 3, text: 'a b c d e f g h i j k l m n o p q r s t u v w x' }, { start: 3, end: 4, text: 'end.' }];
  it('adaptive gaps scale with sentence length within 0.5x to 2x', () => {
    expect(gapFor(segs[0], { seconds: 2, adaptive: true })).toBe(1);
    expect(gapFor(segs[1], { seconds: 2, adaptive: true })).toBe(4);
    expect(gapFor(segs[0], { seconds: 2, adaptive: false })).toBe(2);
  });
  it('timeline adds no pause after the last segment', () => {
    const t = timeline(segs, { seconds: 1, adaptive: false });
    expect(t.total).toBe(6);
    expect(t.pieces.map((p) => p.outStart)).toEqual([0, 2, 5]);
  });
  it('bake puts silence in the gaps and keeps the audio', () => {
    const src = Float32Array.from({ length: 4 * 100 }, () => 0.5);
    const t = timeline(segs, { seconds: 1, adaptive: false });
    const out = bake(src, 100, t.pieces, t.total);
    expect(out.length).toBe(600);
    expect(out[150]).toBe(0); // inside the first gap
    expect(out[50]).toBeCloseTo(0.5);
  });
  it('encodes a valid 16-bit mono WAV header', () => {
    const buf = encodeWav(Float32Array.from([0, 1, -1]), 8000);
    const v = new DataView(buf);
    expect(String.fromCharCode(...new Uint8Array(buf.slice(0, 4)))).toBe('RIFF');
    expect(v.getUint32(24, true)).toBe(8000);
    expect(v.getInt16(46, true)).toBe(32767);
    expect(v.getInt16(48, true)).toBe(-32768);
  });
});

describe('tail join (from Tell Me Again)', () => {
  it('drops words repeated at the seam', () => {
    expect(joinOverlap('call me back at five', 'back at five five five')).toBe('call me back at five five five');
  });
});
