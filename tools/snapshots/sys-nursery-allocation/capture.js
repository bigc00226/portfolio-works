/*
 * The REAL runs of the sys-nursery-allocation video (a self-developed Nuxt app with fictional data): the project in
 * project/ (Nuxt 4.7 + Drizzle ORM + pg; PostgreSQL = PGlite 0.6 served over the PostgreSQL protocol by pglite-server;
 * Vitest) run in the working folder at each stage of the video (stages.js). Every command's terminal output and every
 * app screen in the video comes from these runs.
 *
 *   node tools/snapshots/sys-nursery-allocation/capture.js
 *
 * Working folder: movie-work/sys-nursery-allocation/nursery-allocation (npm install done there; nothing in the movie
 * project). Ports 4700 (nuxt dev), 4701 (pglite-server), 4702 (Vite's HMR socket) must be free.
 * The app's "today" (the notice's date) is pinned with NUXT_TODAY=2026-11-13.
 *
 * Writes public/videos/sys-nursery-allocation/js/runs.js (window.RUNS: each command's output as terminal HTML) and
 * js/site-snapshot.js (window.SITE_SNAPSHOT: the app's screens, DOM + CSS, scripts removed). Changed for the video:
 * the working folder's path → C:\dev\nursery-allocation; a machine address in nuxt dev's "Network:" line is blurred.
 */
const fs = require('fs');
const net = require('net');
const path = require('path');
const { spawn, execSync } = require('child_process');
const lib = require('../../lib');
const ST = require('./stages');

const ID = 'sys-nursery-allocation';
const WORK = path.resolve('C:/Users/Administrator/Documents/movie-work/sys-nursery-allocation/nursery-allocation');
const OUT = path.join(lib.videoDir(ID), 'js');
const BASE = 'http://localhost:4700';
const SHOWN = 'C:\\dev\\nursery-allocation';
const ENV = { ...process.env, FORCE_COLOR: '1', NUXT_TODAY: '2026-11-13', NUXT_TELEMETRY_DISABLED: '1' };
delete ENV.NO_COLOR;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);

/* ------------------------------------------------------------------ terminal output → HTML */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = [[WORK, SHOWN], [WORK.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')]].map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, to), s);
const FG = { 30: 'tblk', 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tblu', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tblu', 95: 'tm', 96: 'tc', 97: 'tw2' };
const BG = { 41: 'bgr', 42: 'bgg', 43: 'bgy', 44: 'bgb', 45: 'bgm', 46: 'bgc', 47: 'bgw', 100: 'bgk', 101: 'bgr', 102: 'bgg', 103: 'bgy', 104: 'bgb' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const WIDE = /[\u1100-\u115F\u2E80-\u303E\u3041-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF01-\uFF60\uFFE0-\uFFE6]/g;
const wide = (s) => s.replace(WIDE, (c) => `<span class="w2">${c}</span>`);
function toHtml(raw) {
  const text = shownPaths(raw).replace(/\r\n/g, '\n').replace(/\x1b\][^\x07]*\x07/g, '');
  let bold = false, dim = false, fg = null, bg = null;
  const lines = [''];
  const cls = () => [bold && 'tb', dim && 'tdim', fg, bg].filter(Boolean).join(' ');
  const put = (s) => {
    s.split('\n').forEach((part, i) => {
      if (i) lines.push('');
      if (part.includes('\r')) { lines[lines.length - 1] = ''; part = part.split('\r').pop(); }
      if (!part) return;
      const c = cls();
      const h = wide(escHtml(part));
      lines[lines.length - 1] += c ? `<span class="${c}">${h}</span>` : h;
    });
  };
  const re = /\x1b\[([\d;?]*)([A-Za-z])/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    put(text.slice(last, m.index));
    last = re.lastIndex;
    if (m[2] !== 'm') continue;
    const codes = (m[1] || '0').split(';').map(Number);
    for (let i = 0; i < codes.length; i++) {
      const c = codes[i];
      if (c === 38 || c === 48) { i += codes[i + 1] === 5 ? 2 : 4; continue; }
      if (c === 0) { bold = dim = false; fg = bg = null; } else if (c === 1) bold = true; else if (c === 2) dim = true; else if (c === 22) bold = dim = false;
      else if (c === 39) fg = null; else if (c === 49) bg = null; else if (FG[c]) fg = FG[c]; else if (BG[c]) bg = BG[c];
    }
  }
  put(text.slice(last));
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  // the machine's own address (nuxt dev's "Network:" line): blurred
  return lines.map((l) => l.replace(/\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})(:\d+)?/g, (all, ip, port) => (ip.startsWith('127.') ? all : `<span class="pii">${ip}</span>${port || ''}`)));
}
const RUNS = {};
const record = (key, raw, extra = {}) => { RUNS[key] = { html: toHtml(raw), ...extra }; log(key, `${RUNS[key].html.length} lines`, extra.code != null ? `exit ${extra.code}` : ''); };

