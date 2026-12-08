// Whisper's timestamp mode can stop early and silently drop the end of an answer. If the last
// timestamp leaves more than TAIL_GAP seconds uncovered, that tail is transcribed again and joined on.
export type Chunk = { text: string; start: number; end: number };

export const TAIL_GAP = 1;
const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');

/** Joins `tail` to `head`, dropping words repeated at the seam (the tail starts slightly early). */
export function joinOverlap(head: string, tail: string, max = 16): string {
  const h = head.trim().split(/\s+/).filter(Boolean), t = tail.trim().split(/\s+/).filter(Boolean);
  for (let n = Math.min(max, h.length, t.length); n > 0; n--) {
    if (h.slice(-n).every((w, i) => norm(w) === norm(t[i]))) return [...h.slice(0, -n), ...t].join(' ');
  }
  return [...h, ...t].join(' ');
}

export type Asr = (audio: Float32Array, opts: object) => Promise<{ text: string; chunks?: { text: string; timestamp: [number, number | null] }[] }>;

export async function transcribeAll(asr: Asr, audio: Float32Array): Promise<{ text: string; chunks: Chunk[] }> {
  const dur = audio.length / 16000;
  const out = await asr(audio, { return_timestamps: true, chunk_length_s: 30, stride_length_s: 5 });
  const chunks: Chunk[] = (out.chunks || []).map((c) => ({ text: c.text.trim(), start: c.timestamp[0] ?? 0, end: c.timestamp[1] ?? dur }));
  let text = out.text.trim();
  const last = chunks[chunks.length - 1];
  if (last && dur - last.end > TAIL_GAP) {
    const from = last.start; // start of the last segment, so the model has a whole phrase of context
    const tail = (await asr(audio.slice(Math.floor(from * 16000)), { chunk_length_s: 30, stride_length_s: 5 })).text.trim();
    // Only replace the last segment when the second pass really recovered more words.
    if (tail.split(/\s+/).length > last.text.split(/\s+/).length) {
      text = joinOverlap(chunks.slice(0, -1).map((c) => c.text).join(' '), tail);
      chunks[chunks.length - 1] = { text: tail, start: from, end: dur };
    }
  }
  return { text, chunks };
}
