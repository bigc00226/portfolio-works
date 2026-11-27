/*
 * The REAL runs of the sys-hotel-inventory video (a self-developed demo project with fictional data): the FastAPI
 * project in project/ (FastAPI + SQLAlchemy 2 + psycopg 3; PostgreSQL = PGlite served over the PostgreSQL protocol by
 * pglite-server) run in a working folder at each stage of the video (stages.js). Every command's terminal output and
 * every screen of the app in the video comes from these runs.
 *
 *   node tools/snapshots/sys-hotel-inventory/capture.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/sys-hotel-inventory/hotel-inventory) holds
 * the project's own .venv (uv venv + uv pip install -r requirements.txt, Python 3.12 from movie-work/toolchains) and
 * node_modules (PGlite + pglite-server). Nothing is installed in the movie project. Ports 4713 (uvicorn), 4714 (the
 * development database), 4715 (the tests' database, started by tests/conftest.py) and 4716 (the booking sites' mock)
 * must be free.
 *
 * Changed for the video: the working folder's path → C:\dev\hotel-inventory (the project path VS Code shows). uvicorn
 * runs with --use-colors and pytest with PY_COLORS=1 (the colours of VS Code's terminal; the commands shown are
 * without them).
 *
 * Writes public/videos/sys-hotel-inventory/js/runs.js (window.RUNS) and js/site-snapshot.js (window.SITE_SNAPSHOT: the
 * admin screens, DOM + CSS, scripts removed).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/sys-hotel-inventory/hotel-inventory');
const VIDEO = path.join(ROOT, 'public/videos/sys-hotel-inventory');
const OUT = path.join(VIDEO, 'js');
const BASE = 'http://localhost:4713';
const SHOWN = 'C:\\dev\\hotel-inventory';
const PY = path.join(WORK, '.venv', 'Scripts', 'python.exe');
const UVICORN = path.join(__dirname, 'serve_uvicorn.py'); // uvicorn app.main:app --port 4713, stopped like Ctrl+C
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ENV = { ...process.env, APP_TODAY: '2026-11-09', PYTHONUNBUFFERED: '1', PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PY_COLORS: '1' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);

/* ------------------------------------------------------------------ terminal output → HTML */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = (() => {
  const w = WORK.replace(/\//g, '\\');
  return [
    [w.replace(/\\/g, '\\\\'), SHOWN.replace(/\\/g, '\\\\')], // repr() of a path (uvicorn's watch list)
    [w, SHOWN],
    [w.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')],
  ].map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
})();
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, () => to), s);

const CLS = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tbl', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tbl', 95: 'tm', 96: 'tc', 97: 'tw2' };
const BG = { 41: 'tbr', 42: 'tbg', 43: 'tby', 44: 'tbb', 46: 'tbc', 101: 'tbr', 102: 'tbg', 103: 'tby' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function toHtml(raw) {
  const text = shownPaths(raw).replace(/\r+\n/g, '\n').replace(/\x1b\][^\x07]*\x07/g, '');
  let bold = false, dim = false, fg = null, bg = null;
  const lines = [''];
  const cls = () => [bold && 'tb', dim && 'tdim', fg, bg].filter(Boolean).join(' ');
  const put = (s) => {
    s.split('\n').forEach((part, i) => {
      if (i) lines.push('');
      if (part.includes('\r')) { lines[lines.length - 1] = ''; part = part.split('\r').pop(); }
      if (!part) return;
      const c = cls();
      lines[lines.length - 1] += c ? `<span class="${c}">${escHtml(part)}</span>` : escHtml(part);
    });
  };
  const re = /\x1b\[([\d;?]*)([A-Za-z])/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    put(text.slice(last, m.index));
    last = re.lastIndex;
    if (m[2] !== 'm') continue;
    for (const c of (m[1] || '0').split(';').map(Number)) {
      if (c === 0) { bold = dim = false; fg = bg = null; } else if (c === 1) bold = true; else if (c === 2) dim = true; else if (c === 22) bold = dim = false; else if (c === 39) fg = null; else if (c === 49) bg = null; else if (CLS[c]) fg = CLS[c]; else if (BG[c]) bg = BG[c];
    }
  }
  put(text.slice(last));
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}
const RUNS = {};
const record = (key, raw, hhmm, extra = {}) => {
  RUNS[key] = { html: toHtml(raw), at: hhmm, ...extra };
  log(key, `${RUNS[key].html.length} lines`, extra.code != null ? `code ${extra.code}` : '');
};