/* ------------------------------------------------------------------ commands and servers */
function npm(args) {
  return new Promise((resolve) => {
    const p = spawn('npm', args, { cwd: WORK, env: ENV, shell: true });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf }));
  });
}
const portOpen = (port) => new Promise((r) => { const s = net.connect(port, '127.0.0.1'); s.on('connect', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });
async function server(script, ready) {
  const p = spawn('npm', ['run', script], { cwd: WORK, env: ENV, shell: true });
  const s = { p, buf: '' };
  p.stdout.on('data', (d) => (s.buf += d));
  p.stderr.on('data', (d) => (s.buf += d));
  for (let i = 0; i < 480 && !(await ready(s)); i++) await wait(500);
  if (!(await ready(s))) throw new Error(`npm run ${script} did not start:\n` + s.buf);
  await wait(800);
  return s;
}
function stop(s) { try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ } }
let dbs = null, dev = null;
const mark = () => (dev ? dev.buf.length : 0);
const since = (at) => dev.buf.slice(at);

/* ------------------------------------------------------------------ screens */
const PAGES = {}, CSS = {}, TITLES = {};
function clean(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<link\b[^>]*\brel="(?:modulepreload|preload|prefetch)"[^>]*>/g, '')
    .replace(/<link\b[^>]*\brel="icon"[^>]*>/g, '')
    .replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/g, (tag) => tag.replace(/\bhref="(\/_nuxt\/[^"?]+)(?:\?[^"]*)?"/, 'href="app$1"'));
}
async function snap(page, key) {
  await wait(400);
  const r = await page.evaluate(async () => {
    document.querySelectorAll('input, textarea').forEach((i) => { if (i.tagName === 'TEXTAREA') i.textContent = i.value; else i.setAttribute('value', i.value); });
    const css = {};
    for (const l of document.querySelectorAll('link[rel="stylesheet"]')) {
      const h = l.getAttribute('href');
      if (/^\/_nuxt\//.test(h)) css[h] = await fetch(h).then((x) => x.text());
    }
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, title: document.title, url: location.pathname };
  });
  for (const [h, t] of Object.entries(r.css)) CSS['app' + h.replace(/\?.*$/, '')] = t;
  PAGES[key] = { pc: clean(r.html) };
  TITLES[key] = r.title;
  log('screen', key, r.url, r.title, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}
const textOf = (page, sel) => page.$eval(sel, (e) => e.textContent).catch(() => '');

async function main() {
  // the finished project → the working folder at stage 0; a new database
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  fs.mkdirSync(path.join(WORK, 'data'), { recursive: true });
  ST.apply(0, WORK);

  /* ---- 1 the database server, the tables (drizzle-kit migrate), the development data */
  dbs = await server('db', () => portOpen(4701));
  record('db1', dbs.buf);
  let r = await npm(['run', 'db:migrate']);
  record('migrate', r.raw, { code: r.code });
  r = await npm(['run', 'db:seed']);
  record('seed', r.raw, { code: r.code });

  /* ---- 2 the tie chain: the tests fail, then pass */
  r = await npm(['test', '--', 'tests/rank.test.ts']);
  record('rank1', r.raw, { code: r.code });
  ST.apply(1, WORK);
  r = await npm(['test', '--', 'tests/rank.test.ts']);
  record('rank2', r.raw, { code: r.code });

  /* ---- 3 the class age: the test fails, then passes; then all tests */
  r = await npm(['test', '--', 'tests/applicant.test.ts']);
  record('age1', r.raw, { code: r.code });
  ST.apply(2, WORK);
  r = await npm(['test', '--', 'tests/applicant.test.ts']);
  record('age2', r.raw, { code: r.code });
  r = await npm(['test']);
  record('all1', r.raw, { code: r.code });

  /* ---- 4 the dev server and the screens (stage 2) */
  dev = await server('dev', async (s) => /Local:/.test(s.buf));
  // the first request compiles the app (not part of the video's log: nuxt dev prints no request lines)
  for (let i = 0; i < 120; i++) { const ok = await fetch(BASE + '/applications').then((x) => x.status === 200).catch(() => false); if (ok) break; await wait(2000); }
  record('dev1', dev.buf);
  const browser = await lib.launch(['--lang=ja-JP']);
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 947 });
    page.setDefaultTimeout(180000);
    page.setDefaultNavigationTimeout(240000);
    // Vite's HMR socket stays open in dev, so the page never goes network-idle: the load event, then Vue's hydration
    await page.goto(BASE + '/applications', { waitUntil: 'load' });
    await page.waitForFunction(() => !!(document.querySelector('#__nuxt') || {}).__vue_app__);
    await page.waitForSelector('table.list tbody tr');
    await wait(1500);
    await snap(page, 'apps');
    await page.click('.hd nav a[href="/allocation"]');
    await page.waitForSelector('#run');
    await wait(800);
    await snap(page, 'alloc0');
    let at = mark();
    await page.click('#run');
    await page.waitForSelector('table.results');
    await page.waitForFunction(() => !document.querySelector('#run').disabled);
    await snap(page, 'alloc1');
    record('devRun1', since(at));

    /* ---- 5 the siblings: their tests first (they fail), then the fix (stage 4) */
    ST.apply(3, WORK);
    r = await npm(['test', '--', 'tests/allocate.test.ts']);
    record('sib1', r.raw, { code: r.code });
    at = mark();
    ST.apply(4, WORK);
    r = await npm(['test']);
    record('all2', r.raw, { code: r.code });
    for (let i = 0; i < 40 && !/Nitro|server built|reload/i.test(since(at)); i++) await wait(500);
    await wait(3000);
    record('devHmr', since(at));
    at = mark();
    await page.click('#run');
    await page.waitForFunction(() => (document.querySelector('tr[data-id="C007"]') || {}).textContent?.includes('サンプル北'), { timeout: 120000 });
    await page.waitForFunction(() => !document.querySelector('#run').disabled);
    await snap(page, 'alloc2');
    record('devRun2', since(at));
    log('pair', await textOf(page, 'tr[data-id="C007"]'), '|', await textOf(page, 'tr[data-id="C008"]'));

    /* ---- 6 the notice (print view) */
    await page.click('tr[data-id="C008"] a[href="/notices/C008"]');
    await page.waitForSelector('.paper');
    await wait(800);
    await snap(page, 'notice');
  } finally {
    await browser.close();
    if (dev) stop(dev);
    if (dbs) stop(dbs);
    ST.apply(4, WORK);
  }

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/sys-nursery-allocation/capture.js from the real app (project/ run at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.apps, favicon: null, titles: TITLES, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'screens', Object.keys(RUNS).length, 'runs');
}

main().then(() => process.exit(0)).catch((e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(WORK, '..', 'capture-partial.json'), JSON.stringify({ RUNS, TITLES, pages: Object.keys(PAGES), dev: dev && dev.buf.slice(-4000), db: dbs && dbs.buf.slice(-2000) }, null, 1)); } catch (x) { /* ignore */ }
  try { if (dev) stop(dev); if (dbs) stop(dbs); ST.apply(4, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
