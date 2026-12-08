// The tape: the recording drawn as it will be heard, with each inserted pause shown as blank
// paper between sentences. It is a picture only (aria-hidden); the sentence list is the
// keyboard and screen-reader way to do the same things.
import { useEffect, useMemo, useRef } from 'react';
import type { Segment } from './audio/align';
import { timeline, type GapSettings } from './audio/schedule';
import type { Player } from './audio/player';

const W = 1000, H = 96, MID = 52;

export function Tape({ segs, env, duration, gap, current, onPick, player, el }: {
  segs: Segment[]; env: Float32Array; duration: number; gap: GapSettings; current: number;
  onPick: (i: number) => void; player: Player | null; el: HTMLMediaElement | null;
}) {
  const t = useMemo(() => timeline(segs, gap), [segs, gap]);
  const head = useRef<SVGLineElement>(null);
  const x = (outT: number) => (outT / Math.max(t.total, 0.001)) * W;

  // Move the playhead along the output timeline (sound plus inserted pauses).
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      if (player && el && head.current) {
        const s = player.state, p = t.pieces[s.index];
        if (p) {
          let out = p.outStart;
          if (s.phase === 'playing' || s.phase === 'idle') out += Math.max(0, Math.min(p.srcEnd, el.currentTime) - p.srcStart);
          else if (s.phase === 'gap') out += p.srcEnd - p.srcStart + (s.gapTotal - s.gapLeft);
          else out += p.srcEnd - p.srcStart;
          head.current.setAttribute('x1', String(x(out)));
          head.current.setAttribute('x2', String(x(out)));
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  });

  const bars: JSX.Element[] = [];
  t.pieces.forEach((p, i) => {
    const n = Math.max(1, Math.round(((p.srcEnd - p.srcStart) / duration) * env.length));
    const a = Math.floor((p.srcStart / duration) * env.length);
    const w = x(p.srcEnd - p.srcStart) / n;
    for (let k = 0; k < n; k += 1) {
      const v = env[Math.min(env.length - 1, a + k)] ?? 0;
      const h = Math.max(1.5, v * 40);
      bars.push(<rect key={`${i}-${k}`} className={i === current ? 'bar on' : 'bar'} x={x(p.outStart) + k * w} y={MID - h} width={Math.max(0.6, w * 0.7)} height={h * 2} />);
    }
  });

  return (
    <svg className="tape" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false"
      onClick={(e) => {
        const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
        const outT = ((e.clientX - r.left) / r.width) * t.total;
        const i = t.pieces.findIndex((p) => outT < p.outStart + p.srcEnd - p.srcStart + p.gapAfter);
        onPick(i < 0 ? t.pieces.length - 1 : i);
      }}>
      {t.pieces.map((p, i) => (
        <g key={i}>
          {i === current && <rect className="seg-on" x={x(p.outStart)} y={4} width={x(p.srcEnd - p.srcStart)} height={H - 8} rx={3} />}
          {p.gapAfter > 0 && <rect className="room" x={x(p.outStart + p.srcEnd - p.srcStart)} y={MID - 1} width={x(p.gapAfter)} height={2} />}
        </g>
      ))}
      {bars}
      <line ref={head} className="head" x1={0} x2={0} y1={2} y2={H - 2} />
    </svg>
  );
}

/** Loudness envelope for drawing: `n` peak values between 0 and 1. */
export function envelope(samples: Float32Array, n = 600): Float32Array {
  const out = new Float32Array(n);
  const step = samples.length / n;
  let max = 1e-6;
  for (let i = 0; i < n; i++) {
    let peak = 0;
    for (let j = Math.floor(i * step); j < Math.floor((i + 1) * step); j += 4) peak = Math.max(peak, Math.abs(samples[j]));
    out[i] = peak; max = Math.max(max, peak);
  }
  return out.map((v) => v / max);
}
