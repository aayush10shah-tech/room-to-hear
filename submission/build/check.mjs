// Accessibility, keyboard, privacy and offline checks against any URL of the app.
//   node check.mjs [url]   (default: the live GitHub Pages site)
// Runs in Microsoft Edge (Playwright's own Chromium does not start on this machine).
// Writes work/check-report.json and work/a11y-tree.json; exits 1 if any check fails.
import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const URL0 = process.argv[2] || 'https://aayush10shah-tech.github.io/room-to-hear/';
const origin = new URL(URL0).origin;
const axeSrc = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
mkdirSync('work', { recursive: true });
const results = [];
const ok = (name, pass, detail = '') => { results.push({ name, pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail); };

const browser = await chromium.launch({ channel: 'msedge' });

const ONLY = process.env.ONLY;
// Closing a context right after a download can reject inside Playwright; that is teardown noise, not a check.
process.on('unhandledRejection', (e) => { if (!/closed/i.test(String(e))) throw e; });
// --- 1. axe-core (WCAG 2.0/2.1/2.2 A and AA rules), every theme, before and after loading a recording.
// bypassCSP is only so the axe script can be injected; the app itself runs unchanged.
if (!ONLY || ONLY === '1') {
  const ctx = await browser.newContext({ bypassCSP: true, viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const axe = async (label) => {
    await page.addScriptTag({ content: axeSrc });
    const r = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }));
    const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    ok(`axe: ${label}`, bad.length === 0, `${r.violations.length} violations (${bad.length} serious/critical)${r.violations.length ? ': ' + r.violations.map((v) => `${v.id}[${v.impact}]x${v.nodes.length}`).join(', ') : ''}`);
  };
  await page.goto(URL0);
  await axe('home');
  await page.getByRole('button', { name: /Library voicemail/ }).click();
  await page.locator('.now-text').waitFor({ timeout: 120000 });
  await page.getByRole('button', { name: 'Reading and keys' }).click();
  await axe('settings dialog open');
  await page.keyboard.press('Escape');
  for (const theme of ['paper', 'night', 'contrast']) {
    await page.getByRole('button', { name: 'Reading and keys' }).click();
    await page.getByRole('radio', { name: theme === 'contrast' ? 'High contrast' : theme[0].toUpperCase() + theme.slice(1) }).check();
    await page.getByRole('button', { name: 'Done' }).click();
    await axe(`player, ${theme} theme`);
  }
  writeFileSync('work/a11y-tree.json', JSON.stringify(await page.accessibility.snapshot(), null, 1));
  // Reflow (WCAG 1.4.10): no sideways scrolling at 320 CSS px wide.
  await page.setViewportSize({ width: 320, height: 800 });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('reflow at 320 px', wide <= 320, `scrollWidth ${wide}`);
  // Text spacing (WCAG 1.4.12) at the largest text size: still no sideways scrolling.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole('button', { name: 'Reading and keys' }).click();
  await page.getByRole('radio', { name: 'Largest' }).check();
  await page.getByRole('radio', { name: 'Wider' }).check();
  await page.getByRole('button', { name: 'Done' }).click();
  const wide2 = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('largest text and widest spacing fit', wide2 <= 1280, `scrollWidth ${wide2}`);
  // Small targets (WCAG 2.5.8): every visible button, select and file control at least 24x24 px.
  const small = await page.evaluate(() => [...document.querySelectorAll('button, select, .file .btn, input[type=radio], input[type=checkbox]')]
    .filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()).filter((r) => r.width < 24 || r.height < 24).length);
  ok('targets at least 24 px', small === 0, `${small} too small`);
  await ctx.close();
}

