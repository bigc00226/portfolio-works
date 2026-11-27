/*
 * The REAL runs of the sys-franchise-report video (a self-developed demo project with fictional data): the API in
 * project/ (NestJS 12 + GraphQL code-first + pg; PostgreSQL = PGlite 0.6 served over the PostgreSQL protocol by
 * pglite-server; Vitest e2e tests against an in-memory PGlite) run in a working folder at each stage of the video
 * (stages.js). Every command's terminal output and every screen of the app in the video comes from these runs.
 *
 *   node tools/snapshots/sys-franchise-report/capture-app.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/sys-franchise-report/fc-report) holds the
 * project's own node_modules (npm install there; nothing is installed in the movie project). Ports 4750 (the app),
 * 4751 (the development database) and 4752 (the e2e tests' database) must be free.
 *
 * The app's clock (src/clock.ts) is set before each part through the app's development endpoint POST /dev/clock, so
 * the times the app writes (日報の更新・請求書の発行) match the video's clock. Two things are changed for the video:
 * the working folder's path → C:\dev\fc-report (the project path VS Code shows), and the date and time printed by
 * Nest's logger and Vitest ("Start at") → the video's day and clock (the runs happened on a later day).
 *
 * Writes public/videos/sys-franchise-report/js/runs.js (window.RUNS: each command's output as terminal HTML) and
 * public/videos/sys-franchise-report/js/site-snapshot.js (window.SITE_SNAPSHOT: the app's screens, DOM + CSS, scripts
 * removed).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/sys-franchise-report/fc-report');
const OUT = path.join(ROOT, 'public/videos/sys-franchise-report/js');
const BASE = 'http://localhost:4750';
const SHOWN = 'C:\\dev\\fc-report';
const DAY = '2026-11-03';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ENV = { ...process.env, FORCE_COLOR: '1' };
delete ENV.NO_COLOR;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);

/* ------------------------------------------------------------------ terminal output → HTML */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = (() => {
  const w = WORK.replace(/\//g, '\\');
  return [[w, SHOWN], [w.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')]].map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
})();
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, to), s);

/** the date and time the tools printed → the video's day and clock (hh:mm = the first one; later ones keep their distance) */
function retime(raw, hhmm) {
  if (!hhmm) return raw;
  const [H, M] = hhmm.split(':').map(Number);
  let first = null;
  const at = (h, m, s) => {
    const t = h * 3600 + m * 60 + s;
    if (first == null) first = t - (H * 3600 + M * 60 + s);
    const v = t - first;
    return [Math.floor(v / 3600) % 24, Math.floor(v / 60) % 60, v % 60];
  };
  const p2 = (n) => String(n).padStart(2, '0');
  // (?<!\d) rather than \b: an ANSI color code ("…\x1b[39m11/27/2026") sits right before the date
  return raw
    .replace(/(?<!\d)(\d{4})\/(\d{2})\/(\d{2}) (\d{1,2}):(\d{2}):(\d{2})(?!\d)/g, (all, y, mo, d, h, m, s) => {
      const [a, b, c] = at(+h, +m, +s);
      return `${DAY.replace(/-/g, '/')} ${a}:${p2(b)}:${p2(c)}`;
    })
    // Nest's logger ("11/27/2026, 10:28:21 PM") and tsc --watch ("[10:27:10 PM]")
    .replace(/(?<!\d)(?:(\d{2})\/(\d{2})\/(\d{4}), )?(\d{1,2}):(\d{2}):(\d{2}) (AM|PM)/g, (all, mo, d, y, h, m, s, ap) => {
      const [a, b, c] = at((+h % 12) + (ap === 'PM' ? 12 : 0), +m, +s);
      const t = `${a % 12 || 12}:${p2(b)}:${p2(c)} ${a < 12 ? 'AM' : 'PM'}`;
      return mo ? `${DAY.slice(5, 7)}/${DAY.slice(8, 10)}/${DAY.slice(0, 4)}, ${t}` : t;
    })
    .replace(/Start at {2}(\d{2}):(\d{2}):(\d{2})/g, (all, h, m, s) => {
      const [a, b, c] = at(+h, +m, +s);
      return `Start at  ${p2(a)}:${p2(b)}:${p2(c)}`;
    });
}

const CLS = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tbl', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tbl', 95: 'tm', 96: 'tc', 97: 'tw2' };
const BG = { 41: 'tbr', 42: 'tbg', 43: 'tby', 44: 'tbb', 46: 'tbc', 101: 'tbr', 102: 'tbg', 103: 'tby' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const CLEAR = /\x1bc|\x1b\[2J(?:\x1b\[3J)?(?:\x1b\[H)?|\x1b\[H\x1b\[2J/g;
/** raw output (ANSI colors) → lines of HTML with the kit's terminal classes (+ whether the screen was cleared) */
function toHtml(raw, hhmm) {
  let text = retime(shownPaths(raw), hhmm).replace(/\r\n/g, '\n').replace(/\x1b\][^\x07]*\x07/g, '');
  let clear = false;
  const parts = text.split(CLEAR);
  if (parts.length > 1) { clear = true; text = parts[parts.length - 1]; }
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
  while (lines.length && lines[0] === '' && clear) lines.shift();
  return { lines, clear };
}
const RUNS = {};
const record = (key, raw, hhmm, extra = {}) => {
  const { lines, clear } = toHtml(raw, hhmm);
  RUNS[key] = { html: lines, ...(clear ? { clear } : {}), at: hhmm, ...extra };
  log(key, `${lines.length} lines`, extra.code != null ? `code ${extra.code}` : '');
};

/* ------------------------------------------------------------------ commands */
function npm(script, args = []) {
  return new Promise((resolve) => {
    const p = spawn('npm', ['run', script, ...(args.length ? ['--', ...args] : [])], { cwd: WORK, env: ENV, shell: true });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf }));
  });
}
/** a long-running npm script (the database server, the dev server): its output kept while it runs */
async function server(script, ready) {
  const p = spawn('npm', ['run', script], { cwd: WORK, env: ENV, shell: true });
  const s = { p, buf: '' };
  p.stdout.on('data', (d) => (s.buf += d));
  p.stderr.on('data', (d) => (s.buf += d));
  for (let i = 0; i < 1200 && !ready.test(s.buf); i++) await wait(250);
  if (!ready.test(s.buf)) throw new Error(`npm run ${script} did not start:\n` + s.buf);
  await wait(800);
  return s;
}
function stop(s) { try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ } }
let dbs = null, dev = null;
const STARTED = /Nest application successfully started/g;
const mark = () => ({ dev: dev ? dev.buf.length : 0, db: dbs ? dbs.buf.length : 0 });
const since = (at, s = 'dev') => (s === 'dev' ? dev.buf.slice(at.dev) : dbs.buf.slice(at.db));
/** after a change to the sources: nest start --watch compiles again and restarts the app */
async function restarted(at) {
  for (let i = 0; i < 1200; i++) {
    if ((since(at).match(STARTED) || []).length) { await wait(1500); return; }
    await wait(250);
  }
  throw new Error('the dev server did not restart:\n' + since(at));
}
/** the app's clock (src/clock.ts) set to the video's time */
async function clock(hhmm) {
  const r = await fetch(`${BASE}/dev/clock`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ at: `${DAY}T${hhmm}:00+09:00` }) });
  log('clock', hhmm, (await r.json()).now);
}
async function expectCode(key, r, ok, hhmm, extra = {}) {
  record(key, r.raw, hhmm, { code: r.code, ...extra });
  if ((r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got code ${r.code}\n${r.raw.slice(-3000)}`);
}

/* ------------------------------------------------------------------ screens */
const PAGES = {}, CSS = {}, TITLES = {};
function clean(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<link\b[^>]*\brel="icon"[^>]*>/g, '')
    .replace(/(<img\b[^>]*\bsrc=")\/icon\.svg"/g, '$1assets/app-icon.svg"')
    .replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/g, (tag) => tag.replace(/\bhref="\/style\.css"/, 'href="app/style.css"'));
}
async function snap(page, key) {
  await wait(400);
  const r = await page.evaluate(async () => {
    document.querySelectorAll('input, textarea').forEach((i) => { if (i.tagName === 'TEXTAREA') i.textContent = i.value; else i.setAttribute('value', i.value); });
    document.querySelectorAll('select').forEach((s) => [...s.options].forEach((o) => (o.selected ? o.setAttribute('selected', '') : o.removeAttribute('selected'))));
    const css = await fetch('/style.css').then((x) => x.text());
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, title: document.title, url: location.pathname + location.hash };
  });
  CSS['app/style.css'] = r.css;
  PAGES[key] = { pc: clean(r.html) };
  TITLES[key] = r.title;
  log('screen', key, r.url, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}
/** the user switched through the page's own form (開発用ユーザー); the page reloads */
async function switchUser(p, id, ready) {
  await p.select('#devUser', id);
  await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click('#devSwitch')]);
  await p.waitForSelector(ready);
  await wait(600);
}
const rendered = (p, sel) => p.waitForSelector(sel).then(() => wait(500));
async function typeIn(p, sel, text) {
  await p.click(sel, { clickCount: 3 });
  await p.keyboard.press('Backspace');
  await p.type(sel, text, { delay: 20 });
}

async function main() {
  // the finished project → the working folder at stage 0 (as first written); a new database
  for (const d of ['dist', 'data']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
  fs.rmSync(path.join(WORK, 'schema.gql'), { force: true });
  fs.mkdirSync(path.join(WORK, 'data'), { recursive: true }); // pglite-server makes only the last folder
  ST.apply(0, WORK);

  /* ---- 1 the database server, the tables and the development data (16:52) */
  dbs = await server('db', /listening on/i);
  record('db1', dbs.buf, '16:52');
  let r = await npm('db:reset');
  await expectCode('dbReset', r, true, '16:53');

  /* ---- 2 the API: the dev server, the tenant test fails (RLS skipped), who the app is, the app role */
  let at = mark();
  dev = await server('start:dev', /Nest application successfully started/);
  record('dev1', dev.buf, '17:12');
  RUNS.schemaGql = fs.readFileSync(path.join(WORK, 'schema.gql'), 'utf8');
  r = await npm('test:e2e', ['tenant']);
  await expectCode('e2eTenant1', r, false, '17:14');
  r = await npm('sql', ['"SELECT current_user, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user"']);
  await expectCode('sqlWho', r, true, '17:16');

  at = mark();
  ST.apply(1, WORK);
  await restarted(at);
  record('devS1', since(at), '17:22');
  r = await npm('db:migrate');
  await expectCode('migrate2', r, true, '17:23');
  r = await npm('test:e2e', ['tenant']);
  await expectCode('e2eTenant2', r, true, '17:24');

  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  try {
    const p = await browser.newPage();
    await p.setViewport({ width: 1920, height: 1000 });
    p.setDefaultTimeout(150000);
    p.setDefaultNavigationTimeout(240000);

    /* ---- 3 the 本部's monthly list: SQL per store (N+1), then DataLoader (17:40–17:57) */
    await clock('17:40');
    at = mark();
    await p.goto(BASE + '/', { waitUntil: 'networkidle0' });
    await rendered(p, '#main .grid tbody tr');
    await snap(p, 'hq1');
    record('devHq1', since(at), '17:40');
    r = await npm('test:e2e', ['monthly']);
    await expectCode('e2eMonthly1', r, false, '17:42');

    at = mark();
    ST.apply(2, WORK);
    await restarted(at);
    record('devS2', since(at), '17:53');
    r = await npm('test:e2e', ['monthly']);
    await expectCode('e2eMonthly2', r, true, '17:54');
    await clock('17:56');
    at = mark();
    await p.reload({ waitUntil: 'networkidle0' });
    await rendered(p, '#main .grid tbody tr');
    await snap(p, 'hq2');
    record('devHq2', since(at), '17:56');

    /* ---- 4 royalty (unit tests), the close: an edit after the close goes through, then the trigger (18:10–18:27) */
    r = await npm('test');
    await expectCode('unit1', r, true, '18:13');
    r = await npm('test:e2e', ['close']);
    await expectCode('e2eClose1', r, false, '18:15');
    at = mark();
    ST.apply(3, WORK);
    await restarted(at);
    record('devS3', since(at), '18:23');
    r = await npm('db:migrate');
    await expectCode('migrate3', r, true, '18:24');
    r = await npm('test:e2e', ['close']);
    await expectCode('e2eClose2', r, true, '18:25');

    /* ---- 5 through the screens (18:40–18:52) */
    await clock('18:41');
    at = mark();
    await switchUser(p, 'nakamura', '#form');
    await snap(p, 'mgr0');
    await typeIn(p, '#date', '2026-11-03');
    await typeIn(p, '#sales', '128450');
    await typeIn(p, '#customers', '151');
    await typeIn(p, '#note', '祝日（文化の日）');
    await snap(p, 'mgr1');
    await p.click('#submit');
    await rendered(p, '.msg');
    await snap(p, 'mgr2');
    record('devMgr', since(at), '18:41');

    await clock('18:44');
    at = mark();
    await switchUser(p, 'aoki', '#main .grid tbody tr');
    await snap(p, 'own1');
    await p.click('a[data-view="invoices"]');
    await rendered(p, '.empty, .inv');
    await snap(p, 'own2');
    record('devOwn', since(at), '18:44');

    await clock('18:46');
    at = mark();
    await switchUser(p, 'mori', '#main .grid tbody tr');
    await snap(p, 'hq3');
    await p.click('#close');
    await rendered(p, '#confirmBox');
    await snap(p, 'hq4');
    await clock('18:47');
    await p.click('#doClose');
    await rendered(p, '.msg');
    await snap(p, 'hq5');
    await p.click('a[data-view="invoices"]');
    await rendered(p, '.inv');
    await snap(p, 'inv1');
    record('devHq3', since(at), '18:46');

    await clock('18:50');
    at = mark();
    await switchUser(p, 'nakamura', '#form');
    await p.select('#rmonth', '2026-10');
    await rendered(p, 'tr[data-date="2026-10-31"]');
    await snap(p, 'mgr3');
    await p.click('tr[data-date="2026-10-31"] a.edit');
    await p.waitForFunction(() => document.querySelector('#date').value === '2026-10-31');
    await wait(400);
    await snap(p, 'mgr4');
    await typeIn(p, '#sales', '139800');
    await snap(p, 'mgr5');
    await p.click('#submit');
    await rendered(p, '.msg.err');
    await snap(p, 'mgr6');
    record('devMgr2', since(at), '18:50');
  } finally {
    await browser.close();
  }

  r = await npm('test:e2e');
  await expectCode('e2eAll', r, true, '18:52');

  stop(dev);
  stop(dbs);
  ST.apply(3, WORK);

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/sys-franchise-report/capture-app.js from the real app (project/ run at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.hq1, favicon: null, titles: TITLES, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'screens', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(WORK, '..', 'capture-partial.json'), JSON.stringify({ RUNS, TITLES, pages: Object.keys(PAGES), dev: dev && dev.buf.slice(-6000), db: dbs && dbs.buf.slice(-2000) }, null, 1)); } catch (x) { /* ignore */ }
  try { if (dev) stop(dev); if (dbs) stop(dbs); ST.apply(3, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
