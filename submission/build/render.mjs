// Renders film.html frame by frame in Edge (adapted from the Receipts video pipeline).
//   node render.mjs            -> work/video.mp4 (silent) + work/events.json + work/clips.json
//   node render.mjs --at 3,9.5 -> work/check-*/<t>.jpg  (spot-check frames)
// Needs FFMPEG=<path to ffmpeg>.
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { extname, join, resolve } from 'node:path';
const FF = process.env.FFMPEG ?? 'ffmpeg'; const FPS = 30; const root = resolve('../..');
const types = { '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const srv = createServer((q, r) => { const f = join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(root) || !existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r)); const url = `http://127.0.0.1:${srv.address().port}/submission/build/film.html`;
const open = async () => { const b = await chromium.launch({ channel: 'msedge' }); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text())); await p.goto(url); await p.waitForFunction(() => window.READY, null, { timeout: 180000 }); return [b, p]; };
const at = process.argv.indexOf('--at');
const [b0, p0] = await open(); const dur = await p0.evaluate(() => window.DURATION);
writeFileSync('work/events.json', JSON.stringify(await p0.evaluate(() => window.EVENTS))); writeFileSync('work/clips.json', JSON.stringify(await p0.evaluate(() => window.CLIPS)));
if (at > 0) { const dir = `work/check-${Date.now()}`; mkdirSync(dir, { recursive: true }); console.log(dir); for (const t of process.argv[at + 1].split(',').map(Number)) { await p0.evaluate((x) => window.seek(x), t); await p0.screenshot({ path: `${dir}/${t.toFixed(2)}.jpg`, type: 'jpeg', quality: 80 }); } await b0.close(); srv.close(); process.exit(0); }
await b0.close();
const total = Math.ceil(dur * FPS), K = 4, t0 = Date.now(); let done = 0;
await Promise.all([...Array(K).keys()].map(async (k) => {
  const from = Math.floor((total * k) / K), to = Math.floor((total * (k + 1)) / K); const [b, p] = await open();
  const ff = spawn(FF, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(FPS), `work/part${k}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = from; i < to; i++) { await p.evaluate((x) => window.seek(x), i / FPS); const buf = await p.screenshot({ type: 'jpeg', quality: 93 }); if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r)); if (++done % 600 === 0) console.log(`${done}/${total} ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
  ff.stdin.end(); await new Promise((r) => ff.once('close', r)); await b.close();
}));
writeFileSync('work/parts.txt', [...Array(K).keys()].map((k) => `file 'part${k}.mp4'`).join('\n')); spawnSync(FF, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'work/parts.txt', '-c', 'copy', 'work/video.mp4'], { stdio: 'inherit' }); console.log('video', total, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's'); srv.close();
