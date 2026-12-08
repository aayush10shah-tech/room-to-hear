// Copies the ONNX Runtime WebAssembly files next to the app, so speech recognition
// never loads code from a CDN (the Content-Security-Policy would block it anyway).
import { mkdirSync, copyFileSync } from 'node:fs';
const src = 'node_modules/onnxruntime-web/dist/';
mkdirSync('public/ort', { recursive: true });
for (const f of ['ort-wasm-simd-threaded.jsep.wasm', 'ort-wasm-simd-threaded.jsep.mjs']) copyFileSync(src + f, 'public/ort/' + f);
console.log('copied ONNX Runtime wasm to public/ort');
