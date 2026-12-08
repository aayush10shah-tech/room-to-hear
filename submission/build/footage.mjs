// Captures real app footage for the video and the Devpost screenshots, from a built copy of the app.
//   node footage.mjs [url]   (default http://localhost:4181/, i.e. `npx vite preview --port 4181`)
// Writes work/still/*.png, work/play/*.jpg + work/footage.json (frame times of a real playback),
// work/paced.wav (the app's own "Download with pauses" file) and ../screenshots/*.png.
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';

process.on('unhandledRejection', (e) => { if (!/closed/i.test(String(e))) throw e; });
const base = process.argv[2] || 'http://localhost:4181/';
for (const d of ['work/still', 'work/play', '../screenshots']) mkdirSync(d, { recursive: true });
rmSync('work/play', { recursive: true, force: true }); mkdirSync('work/play');
const b = await chromium.launch({ channel: 'msedge' });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, acceptDownloads: true, colorScheme: 'light' });
const p = await ctx.newPage();
p.on('console', (m) => m.type() === 'error' && console.log('console:', m.text().slice(0, 140)));
const shot = (name, alsoSubmit) => p.screenshot({ path: `work/still/${name}.png` }).then(() => alsoSubmit && copyFileSync(`work/still/${name}.png`, `../screenshots/${alsoSubmit}.png`));
const box = (sel) => p.locator(sel).first().boundingBox();
const meta = { boxes: {} };

await p.goto(base);
await p.waitForTimeout(800);
await shot('home', '01-home');
meta.boxes.sample = await box('button.sample >> nth=0');

// Load the bus announcement and frame the player.
await p.getByRole('button', { name: /Bus changes/ }).click();
await p.locator('.now-text').waitFor({ timeout: 180000 });
await p.mouse.move(1270, 10);
const top = async () => p.evaluate(() => { const r = document.querySelector('#listen').getBoundingClientRect(); scrollTo(0, scrollY + r.top - 12); });
await top(); await p.waitForTimeout(300);
await shot('player', '02-player-ready');
for (const [k, s] of [['tape', '.tape'], ['now', '.now'], ['transport', '.transport'], ['play', '.transport .primary'], ['controls', '.controls']]) meta.boxes[k] = await box(s);

// The app's own export, with the default settings (2 s, longer sentences get longer pauses).
const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download with pauses (.wav)' }).click()]);
await dl.saveAs('work/paced.wav');
await top();

// Real playback: frames as fast as screenshots allow, until sentence 5 starts.
await p.locator('.transport .primary').click();
const t0 = Date.now();
meta.play = [];
for (let n = 0; ; n++) {
  const f = `work/play/${String(n).padStart(4, '0')}.jpg`;
  await p.screenshot({ path: f, type: 'jpeg', quality: 88 });
  meta.play.push({ t: (Date.now() - t0) / 1000, f: f.replace('work/', '') });
  const w = await p.locator('.now-where').textContent();
  if (/Sentence 5 of/.test(w)) { meta.pacedDur = (Date.now() - t0) / 1000; break; }
  if (n === 40) await shot('gap', '03-pause-between-sentences').catch(() => undefined);
  if (Date.now() - t0 > 60000) throw new Error('playback did not reach sentence 5');
}
// Make sure the "pause" screenshot really shows a pause.
await p.locator('.transport .primary').click(); // pause
await p.getByRole('button', { name: /Play from 2:/ }).click();
await p.locator('.now.phase-gap').waitFor({ timeout: 20000 });
await top(); await p.waitForTimeout(250);
await shot('gap', '03-pause-between-sentences');

// Step mode: plays one sentence, then waits.
await p.getByRole('radio', { name: 'Wait until I press Next' }).check();
await p.getByRole('button', { name: /Play from 3:/ }).click();
await p.locator('.now.phase-waiting').waitFor({ timeout: 20000 });
await top(); await p.waitForTimeout(250);
await shot('step', '04-step-mode-waits');
meta.boxes.nowStep = await box('.now');

// Settings and the sentence list.
await p.evaluate(() => document.querySelector('.controls').scrollIntoView({ block: 'start' }));
await p.waitForTimeout(250);
await shot('controls', '05-settings-and-sentence-list');
await p.getByRole('radio', { name: 'Commas too (shorter pieces)' }).check();
await p.evaluate(() => document.querySelector('#list-h').scrollIntoView({ block: 'start' }));
await p.waitForTimeout(250);
await shot('phrases', '06-break-at-commas');
await p.getByRole('radio', { name: 'Ends of sentences' }).check();
await p.getByRole('radio', { name: 'Pause, then go on' }).check();

// Reading options: the dialog, then Night and High-contrast themes with large text.
await p.getByRole('button', { name: 'Reading and keys' }).click();
await p.waitForTimeout(250);
await shot('dialog', '07-reading-and-keys');
await p.getByRole('radio', { name: 'Night' }).check();
await p.getByRole('radio', { name: 'Large', exact: true }).check();
await p.getByRole('button', { name: 'Done' }).click();
await top(); await p.waitForTimeout(250);
await shot('night', '08-night-large-text');
await p.getByRole('button', { name: 'Reading and keys' }).click();
await p.getByRole('radio', { name: 'High contrast' }).check();
await p.getByRole('button', { name: 'Done' }).click();
await top(); await p.waitForTimeout(250);
await shot('contrast', '09-high-contrast');
await p.getByRole('button', { name: 'Reading and keys' }).click();
await p.getByRole('radio', { name: 'Paper' }).check();
await p.getByRole('radio', { name: 'Normal', exact: true }).first().check();
await p.getByRole('button', { name: 'Done' }).click();
await p.evaluate(() => document.querySelector('.take').scrollIntoView({ block: 'center' }));
await p.waitForTimeout(250);
await shot('export');
meta.boxes.export = await box('.take button');

// Phone.
const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const mp = await m.newPage();
await mp.goto(base);
await mp.getByRole('button', { name: /Library voicemail/ }).click();
await mp.locator('.now-text').waitFor({ timeout: 180000 });
await mp.evaluate(() => document.querySelector('.tape').scrollIntoView({ block: 'start' }));
await mp.waitForTimeout(300);
await mp.screenshot({ path: '../screenshots/10-phone.png' });

writeFileSync('work/footage.json', JSON.stringify(meta, null, 1));
console.log('frames', meta.play.length, 'paced clip', meta.pacedDur, 's');
await b.close();
