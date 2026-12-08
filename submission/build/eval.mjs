// Runs the in-browser boundary evaluation (the app's #eval page) and saves the result.
//   node eval.mjs [url]  ->  ../eval-results.json
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
const url = (process.argv[2] || 'https://aayush10shah-tech.github.io/room-to-hear/') + '#eval';
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage();
await p.goto(url);
await p.locator('#eval-out[data-done]').waitFor({ timeout: 300000 });
const rows = JSON.parse(await p.locator('#eval-out').textContent());
await b.close();
const sum = (set) => { const r = rows.filter((x) => !set || x.set === set); return { clips: r.length, trueSentenceEnds: r.reduce((n, x) => n + x.trueSentenceEnds, 0), found: r.reduce((n, x) => n + x.found, 0), extraBreaks: r.reduce((n, x) => n + x.extraBreaks, 0), cuts: r.reduce((n, x) => n + x.cuts, 0), cutsInSilence: r.reduce((n, x) => n + x.cutsInSilence, 0) }; };
const out = { url, when: new Date().toISOString(), browser: 'Microsoft Edge', summary: { all: sum(), tuning: sum('tuning'), heldOut: sum('held-out') }, rows };
writeFileSync('../eval-results.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.summary, null, 1));
