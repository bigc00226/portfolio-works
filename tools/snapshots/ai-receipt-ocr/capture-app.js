/*
 * The review screen of receipt-journal (self-developed: OCR of receipts / invoices → journal entries), captured from the
 * real app running on this machine: `npm start` in the project (C:/Users/Administrator/Documents/movie-work/ai-receipt-ocr),
 * the real samples uploaded through the real file input, every screen read by tesseract.js for real.
 *   node tools/snapshots/ai-receipt-ocr/capture-app.js        (port 3300 must be free)
 *   then: node tools/snapshots/ai-receipt-ocr/build-src.js && node tools/webp.js ai-receipt-ocr
 * Writes public/videos/ai-receipt-ocr/js/app-snapshot.js (window.WP_SNAPSHOT, shown by shared/wordpress/wp-frame.js) and
 * assets/app/ (the uploaded images and their preprocessed versions as the app served them). The server's own log and the
 * CSV it exported go into WP_SNAPSHOT.data. Kept: the HTML after the app's script ran, its stylesheet byte-for-byte, the
 * images; removed: scripts; changed: nothing else (the address is the app's own http://localhost:3300).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const { serializeInPage } = require('../../wp/playground');

const ROOT = path.resolve(__dirname, '../../..');
const PROJECT = process.env.RJ_PROJECT || 'C:/Users/Administrator/Documents/movie-work/ai-receipt-ocr';
const DIR = path.join(ROOT, 'public/videos/ai-receipt-ocr');
const ASSETS = 'assets/app';
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ORIGIN = 'http://localhost:3300';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[${new Date().toLocaleTimeString('sv-SE')}]`, ...a);
const SAMPLES = ['mart-20261104.png', 'taxi-20261104.png', 'invoice-hinata-1031.png', 'cafe-photo-20261102.jpg'];
const MEMO = ' 打ち合わせ 2名';

let srv = null;
const stop = () => { if (srv) { try { execSync(`taskkill /pid ${srv.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } srv = null; } };
(async () => {
  // a clean start: no uploads, no journal
  fs.rmSync(path.join(PROJECT, 'uploads'), { recursive: true, force: true });
  fs.rmSync(path.join(PROJECT, 'data/journal.csv'), { force: true });
  const out = [];
  srv = spawn('npm start', { cwd: PROJECT, shell: true, env: { ...process.env, FORCE_COLOR: '0' } });
  srv.stdout.on('data', (b) => out.push(String(b)));
  srv.stderr.on('data', (b) => out.push(String(b)));
  for (let i = 0; i < 100 && !out.join('').includes('確認画面'); i++) await wait(200);
  if (!out.join('').includes('確認画面')) throw new Error('server did not start:\n' + out.join(''));
  log('server up');

  const SNAP = { pages: {}, css: {} };
  const SHEETS = {};
  const ASSET_URLS = new Set();
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--lang=ja-JP', '--hide-scrollbars'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 947 });
  page.on('pageerror', (e) => log('pageerror', e.message));
  const shots = path.join(PROJECT, '.work/capture');
  fs.mkdirSync(shots, { recursive: true });
  async function capture(key, inputs = []) {
    await page.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
    await wait(250);
    const r = await page.evaluate(serializeInPage, { inputs });
    SNAP.pages[key] = { title: r.title, url: r.url, w: 1920, h: 947, scroll: r.scroll, html: r.html, frames: r.frames };
    for (const [k, s] of Object.entries(r.sheets)) SHEETS[k] = s;
    r.assets.forEach((a) => ASSET_URLS.add(a));
    await page.screenshot({ path: path.join(shots, key + '.png') });
    log('captured', key, (r.html.length / 1024).toFixed(0) + ' KB');
  }
  const status = () => page.evaluate(() => [...document.querySelectorAll('.rj-item .rj-badge')].map((b) => b.textContent.trim()));
  const click = async (sel) => { await page.click(sel); await wait(450); };

  await page.goto(ORIGIN + '/', { waitUntil: 'networkidle0' });
  await capture('empty');
  const input = await page.$('#file');
  await input.uploadFile(...SAMPLES.map((f) => path.join(PROJECT, 'samples', f)));
  // while reading: the first one in progress, the others waiting
  await page.waitForFunction(() => document.querySelectorAll('.rj-item').length === 4, { timeout: 20000 });
  log('after upload', await status());
  await capture('reading-1');
  await page.waitForFunction(() => { const b = [...document.querySelectorAll('.rj-item .rj-badge')]; return b.length === 4 && b[2].classList.contains('busy'); }, { timeout: 120000, polling: 50 });
  log('third reading', await status());
  await capture('reading-3');
  await page.waitForFunction(() => document.querySelectorAll('.rj-item .rj-badge.ok, .rj-item .rj-badge.warn').length === 4, { timeout: 180000 });
  await wait(700);
  log('all read', await status());
  await capture('mart');
  await click('#confirm');
  await capture('mart-done');
  await click('#next');
  await capture('taxi');
  await click('#confirm');
  await capture('taxi-done');
  await click('#next');
  await capture('invoice');
  await click('#confirm');
  await capture('invoice-done');
  await click('#next');
  await capture('cafe');
  await click('[data-img="pre"]');
  await capture('cafe-pre', [['#memo', 'memo']]);
  // the memo (摘要) typed for real, then the OCR text opened
  await page.click('#memo');
  await page.keyboard.press('End');
  await page.keyboard.type(MEMO, { delay: 20 });
  await page.click('.rj-ocr summary');
  await wait(300);
  await page.evaluate(() => { const f = document.querySelector('#form'); f.scrollTop = f.scrollHeight; });
  await capture('cafe-ocr');
  await page.evaluate(() => { document.querySelector('#form').scrollTop = 0; });
  await click('#confirm');
  await capture('cafe-done');
  await click('.rj-tabs a[data-view="journal"]');
  await wait(400);
  await capture('journal');
  const csv = await page.evaluate(() => fetch('/api/journal.csv').then((r) => r.text()));
  const docs = await page.evaluate(() => fetch('/api/docs').then((r) => r.json()));
  await wait(300);
  await browser.close();
  stop();
  await wait(300);
  const serverLog = out.join('').replace(/\r/g, '');
  log('server log:\n' + serverLog);

  // assets: the images the screens use, as the app served them
  const localOf = new Map();
  fs.rmSync(path.join(DIR, ASSETS), { recursive: true, force: true });
  for (const u of ASSET_URLS) {
    if (!u.startsWith(ORIGIN)) continue;
    const rel = decodeURIComponent(new URL(u).pathname).replace(/^\//, '');
    const lp = `${ASSETS}/${rel}`;
    const r = await fetchFromProject(rel);
    if (!r) { log('missing asset', u); continue; }
    fs.mkdirSync(path.dirname(path.join(DIR, lp)), { recursive: true });
    fs.writeFileSync(path.join(DIR, lp), r);
    localOf.set(u, lp);
  }
  function fetchFromProject(rel) {
    const f = rel.startsWith('files/') ? path.join(PROJECT, 'uploads', rel.slice(6)) : rel.startsWith('pre/') ? path.join(PROJECT, 'uploads/pre', rel.slice(4)) : null;
    return f && fs.existsSync(f) ? fs.readFileSync(f) : null;
  }
  const fix = (h) => {
    let s = h;
    for (const [u, lp] of [...localOf].sort((a, b) => b[0].length - a[0].length)) s = s.split(u).join(lp);
    return s;
  };
  for (const k of Object.keys(SNAP.pages)) SNAP.pages[k] = { ...SNAP.pages[k], html: fix(SNAP.pages[k].html) };
  for (const [k, s] of Object.entries(SHEETS)) SNAP.css[k] = s.text;
  const data = {
    log: serverLog.split('\n'),
    csv,
    docs: docs.docs.map((d) => ({ id: d.id, name: d.name, status: d.status, angle: d.angle, confidence: d.confidence, ms: d.ms, lines: d.lines.length, warnings: d.doc.warnings, vendor: d.doc.vendor, total: d.doc.total, entries: d.entries.map((e) => ({ debit: e.debit, amount: e.amount, taxType: e.taxType, credit: e.credit, memo: e.memo, note: e.note, source: e.source })) })),
    memo: MEMO,
  };
  const file = path.join(DIR, 'js/app-snapshot.js');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const snap = { capturedAt: new Date().toISOString().slice(0, 10), source: 'receipt-journal (local, npm start)', site: ORIGIN, data, css: SNAP.css, pages: SNAP.pages };
  fs.writeFileSync(file, '/* the real review screen of receipt-journal (tools/snapshots/ai-receipt-ocr/capture-app.js) — generated, do not edit */\nwindow.WP_SNAPSHOT = ' + JSON.stringify(snap) + ';\n');
  log('wrote', path.relative(ROOT, file), (fs.statSync(file).size / 1024).toFixed(0) + ' KB', '— assets', localOf.size);
})().catch((e) => { console.error(e); stop(); process.exit(1); });
