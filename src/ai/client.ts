// Main-thread side of the speech model, plus decoding a file into the two sample streams the
// app needs: mono at the file's own rate (for playback and export) and 16 kHz (for Whisper).
import type { Chunk } from '../audio/align';

export type ModelState = { progress: number; ready: boolean; error?: string };

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (v: { chunks: Chunk[]; ms: number }) => void; reject: (e: Error) => void }>();
let state: ModelState = { progress: 0, ready: false };
const listeners = new Set<(s: ModelState) => void>();
const files = new Map<string, number>();

function set(s: Partial<ModelState>) { state = { ...state, ...s }; listeners.forEach((l) => l(state)); }
export function onModel(fn: (s: ModelState) => void) { listeners.add(fn); fn(state); return () => { listeners.delete(fn); }; }

export function startModel() {
  if (worker) return;
  try {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  } catch (e) {
    set({ error: String(e) });
    return;
  }
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'progress') {
      files.set(m.file, m.value);
      const vals = [...files.values()];
      set({ progress: Math.min(0.99, vals.reduce((a, b) => a + b, 0) / Math.max(2, vals.length)) });
    } else if (m.type === 'ready') set({ ready: true, progress: 1 });
    else if (m.type === 'result') { pending.get(m.id)?.resolve(m); pending.delete(m.id); }
    else if (m.type === 'error') {
      if (m.id === -1) { set({ error: m.message }); pending.forEach((p) => p.reject(new Error(m.message))); pending.clear(); }
      else { pending.get(m.id)?.reject(new Error(m.message)); pending.delete(m.id); }
    }
  };
  worker.onerror = (e) => { set({ error: e.message || 'The speech model could not start in this browser.' }); pending.forEach((p) => p.reject(new Error('model failed'))); pending.clear(); };
  worker.postMessage({ type: 'init', base: new URL(import.meta.env.BASE_URL, location.href).href });
}

export function transcribe(audio16k: Float32Array): Promise<{ chunks: Chunk[]; ms: number }> {
  startModel();
  if (state.error) return Promise.reject(new Error(state.error));
  const id = nextId++;
  const copy = audio16k.slice();
  return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); worker!.postMessage({ type: 'transcribe', id, audio: copy }, [copy.buffer]); });
}

export type Decoded = { mono: Float32Array; sr: number; s16k: Float32Array; duration: number };

export async function decode(blob: Blob): Promise<Decoded> {
  const ctx = new AudioContext();
  let buf: AudioBuffer;
  try { buf = await ctx.decodeAudioData(await blob.arrayBuffer()); } finally { void ctx.close(); }
  const mono = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) mono[i] += d[i] / buf.numberOfChannels;
  }
  const off = new OfflineAudioContext(1, Math.ceil(buf.duration * 16000), 16000);
  const src = off.createBufferSource();
  src.buffer = buf;
  src.connect(off.destination);
  src.start();
  const s16k = (await off.startRendering()).getChannelData(0).slice();
  return { mono, sr: buf.sampleRate, s16k, duration: buf.duration };
}
