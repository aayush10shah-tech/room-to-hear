// Boundary check, run in a real browser at #eval. The clips were made with known gaps between
// sentences (tests/fixtures), so we can measure how many true sentence ends the full pipeline
// (decode → Whisper → pauses → align) finds, and whether every cut lands in measured silence.
// "tuning" clips are the three samples the settings were adjusted on; "held-out" clips were
// made afterwards and were never used to change any setting.
import { decode, transcribe } from './ai/client';
import { align } from './audio/align';
import { findPauses } from './audio/pauses';
import bus from '../tests/fixtures/bus.json';
import homework from '../tests/fixtures/homework.json';
import voicemail from '../tests/fixtures/voicemail.json';
import coach from '../tests/fixtures/heldout-coach.json';
import museum from '../tests/fixtures/heldout-museum.json';

const TOL = 0.03; // seconds of slack for MP3 encoder delay

export async function runEval(root: HTMLElement) {
  const pre = document.createElement('pre');
  pre.id = 'eval-out';
  root.append(pre);
  const rows = [];
  for (const [set, fx] of [['tuning', bus], ['tuning', homework], ['tuning', voicemail], ['held-out', coach], ['held-out', museum]] as const) {
    const dec = await decode(await (await fetch(`./samples/${fx.id}.mp3`)).blob());
    const pauses = findPauses(dec.s16k, 16000);
    const t0 = performance.now();
    const { chunks } = await transcribe(dec.s16k);
    const ms = performance.now() - t0;
    const segs = align(chunks, pauses, dec.duration, 'sentence');
    const cuts = segs.slice(0, -1).map((s) => s.end);
    const inGap = (c: number) => fx.gaps.findIndex((g) => c >= g.start - TOL && c <= g.end + TOL);
    const hits = new Set(cuts.map(inGap).filter((i) => i >= 0));
    rows.push({
      set, id: fx.id, trueSentenceEnds: fx.gaps.length, found: hits.size, cuts: cuts.length,
      extraBreaks: cuts.filter((c) => inGap(c) < 0).length,
      cutsInSilence: cuts.filter((c) => pauses.some((p) => c > p.start && c < p.end)).length,
      transcribeSec: +(ms / 1000).toFixed(1), durationSec: +dec.duration.toFixed(1),
      segments: segs.map((s) => s.text),
    });
    pre.textContent = JSON.stringify(rows, null, 1);
  }
  pre.dataset.done = '1';
}