// --- 2. Keyboard only: no mouse from start to download.
if (!ONLY || ONLY === '2') {
  const ctx = await browser.newContext({ acceptDownloads: true });
  const page = await ctx.newPage();
  await page.goto(URL0);
  const focused = () => page.evaluate(() => { const e = document.activeElement; return `${e.tagName} ${e.textContent?.trim().slice(0, 40) ?? ''}`; });
  await page.keyboard.press('Tab');
  ok('first Tab reaches the skip link', /Skip to the player/.test(await focused()), await focused());
  let found = false;
  for (let i = 0; i < 12 && !found; i++) { await page.keyboard.press('Tab'); found = /Plant lab homework/.test(await focused()); }
  ok('Tab reaches a sample', found);
  await page.keyboard.press('Enter');
  await page.locator('.now-text').waitFor({ timeout: 120000 });
  ok('focus moves to the player heading when ready', /Listen at your pace/.test(await focused()), await focused());
  const phase = () => page.evaluate(() => document.querySelector('.now')?.className.replace('now phase-', ''));
  const where = () => page.locator('.now-where').textContent();
  await page.keyboard.press(' ');
  await page.waitForTimeout(600);
  ok('Space plays', (await phase()) === 'playing', await phase());
  await page.keyboard.press('n');
  await page.waitForTimeout(300);
  ok('N goes to the next sentence', /Sentence 2 of/.test(await where()), await where());
  await page.keyboard.press('b');
  await page.waitForTimeout(300);
  ok('B goes back', /Sentence 1 of/.test(await where()), await where());
  // Step mode by keyboard: Tab to the "Wait until I press Next" radio and select it.
  let r = false;
  for (let i = 0; i < 20 && !r; i++) { await page.keyboard.press('Tab'); r = /INPUT/.test(await focused()) && await page.evaluate(() => document.activeElement.closest('fieldset')?.querySelector('legend')?.textContent?.startsWith('After each')); }
  await page.keyboard.press('ArrowDown');
  ok('step mode chosen by keyboard', await page.getByRole('radio', { name: 'Wait until I press Next' }).isChecked());
  await page.locator('.now.phase-waiting').waitFor({ timeout: 15000 }).catch(() => undefined);
  ok('step mode waits after a sentence', (await phase()) === 'waiting', await phase());
  const status = await page.locator('[aria-live=polite].visually-hidden').textContent();
  ok('screen reader hears that it is waiting', /Waiting for you/.test(status), status);
  // Download with pauses, by keyboard.
  let d = false;
  for (let i = 0; i < 60 && !d; i++) { await page.keyboard.press('Tab'); d = /Download with pauses/.test(await focused()); }
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.keyboard.press('Enter')]);
  const path = await dl.path();
  const wav = readFileSync(path);
  ok('keyboard download gives a WAV', wav.subarray(0, 4).toString() === 'RIFF' && wav.length > 100000, `${dl.suggestedFilename()} ${(wav.length / 1e6).toFixed(2)} MB`);
  // Settings dialog: opens by keyboard, Escape closes it, focus goes back to its button.
  await page.getByRole('button', { name: 'Reading and keys' }).focus();
  await page.keyboard.press('Enter');
  ok('dialog opens and takes focus', await page.evaluate(() => document.querySelector('dialog').open && document.querySelector('dialog').contains(document.activeElement)));
  await page.keyboard.press('Escape');
  ok('Escape closes dialog, focus returns', /Reading and keys/.test(await focused()), await focused());
  await page.close().catch(() => undefined);
  await ctx.close().catch(() => undefined);
}

// --- 3. Privacy: open a real file and watch the network. Nothing may be sent off the site, and
// nothing may be sent with a body (POST/PUT) at all.
if (!ONLY || ONLY === '3') {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const reqs = [];
  page.on('crash', () => console.log('PAGE CRASHED'));
  page.on('console', (m) => m.type() === 'error' && console.log('console:', m.text()));
  page.on('request', (q) => reqs.push({ url: q.url(), method: q.method() }));
  await page.goto(URL0);
  await page.locator('input[type=file]').setInputFiles('../../public/samples/heldout-coach.mp3');
  await page.locator('.now-text').waitFor({ timeout: 120000 });
  const offsite = reqs.filter((q) => !q.url.startsWith(origin) && !q.url.startsWith('blob:') && !q.url.startsWith('data:'));
  const bodies = reqs.filter((q) => q.method !== 'GET');
  ok('no request leaves the site', offsite.length === 0, offsite.map((q) => q.url).join(' '));
  ok('no request sends data', bodies.length === 0, bodies.map((q) => `${q.method} ${q.url}`).join(' '));
  const csp = await page.evaluate(() => document.querySelector('meta[http-equiv=Content-Security-Policy]')?.content || '');
  ok('Content-Security-Policy present', /connect-src 'self'/.test(csp), csp.slice(0, 60));
  // --- 4. Offline: after one visit, the app and the model work with the network off.
  await page.waitForTimeout(1500);
  await ctx.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: /Bus changes/ }).click();
  const off = await page.locator('.now-text').waitFor({ timeout: 120000 }).then(() => true, () => false);
  const words = off ? await page.locator('.now-text').textContent() : '';
  ok('works offline after the first visit', off && words.length > 5, words);
  await ctx.close();
}

await browser.close();
writeFileSync('work/check-report.json', JSON.stringify({ url: URL0, when: new Date().toISOString(), results }, null, 1));
const failed = results.filter((r) => !r.pass).length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
