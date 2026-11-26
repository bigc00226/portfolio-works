/*
 * The dashboard of prep-forecast (self-developed: demand forecast and prep quantities for a fictional restaurant),
 * captured from the real app running on this machine: `npm start` in the project
 * (C:/Users/Administrator/Documents/movie-work/ai-demand-forecast), which trains the model and runs the backtest at
 * start, then Chrome (headless, fresh profile) clicking through it. The chart is the SVG the app's own script draws.
 *   node tools/snapshots/ai-demand-forecast/capture-app.js        (port 3310 must be free)
 * Writes public/videos/ai-demand-forecast/js/app-snapshot.js (window.WP_SNAPSHOT, shown by shared/wordpress/wp-frame.js);
 * the server's log goes into WP_SNAPSHOT.data. Kept: the HTML after the app's script ran, its stylesheet; removed: scripts.
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const { serializeInPage } = require('../../wp/playground');

const ROOT = path.resolve(__dirname, '../../..');
const PROJECT = process.env.DF_PROJECT || 'C:/Users/Administrator/Documents/movie-work/ai-demand-forecast';
const DIR = path.join(ROOT, 'public/videos/ai-demand-forecast');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ORIGIN = 'http://localhost:3310';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[${new Date().toLocaleTimeString('sv-SE')}]`, ...a);
let srv = null;
const stop = () => { if (srv) { try { execSync(`taskkill /pid ${srv.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } srv = null; } };

(async () => {
  const out = [];
  srv = spawn('npm start', { cwd: PROJECT, shell: true, env: { ...process.env, FORCE_COLOR: '0' } });
  srv.stdout.on('data', (b) => out.push(String(b)));
  srv.stderr.on('data', (b) => out.push(String(b)));
  for (let i = 0; i < 150 && !out.join('').includes('ダッシュボード'); i++) await wait(200);
  if (!out.join('').includes('ダッシュボード')) throw new Error('server did not start:\n' + out.join(''));
  log('server up');
  const SNAP = { pages: {}, css: {} };
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--lang=ja-JP', '--hide-scrollbars'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 947 });
  page.on('pageerror', (e) => log('pageerror', e.message));
  const shots = path.join(PROJECT, '.work/capture');
  fs.mkdirSync(shots, { recursive: true });
  async function capture(key) {
    await wait(300);
    const r = await page.evaluate(serializeInPage, { inputs: [] });
    SNAP.pages[key] = { title: r.title, url: r.url, w: 1920, h: 947, scroll: r.scroll, html: r.html, frames: r.frames };
    for (const [k, s] of Object.entries(r.sheets)) SNAP.css[k] = s.text;
    await page.screenshot({ path: path.join(shots, key + '.png') });
    log('captured', key, (r.html.length / 1024).toFixed(0) + ' KB');
  }
  const day = async (d) => { await page.click(`.pf-day[data-date="${d}"]`); await wait(300); };
  await page.goto(ORIGIN + '/', { waitUntil: 'networkidle0' });
  await page.waitForSelector('#chart svg');
  await capture('d13');
  await day('2026-11-14');
  await capture('d14');
  await day('2026-11-15');
  await capture('d15');
  await day('2026-11-21');
  await capture('d21');
  await day('2026-11-23');
  await capture('d23');
  await page.select('#q', '0.9');
  await page.waitForFunction(() => document.querySelector('.pf-note') && /90%/.test(document.querySelector('.pf-note').textContent));
  await capture('d23-q90');
  const plan = await page.evaluate(() => fetch('/api/plan?q=0.8').then((r) => r.json()));
  await browser.close();
  stop();
  const serverLog = out.join('').replace(/\r/g, '');
  log('server log:\n' + serverLog);
  const data = {
    log: serverLog.split('\n'),
    margin: plan.margin, band: plan.band, accuracy: plan.accuracy,
    days: plan.days.map((d) => ({ date: d.date, closed: d.closed, holiday: d.holiday, event: d.event, total: Object.values(d.plan).reduce((a, b) => a + b, 0) })),
  };
  const file = path.join(DIR, 'js/app-snapshot.js');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const snap = { capturedAt: new Date().toISOString().slice(0, 10), source: 'prep-forecast (local, npm start)', site: ORIGIN, data, css: SNAP.css, pages: SNAP.pages };
  fs.writeFileSync(file, '/* the real dashboard of prep-forecast (tools/snapshots/ai-demand-forecast/capture-app.js) — generated, do not edit */\nwindow.WP_SNAPSHOT = ' + JSON.stringify(snap) + ';\n');
  log('wrote', path.relative(ROOT, file), (fs.statSync(file).size / 1024).toFixed(0) + ' KB');
})().catch((e) => { console.error(e); stop(); process.exit(1); });
