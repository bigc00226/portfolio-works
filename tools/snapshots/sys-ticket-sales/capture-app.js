/*
 * The REAL runs of the sys-ticket-sales video (a self-developed demo project with fictional data): the Go project in
 * project/ (net/http + pgx 5; PostgreSQL = PGlite served over the PostgreSQL protocol by pglite-server; go test starts
 * its own in-memory pglite-server) run in a working folder at each stage of the video (stages.js). Every command's
 * terminal output and every screen of the app in the video comes from these runs.
 *
 *   node tools/snapshots/sys-ticket-sales/capture-app.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/sys-ticket-sales/ticket-sales) holds go.sum's
 * modules (in the toolchains' module cache) and node_modules for pglite-server. Ports 4740 (the app), 4741 (the
 * development database) and 4743 (the payment mock "サンプルペイ") must be free. Go comes from
 * movie-work/toolchains (Go 1.27.4, GOTOOLCHAIN=local).
 *
 * The app's clock (DevClock) is set when the server starts (env DEV_CLOCK) and before each part (POST /dev/clock), so
 * its log lines and the times on its pages match the video's clock. GOFLAGS=-count=1 keeps go test from answering
 * "(cached)" when this capture is run again. The working folder's path is shown as C:\dev\ticket-sales.
 *
 * Writes public/videos/sys-ticket-sales/js/runs.js (window.RUNS) and js/site-snapshot.js (window.SITE_SNAPSHOT).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/sys-ticket-sales/ticket-sales');
const OUT = path.join(ROOT, 'public/videos/sys-ticket-sales/js');
const BASE = 'http://localhost:4740';
const SHOWN = 'C:\\dev\\ticket-sales';
const DAY = '2026-11-07';
const BUYER = 'u3f9c2a1e'; // the browser's buyer id (cookie), fixed so the screens are reproducible
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const TW = 'C:\\Users\\Administrator\\Documents\\movie-work\\toolchains';
const ENV = (() => {
  const e = { ...process.env };
  const pk = Object.keys(e).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
  e[pk] = `${TW}\\go\\bin;${TW}\\gopath\\bin;${e[pk]}`;
  Object.assign(e, { GOPATH: `${TW}\\gopath`, GOMODCACHE: `${TW}\\gopath\\pkg\\mod`, GOCACHE: `${TW}\\cache\\go-build`, GOENV: `${TW}\\go-env`, GOTOOLCHAIN: 'local', GOFLAGS: '-count=1', FORCE_COLOR: '1' });
  delete e.NO_COLOR;
  return e;
})();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);

/* ------------------------------------------------------------------ terminal output → HTML */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = (() => {
  const w = WORK.replace(/\//g, '\\');
  return [[w, SHOWN], [w.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')]].map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
})();
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, to), s);
const CLS = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tbl', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tbl', 95: 'tm', 96: 'tc', 97: 'tw2' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function toHtml(raw) {
  const text = shownPaths(raw).replace(/\r\n/g, '\n').replace(/\x1b\][^\x07]*\x07/g, '');
  let bold = false, fg = null;
  const lines = [''];
  const cls = () => [bold && 'tb', fg].filter(Boolean).join(' ');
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
      if (c === 0) { bold = false; fg = null; } else if (c === 1) bold = true; else if (c === 22) bold = false; else if (c === 39) fg = null; else if (CLS[c]) fg = CLS[c];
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
function run(cmd, args) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd: WORK, env: ENV, shell: true });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf }));
  });
}
/** a long-running command (the database, the app, the payment mock): its output kept while it runs */
async function server(cmd, args, ready, env = {}) {
  const p = spawn(cmd, args, { cwd: WORK, env: { ...ENV, ...env }, shell: true });
  const s = { p, buf: '' };
  p.stdout.on('data', (d) => (s.buf += d));
  p.stderr.on('data', (d) => (s.buf += d));
  for (let i = 0; i < 1200 && !ready.test(s.buf); i++) await wait(250);
  if (!ready.test(s.buf)) throw new Error(`${cmd} ${args.join(' ')} did not start:\n` + s.buf);
  await wait(600);
  return s;
}
function stop(s) { if (s) try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ } }
let dbs = null, dev = null, pay = null;
const mark = () => ({ dev: dev ? dev.buf.length : 0, pay: pay ? pay.buf.length : 0 });
const since = (at, s = 'dev') => (s === 'dev' ? dev.buf.slice(at.dev) : pay.buf.slice(at.pay));
const startApp = (hhmmss) => server('go', ['run', './cmd/server'], /起動しました/, { DEV_CLOCK: `${DAY}T${hhmmss}+09:00` });
async function clock(hhmmss) {
  const r = await fetch(`${BASE}/dev/clock`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ at: `${DAY}T${hhmmss}+09:00` }) });
  log('clock', hhmmss, (await r.json()).now);
}
function expect(key, r, ok, hhmm) {
  record(key, r.raw, hhmm, { code: r.code });
  if ((r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got code ${r.code}\n${r.raw.slice(-3000)}`);
}
const goTest = (...a) => run('go', ['test', ...a]);

/* ------------------------------------------------------------------ screens */
const PAGES = {}, CSS = {}, TITLES = {};
function clean(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<link\b[^>]*\brel="icon"[^>]*>/g, '')
    .replace(/(<img\b[^>]*\bsrc=")\/static\/icon\.svg"/g, '$1assets/app-icon.svg"')
    .replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/g, (tag) => tag.replace(/\bhref="\/static\/style\.css"/, 'href="app/style.css"'));
}
async function snap(page, key) {
  await wait(500);
  const r = await page.evaluate(async () => {
    document.querySelectorAll('input, textarea').forEach((i) => { if (i.tagName === 'TEXTAREA') i.textContent = i.value; else i.setAttribute('value', i.value); });
    document.querySelectorAll('select').forEach((s) => [...s.options].forEach((o) => (o.selected ? o.setAttribute('selected', '') : o.removeAttribute('selected'))));
    const link = document.querySelector('link[rel="stylesheet"][href="/static/style.css"]');
    const css = link ? await fetch('/static/style.css').then((x) => x.text()) : null;
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, title: document.title, url: location.href };
  });
  if (r.css) CSS['app/style.css'] = r.css;
  PAGES[key] = { pc: clean(r.html) };
  TITLES[key] = r.title;
  log('screen', key, r.url, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}

async function main() {
  // the finished project → the working folder at stage 0 (as first written); a new development database
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  fs.mkdirSync(path.join(WORK, 'data'), { recursive: true }); // pglite-server makes only the last folder
  ST.apply(0, WORK);

  /* ---- 1 the database server, the tables and the development data (21:33) */
  dbs = await server('npm', ['run', 'db'], /listening on/i);
  record('db1', dbs.buf, '21:33');
  expect('devdb1', await run('go', ['run', './cmd/devdb']), true, '21:34');

  /* ---- 2 holds: the tests pass, the load test oversells; the fix (21:41–21:56) */
  expect('testHold0', await goTest('./internal/ticket', '-run', 'TestHold', '-v'), true, '21:41');
  dev = await startApp('21:43:10');
  record('dev0', dev.buf, '21:43');
  await clock('21:45:20');
  let at = mark();
  expect('load0', await run('go', ['run', './cmd/loadtest', '-buyers', '1000']), false, '21:45');
  record('devLoad0', since(at), '21:45');
  stop(dev);
  ST.apply(1, WORK);
  expect('testHold1', await goTest('./internal/ticket', '-run', 'TestHold', '-v'), true, '21:53');
  dev = await startApp('21:54:05');
  record('dev1', dev.buf, '21:54');
  await clock('21:55:10');
  at = mark();
  expect('load1', await run('go', ['run', './cmd/loadtest', '-buyers', '1000']), true, '21:55');
  record('devLoad1', since(at), '21:55');

  /* ---- 3 the payment notification (22:08–22:15) */
  expect('testHook1', await goTest('./internal/ticket', '-run', 'TestWebhook', '-v'), false, '22:08');
  ST.apply(2, WORK);
  expect('testHook2', await goTest('./internal/ticket', '-run', 'TestWebhook', '-v'), true, '22:15');

  /* ---- 4 the expiry worker (22:27–22:34) */
  expect('testRel2', await goTest('./internal/ticket', '-run', 'TestRelease', '-v'), false, '22:27');
  ST.apply(3, WORK);
  expect('testRel3', await goTest('./internal/ticket', '-run', 'TestRelease', '-v'), true, '22:34');

  /* ---- 5 through the screens, the final load test with payments (22:44–22:57) */
  stop(dev);
  expect('devdb2', await run('go', ['run', './cmd/devdb']), true, '22:44');
  dev = await startApp('22:44:50');
  record('dev3', dev.buf, '22:44');
  pay = await server('go', ['run', './cmd/mockpay'], /サンプルペイ/);
  record('pay3', pay.buf, '22:45');

  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  try {
    const p = await browser.newPage();
    await p.setViewport({ width: 1920, height: 1000 });
    p.setDefaultTimeout(60000);
    await p.setCookie({ name: 'buyer', value: BUYER, url: BASE });

    await clock('22:46:10');
    at = mark();
    await p.goto(BASE + '/', { waitUntil: 'networkidle0' });
    await snap(p, 'buy0');
    await p.select('#class', '1');
    await p.select('#qty', '2');
    await snap(p, 'buy1');
    await p.click('#holdBtn');
    await p.waitForSelector('#hold:not([hidden]) .btn.pay');
    await wait(1200); // the countdown has ticked
    await snap(p, 'buy2');
    record('devBuy1', since(at), '22:46');

    await clock('22:47:25');
    at = mark();
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click('#hold .btn.pay')]);
    await snap(p, 'pay1');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click('#payBtn')]);
    await p.waitForSelector('.badge.ok', { timeout: 30000 }); // the page polls until the notification arrived
    await snap(p, 'buy3');
    record('devBuy2', since(at), '22:47');
    record('payBuy2', since(at, 'pay'), '22:47');

    await clock('22:48:40');
    await p.goto(BASE + '/', { waitUntil: 'networkidle0' });
    await snap(p, 'buy4');
    await p.select('#class', '2');
    await p.select('#qty', '3');
    await p.click('#holdBtn');
    await p.waitForSelector('#msg:not([hidden])');
    await snap(p, 'buy5');

    await clock('22:50:15');
    await p.goto(BASE + '/admin', { waitUntil: 'networkidle0' });
    await snap(p, 'adm1');

    await clock('22:51:30');
    at = mark();
    expect('loadPay', await run('go', ['run', './cmd/loadtest', '-buyers', '1000', '-pay']), true, '22:51');
    record('devLoadPay', since(at), '22:51');
    record('payLoadPay', since(at, 'pay'), '22:51');
    await p.goto(BASE + '/admin', { waitUntil: 'networkidle0' });
    await snap(p, 'adm2');
  } finally {
    await browser.close();
  }

  expect('testAll', await goTest('./...'), true, '22:55');
  stop(pay);
  stop(dev);
  stop(dbs);
  ST.apply(3, WORK);

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/sys-ticket-sales/capture-app.js from the real app (project/ run at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.buy0, favicon: null, titles: TITLES, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'screens', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(WORK, '..', 'capture-partial.json'), JSON.stringify({ RUNS, TITLES, pages: Object.keys(PAGES), dev: dev && dev.buf.slice(-6000), pay: pay && pay.buf.slice(-3000), db: dbs && dbs.buf.slice(-2000) }, null, 1)); } catch (x) { /* ignore */ }
  try { stop(pay); stop(dev); stop(dbs); ST.apply(3, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