/* ------------------------------------------------------------------ commands */
function proc(args) {
  return new Promise((resolve) => {
    const p = spawn(PY, args, { cwd: WORK, env: ENV });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf }));
  });
}
const python = (...args) => proc(args);
const pytest = (...args) => proc(['-m', 'pytest', ...args]);
async function expectCode(key, r, ok, hhmm, extra = {}) {
  record(key, r.raw, hhmm, { code: r.code, ...extra });
  if ((r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got code ${r.code}\n${r.raw.slice(-3000)}`);
}
/** a long-running process: its output kept while it runs */
async function server(cmd, args, ready, o = {}) {
  // detached: a console of its own (hidden), so uvicorn's reloader can stop the server with Ctrl+C (CTRL_C_EVENT)
  const p = spawn(cmd, args, { cwd: WORK, env: ENV, shell: !!o.shell, detached: !!o.console, windowsHide: true });
  const s = { p, buf: '' };
  p.stdout.on('data', (d) => (s.buf += d));
  p.stderr.on('data', (d) => (s.buf += d));
  for (let i = 0; i < 600 && !ready.test(s.buf); i++) await wait(250);
  if (!ready.test(s.buf)) throw new Error(`${args.join(' ')} did not start:\n` + s.buf);
  await wait(600);
  return s;
}
function stop(s) { try { if (s) execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ } }
let db = null, dev = null, sites = null, worker = null;
const mark = (s) => (s ? s.buf.length : 0);
const since = (s, at) => s.buf.slice(at);
/** the dev server stopped as Ctrl+C stops it (uvicorn's graceful shutdown): its last lines recorded */
async function stopDev(key, hhmm) {
  const at = mark(dev);
  dev.p.stdin.write('stop\n');
  for (let i = 0; i < 200 && !/Finished server process/.test(since(dev, at)); i++) await wait(250);
  record(key, since(dev, at), hhmm);
  await wait(800);
  stop(dev);
}
async function reloaded(at) {
  for (let i = 0; i < 400; i++) {
    if (/Application startup complete/.test(since(dev, at))) { await wait(1000); return; }
    await wait(250);
  }
  throw new Error('uvicorn did not reload:\n' + since(dev, at));
}

/* ------------------------------------------------------------------ screens */
const PAGES = {}, CSS = {}, TITLES = {}, URLS = {};
function clean(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<link\b[^>]*\brel="icon"[^>]*>/g, '')
    .replace(/(\s(?:href|src)=")\/static\//g, '$1app/static/');
}
async function snap(page, key) {
  await wait(400);
  const r = await page.evaluate(() => {
    document.querySelectorAll('input').forEach((i) => i.setAttribute('value', i.value));
    const css = [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href'));
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, title: document.title, url: location.pathname + location.search };
  });
  for (const href of r.css) {
    const k = 'app' + href;
    if (!CSS[k]) CSS[k] = fs.readFileSync(path.join(WORK, 'app', ...href.split('/').filter(Boolean)), 'utf8');
  }
  PAGES[key] = { pc: clean(r.html) };
  TITLES[key] = r.title;
  URLS[key] = r.url;
  log('screen', key, r.url, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}

/** the race script, run again until it shows `want` (the runs where it did not are left out; see the docs) */
async function raceUntil(want, max = 6) {
  for (let i = 1; i <= max; i++) {
    const at = mark(dev);
    const r = await python('scripts/resend_race.py', 'samples/mihon_new.json');
    if (r.code !== 0) throw new Error('race: ' + r.raw);
    if (want.test(r.raw)) return { r, tries: i, at };
    log('race try', i, 'did not show', want, '→ reset and again');
    const s = await python('scripts/db.py', 'reset');
    if (s.code !== 0) throw new Error('reset: ' + s.raw);
  }
  throw new Error('race: never showed ' + want);
}
/** what the worker and the sites' mock printed since the marks (after waiting for retries to finish) */
async function pushes(key, at, hhmm, ms = 7000) {
  await wait(ms);
  record('worker' + key, since(worker, at.w), hhmm);
  record('sites' + key, since(sites, at.s), hhmm);
}

async function main() {
  ST.apply(0, WORK);
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  fs.mkdirSync(path.join(WORK, 'data'), { recursive: true });

  /* ---- 1 the database server, the tables and the development data (20:06–20:08) */
  db = await server('npm', ['run', 'db'], /listening on/i, { shell: true });
  record('db1', db.buf, '20:06');
  let r = await python('scripts/db.py', 'reset');
  await expectCode('reset1', r, true, '20:07');

  /* ---- 2 the rates (20:21) */
  r = await pytest('tests/test_rates.py');
  await expectCode('tRates', r, true, '20:21');

  /* ---- 3 the webhooks: the last night of たびサンプル, みほんトラベル's date in UTC (20:48–20:56) */
  r = await pytest('tests/test_webhooks.py');
  await expectCode('tHooks1', r, false, '20:48');
  ST.apply(2, WORK);
  r = await pytest('tests/test_webhooks.py');
  await expectCode('tHooks2', r, true, '20:56');

  /* ---- 4 a resent webhook delivered three times at once (21:12–21:31) */
  dev = await server(PY, [UVICORN], /Application startup complete/);
  record('dev1', dev.buf, '21:12');
  const race1 = await raceUntil(/二重予約/);
  record('race1', race1.r.raw, '21:14', { code: 0, tries: race1.tries });
  await wait(400);
  record('devRace1', since(dev, race1.at), '21:14');

  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  try {
    const p = await browser.newPage();
    await p.setViewport({ width: 1920, height: 1000 });
    p.setDefaultTimeout(120000);
    let at = mark(dev);
    await p.goto(BASE + '/admin', { waitUntil: 'networkidle0' });
    await snap(p, 'adminBug');
    record('devAdmin1', since(dev, at), '21:16');
    await p.goto('about:blank'); // the admin page polls every 2 s: closed while the code is changed

    ST.apply(3, WORK);
    await stopDev('devStop', '21:25');
    dev = await server(PY, [UVICORN], /Application startup complete/);
    record('dev2', dev.buf, '21:25');
    r = await python('scripts/db.py', 'reset');
    await expectCode('reset2', r, true, '21:27');
    const race2 = await raceUntil(/予約は 1 件/, 1);
    record('race2', race2.r.raw, '21:28', { code: 0 });
    await wait(400);
    record('devRace2', since(dev, race2.at), '21:28');
    r = await pytest('tests/test_race.py');
    await expectCode('tRace', r, true, '21:30');

    /* ---- 5 the outbox: the sites' mock, the worker, a change by diff (21:47–21:53) */
    sites = await server(PY, ['scripts/mock_sites.py', '--flaky', 'tabisample'], /予約サイトのモック/);
    record('sites0', sites.buf, '21:47');
    let pm = { s: mark(sites) };
    worker = await server(PY, ['-m', 'app.worker'], /outbox ワーカー/);
    pm.w = 0;
    await pushes('1', pm, '21:47', 9000);
    pm = { w: mark(worker), s: mark(sites) };
    at = mark(dev);
    r = await python('scripts/send_webhook.py', 'samples/mihon_change.json');
    await expectCode('send2', r, true, '21:50');
    await pushes('2', pm, '21:50');
    record('devSend2', since(dev, at), '21:50');
    r = await pytest('tests/test_booking.py', 'tests/test_outbox.py');
    await expectCode('tBook', r, true, '21:53');

    /* ---- 6 through the admin screen: the grid, a room taken out of sale (HTMX), a cancellation (22:10–22:17) */
    at = mark(dev);
    pm = { w: mark(worker), s: mark(sites) };
    await p.goto(BASE + '/admin', { waitUntil: 'networkidle0' });
    await snap(p, 'admin1');
    const cell = '#c1-2026-12-26';
    await p.click(cell);
    await p.waitForSelector(`${cell}.edit input[name="total"]`);
    await snap(p, 'adminEdit');
    await p.click(`${cell} input[name="total"]`, { clickCount: 3 });
    await p.keyboard.press('Backspace');
    await p.type(`${cell} input[name="total"]`, '5', { delay: 20 });
    await p.click(`${cell} button`);
    await p.waitForSelector(`${cell}:not(.edit)`);
    await snap(p, 'adminSaved');
    await wait(5000); // the worker sends; the outbox panel polls every 2 s
    await snap(p, 'adminSent');
    await pushes('3', pm, '22:12', 1000);
    record('devAdmin2', since(dev, at), '22:10');

    at = mark(dev);
    pm = { w: mark(worker), s: mark(sites) };
    r = await python('scripts/send_webhook.py', 'samples/tabisample_cancel.json');
    await expectCode('send3', r, true, '22:14');
    await pushes('4', pm, '22:14', 4000);
    await p.reload({ waitUntil: 'networkidle0' });
    await snap(p, 'adminCancel');
    record('devCancel', since(dev, at), '22:14');
  } finally {
    await browser.close();
  }

  r = await pytest();
  await expectCode('tAll', r, true, '22:17');

  stop(worker);
  stop(sites);
  await stopDev('devStopEnd', '22:18');
  stop(db);
  ST.apply(3, WORK);

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/sys-hotel-inventory/capture.js from the real app (project/ run at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), meta: { race1Tries: race1Tries() }, ...RUNS })};\n`);
  const snapData = { url: BASE + '/admin', capturedAt: new Date().toISOString(), title: TITLES.admin1, favicon: null, titles: TITLES, urls: URLS, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'screens', Object.keys(RUNS).length, 'runs');
}
const race1Tries = () => (RUNS.race1 ? RUNS.race1.tries : null);

main().catch((e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(WORK, '..', 'capture-partial.json'), JSON.stringify({ RUNS, pages: Object.keys(PAGES), dev: dev && dev.buf.slice(-6000), worker: worker && worker.buf.slice(-3000) }, null, 1)); } catch (x) { /* ignore */ }
  for (const s of [worker, sites, dev, db]) stop(s);
  try { ST.apply(3, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
