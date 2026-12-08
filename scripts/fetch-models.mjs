// Downloads Whisper tiny.en (speech to text, 8-bit quantized ONNX) into public/models so the app self-hosts it.
import { mkdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
const MODELS = {
  'onnx-community/whisper-tiny.en': ['config.json', 'generation_config.json', 'preprocessor_config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx'],
};
for (const [repo, files] of Object.entries(MODELS)) {
  for (const f of files) {
    const out = `public/models/${repo}/${f}`;
    if (existsSync(out) && statSync(out).size > 0) continue;
    const res = await fetch(`https://huggingface.co/${repo}/resolve/main/${f}`);
    if (!res.ok) throw new Error(`${repo}/${f}: HTTP ${res.status}`);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, Buffer.from(await res.arrayBuffer()));
    console.log('fetched', out, (statSync(out).size / 1e6).toFixed(1), 'MB');
  }
}
