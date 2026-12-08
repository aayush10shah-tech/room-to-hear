// Splits a transcript into the units the listener gets a pause after: whole sentences, or
// shorter phrases (also breaking at commas, semicolons and colons).
export type Level = 'sentence' | 'phrase';

const ABBREV = /\b(?:Mr|Mrs|Ms|Dr|Prof|St|Mt|Jr|Sr|vs|etc|e\.g|i\.e|No|Ave|Rd)\.$/i;
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
export const wordCount = words;

/** True when the text ends a sentence (., ?, ! with optional closing quotes or brackets). */
export const endsSentence = (s: string) => /[.?!]["'”’)\]]*$/.test(s.trim()) && !ABBREV.test(s.trim());

export function splitUnits(text: string, level: Level): string[] {
  const tokens = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const out: string[] = [];
  let cur: string[] = [];
  const flush = () => { if (cur.length) out.push(cur.join(' ')); cur = []; };
  for (const t of tokens) {
    cur.push(t);
    const joined = cur.join(' ');
    if (endsSentence(joined)) flush();
    // A phrase break needs at least 3 words on the left, so "Hi," or "First," stay attached.
    else if (level === 'phrase' && /[,;:]["'”’)]*$/.test(t) && words(joined) >= 3) flush();
  }
  flush();
  // A tiny trailing phrase (one or two words) joins the phrase before it.
  if (level === 'phrase') {
    for (let i = out.length - 1; i > 0; i--) {
      if (words(out[i]) < 3 && !endsSentence(out[i - 1])) { out[i - 1] += ' ' + out[i]; out.splice(i, 1); }
    }
  }
  return out;
}
