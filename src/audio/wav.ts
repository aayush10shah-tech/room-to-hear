// Builds the "pauses built in" copy of a recording and encodes it as a 16-bit WAV file.
import type { Piece } from './schedule';

/** Copies each piece into a new buffer with silence between them; 8 ms fades stop clicks at the cuts. */
export function bake(samples: Float32Array, sr: number, pieces: Piece[], total: number): Float32Array {
  const out = new Float32Array(Math.ceil(total * sr));
  const fade = Math.round(0.008 * sr);
  for (const p of pieces) {
    const a = Math.round(p.srcStart * sr), b = Math.min(samples.length, Math.round(p.srcEnd * sr));
    const o = Math.round(p.outStart * sr);
    const n = b - a;
    for (let i = 0; i < n && o + i < out.length; i++) {
      const env = Math.min(1, i / fade, (n - 1 - i) / fade);
      out[o + i] = samples[a + i] * env;
    }
  }
  return out;
}

export function encodeWav(samples: Float32Array, sr: number): ArrayBuffer {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return buf;
}
