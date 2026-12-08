// Plays a recording segment by segment through an <audio> or <video> element. After each
// segment it either waits a set time (Gaps mode) or waits for the listener (Step mode).
// The element keeps pitch when slowed down, so a slower voice still sounds like the speaker.
import type { Segment } from './align';
import { gapFor, type GapSettings } from './schedule';

export type Mode = 'gaps' | 'step';
export type Phase = 'idle' | 'playing' | 'gap' | 'waiting' | 'done';
export type PlayerState = { index: number; phase: Phase; gapLeft: number; gapTotal: number };

export class Player {
  segs: Segment[] = [];
  mode: Mode = 'gaps';
  gap: GapSettings = { seconds: 2, adaptive: false };
  state: PlayerState = { index: 0, phase: 'idle', gapLeft: 0, gapTotal: 0 };
  private tick = 0;
  private gapTimer = 0;
  private gapEnds = 0;

  constructor(private el: HTMLMediaElement, private onChange: (s: PlayerState) => void) {
    el.preservesPitch = true;
  }

  private set(s: Partial<PlayerState>) { this.state = { ...this.state, ...s }; this.onChange(this.state); }

  private stopTimers() {
    clearInterval(this.tick); clearInterval(this.gapTimer);
    this.tick = 0; this.gapTimer = 0;
  }

  setRate(r: number) { this.el.playbackRate = r; }

  load(segs: Segment[]) { this.stop(); this.segs = segs; this.set({ index: 0, phase: 'idle', gapLeft: 0, gapTotal: 0 }); }

  stop() { this.stopTimers(); this.el.pause(); }

  /** Plays segment i from its start. */
  playFrom(i: number) {
    if (!this.segs.length) return;
    i = Math.max(0, Math.min(this.segs.length - 1, i));
    this.stopTimers();
    this.el.currentTime = this.segs[i].start;
    this.set({ index: i, phase: 'playing', gapLeft: 0, gapTotal: 0 });
    void this.el.play().catch(() => this.set({ phase: 'idle' }));
    // A 10 ms poll: precise enough, since every cut sits in the middle of a pause at least 120 ms long.
    this.tick = window.setInterval(() => {
      if (this.el.currentTime >= this.segs[i].end - 0.01 || this.el.ended) this.segmentEnded(i);
    }, 10);
  }

  private segmentEnded(i: number) {
    this.stopTimers();
    this.el.pause();
    if (i >= this.segs.length - 1) { this.set({ phase: 'done' }); return; }
    if (this.mode === 'step') { this.set({ phase: 'waiting' }); return; }
    const g = gapFor(this.segs[i], this.gap);
    this.gapEnds = performance.now() + g * 1000;
    this.set({ phase: 'gap', gapLeft: g, gapTotal: g });
    this.gapTimer = window.setInterval(() => {
      const left = Math.max(0, (this.gapEnds - performance.now()) / 1000);
      if (left <= 0) this.playFrom(i + 1);
      else this.set({ gapLeft: left });
    }, 100);
  }

  /** Play/pause toggle. In a pause or a wait it moves straight on to the next segment. */
  toggle() {
    const { phase, index } = this.state;
    if (phase === 'playing') { this.stopTimers(); this.el.pause(); this.set({ phase: 'idle' }); }
    else if (phase === 'gap' || phase === 'waiting') this.playFrom(index + 1);
    else if (phase === 'done') this.playFrom(0);
    else this.resume();
  }

  /** Continues the current segment from where it was paused. */
  private resume() {
    const i = this.state.index, s = this.segs[i];
    if (!s) return;
    if (this.el.currentTime < s.start || this.el.currentTime >= s.end - 0.02) { this.playFrom(i); return; }
    this.set({ phase: 'playing' });
    void this.el.play().catch(() => this.set({ phase: 'idle' }));
    this.tick = window.setInterval(() => { if (this.el.currentTime >= s.end - 0.01 || this.el.ended) this.segmentEnded(i); }, 10);
  }

  next() { this.playFrom(Math.min(this.segs.length - 1, this.state.index + (this.state.phase === 'done' ? 0 : 1))); }
  repeat() { this.playFrom(this.state.index); }
  back() { this.playFrom(this.state.index - 1); }
}
