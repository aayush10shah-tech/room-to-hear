// Runs Whisper tiny.en off the main thread. The model files and the WebAssembly runtime are
// served from this site (see scripts/), so no audio or text is sent anywhere.
import { pipeline, env } from '@huggingface/transformers';
import { transcribeAll } from './tail';

type Msg = { type: 'init'; base: string } | { type: 'transcribe'; id: number; audio: Float32Array };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let asr: any = null;
let ready: Promise<void> | null = null;
const post = (m: unknown) => (self as unknown as Worker).postMessage(m);

async function load(base: string) {
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = base + 'models/';
  env.useBrowserCache = true;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (env.backends.onnx as any).wasm.wasmPaths = base + 'ort/';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (env.backends.onnx as any).wasm.numThreads = 1;
  asr = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-tiny.en', {
    dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' },
    device: 'wasm',
    progress_callback: (p: { status: string; progress?: number; file?: string }) => {
      if (p.status === 'progress' && p.file?.endsWith('.onnx')) post({ type: 'progress', value: (p.progress || 0) / 100, file: p.file });
    },
  });
}

self.onmessage = async (e: MessageEvent<Msg>) => {
  const m = e.data;
  try {
    if (m.type === 'init') {
      ready ??= load(m.base);
      await ready;
      post({ type: 'ready' });
    } else if (m.type === 'transcribe') {
      await ready;
      const t0 = performance.now();
      const { chunks } = await transcribeAll(asr, m.audio);
      post({ type: 'result', id: m.id, chunks, ms: performance.now() - t0 });
    }
  } catch (err) {
    post({ type: 'error', id: 'id' in m ? m.id : -1, message: String((err as Error)?.message || err) });
  }
};
