/*
 * The REAL runs of the sys-salon-booking video (a self-developed demo project with fictional data): the app in
 * project/ (Next.js 16.4 + pg, PostgreSQL = PGlite 0.6 served over the PostgreSQL protocol by pglite-server) run in a
 * working folder at each stage of the video (stages.js). Every command's terminal output and every app screen in the
 * video comes from these runs.
 *
 *   node tools/snapshots/sys-salon-booking/capture-app.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/sys-salon-booking/salon-booking) holds the
 * project's dependencies: pg, PGlite and pglite-socket installed there (pure JavaScript / WebAssembly); next / react
 * resolved through a junction to the movie project's node_modules (nothing is installed in the movie project).
 * Ports 3000 and 5432 must be free.
 *
 * Writes public/videos/sys-salon-booking/js/runs.js (window.RUNS: each command's output as terminal HTML) and
 * public/videos/sys-salon-booking/js/site-snapshot.js (window.SITE_SNAPSHOT: the app's screens, DOM + CSS, scripts
 * removed). Changed for the video: the working folder's path → C:\dev\salon-booking (the project path VS Code shows);
 * the Network address `next dev` prints is wrapped in .pii (blurred).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/sys-salon-booking/salon-booking');
const OUT = path.join(ROOT, 'public/videos/sys-salon-booking/js');
const BASE = 'http://localhost:3000';
const SHOWN = 'C:\\dev\\salon-booking';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ENV = { ...process.env, FORCE_COLOR: '1' };
delete ENV.NO_COLOR;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);

/* ------------------------------------------------------------------ terminal output → HTML */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = (() => {
  const w = WORK.replace(/\//g, '\\');
  const nm = [path.join(path.dirname(WORK), '_deps', 'node_modules'), path.join(path.dirname(WORK), 'node_modules'), path.join(ROOT, 'node_modules')].map((p) => p.replace(/\//g, '\\'));
  const pairs = [[w, SHOWN], ...nm.map((p) => [p, SHOWN + '\\node_modules'])];
  return pairs.flatMap(([a, b]) => [[a, b], [a.replace(/\\/g, '/'), b.replace(/\\/g, '/')]]).map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
})();
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, to), s);
const CLS = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tbl', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tbl', 95: 'tm', 96: 'tc', 97: 'tw2' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** raw output (ANSI colors) → lines of HTML with the kit's terminal classes */
function toHtml(raw) {
  const text = shownPaths(raw).replace(/\r\n/g, '\n').replace(/\x1b\][^\x07]*\x07/g, '');
  let bold = false, dim = false, fg = null;
  const lines = [''];
  const cls = () => [bold && 'tb', dim && 'tdim', fg].filter(Boolean).join(' ');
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
      if (c === 0) { bold = dim = false; fg = null; } else if (c === 1) bold = true; else if (c === 2) dim = true; else if (c === 22) bold = dim = false; else if (c === 39) fg = null; else if (CLS[c]) fg = CLS[c];
    }
  }
  put(text.slice(last));
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  // the machine's own network address (next dev's "Network:" line): blurred
  return lines.map((l) => l.replace(/\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})(:\d+)?/g, (all, ip, port) => (ip.startsWith('127.') ? all : `<span class="pii">${ip}</span>${port || ''}`)));
}
const RUNS = {};
const record = (key, raw, extra = {}) => { RUNS[key] = { html: toHtml(raw), ...extra }; log(key, `${RUNS[key].html.length} lines`); };

/* ------------------------------------------------------------------ commands */
function npm(script) {
  return new Promise((resolve) => {
    const p = spawn('npm', ['run', script], { cwd: WORK, env: ENV, shell: true });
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
  for (let i = 0; i < 240 && !ready.test(s.buf); i++) await wait(250);
  if (!ready.test(s.buf)) throw new Error(`npm run ${script} did not start:\n` + s.buf);
  await wait(600);
  return s;
}
function stop(s) { try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ } }
let dbs = null, dev = null;
const DB_READY = /listening on/, DEV_READY = /Ready in/;
const mark = () => ({ dev: dev ? dev.buf.length : 0, db: dbs ? dbs.buf.length : 0 });
const since = (at, s = 'dev') => (s === 'dev' ? dev.buf.slice(at.dev) : dbs.buf.slice(at.db));

/* ------------------------------------------------------------------ screens */
const PAGES = {}, CSS = {}, TITLES = {};
function clean(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<link\b[^>]*\b(?:rel="(?:preload|modulepreload)"|as="script")[^>]*>/g, '')
    .replace(/<nextjs-portal\b[\s\S]*?<\/nextjs-portal>/g, '')
    .replace(/<next-route-announcer\b[\s\S]*?<\/next-route-announcer>/g, '')
    .replace(/<link\b[^>]*\brel="icon"[^>]*>/g, '')
    // the dev overlay's own font (next dev), not the app's
    .replace(/<style>@font-face\{font-family:'__nextjs-[\s\S]*?<\/style>/g, '')
    .replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/g, (tag) => tag.replace(/\bhref="(\/_next\/[^"?]+)(?:\?[^"]*)?"/, 'href="app$1"'));
}
/** goto (or reload) and wait until the page stays put: next dev reloads a page once after its first compile */
async function load(p, url) {
  let navs = 0;
  const onNav = (f) => { if (f === p.mainFrame()) navs++; };
  p.on('framenavigated', onNav);
  if (url) await p.goto(url, { waitUntil: 'networkidle0' }); else await p.reload({ waitUntil: 'networkidle0' });
  for (let i = 0; i < 8; i++) {
    const n = navs;
    await wait(2500);
    if (navs === n) break;
    await p.waitForNetworkIdle({ idleTime: 500 }).catch(() => null);
  }
  p.off('framenavigated', onNav);
}
async function snap(page, key) {
  await wait(250);
  const r = await page.evaluate(async () => {
    document.querySelectorAll('input, textarea').forEach((i) => i.setAttribute('value', i.value));
    const css = {};
    for (const l of document.querySelectorAll('link[rel="stylesheet"]')) {
      const h = l.getAttribute('href');
      if (/^\/_next\//.test(h)) css[h] = await fetch(h).then((x) => x.text());
    }
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, title: document.title };
  });
  for (const [h, t] of Object.entries(r.css)) CSS['app' + h.replace(/\?.*$/, '')] = t;
  PAGES[key] = { pc: clean(r.html) };
  TITLES[key] = r.title;
  log('screen', key, r.title, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}

async function main() {
  // the finished project → the working folder at stage 0 (as first written); a new database
  fs.rmSync(path.join(WORK, '.next'), { recursive: true, force: true });
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  fs.mkdirSync(path.join(WORK, 'data'), { recursive: true });
  ST.apply(0, WORK);

  /* ---- 1 the database server, the tables and the development data */
  dbs = await server('db', DB_READY);
  record('db1', dbs.buf);
  let at = mark();
  let r = await npm('db:reset');
  record('dbReset', r.raw, { code: r.code });
  await wait(300);
  record('dbLog1', since(at, 'db'));

  /* ---- 2 the slot calculation: the unit test fails, then passes */
  r = await npm('test');
  record('test1', r.raw, { code: r.code });
  ST.apply(1, WORK);
  r = await npm('test');
  record('test2', r.raw, { code: r.code });

  /* ---- the dev server, the availability API */
  dev = await server('dev', DEV_READY);
  record('dev1', dev.buf);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  const newPage = async () => { const p = await browser.newPage(); await p.setViewport({ width: 1920, height: 1000 }); return p; };
  try {
    at = mark();
    const pg = await newPage();
    const api = '/api/availability?date=2026-11-05&menu=color&stylist=misaki';
    await load(pg, BASE + api);
    RUNS.api = { url: api, body: await pg.evaluate(() => document.body.innerText) };
    await wait(400);
    record('devApi', since(at));
    await pg.close();

    /* ---- 3 the booking screen (stage 1: the API as first written) */
    at = mark();
    const c = await newPage();
    await load(c, BASE + '/book');
    await snap(c, 'book0');
    await c.click('.bk-menu[data-id="color"]'); await snap(c, 'book1');
    await c.click('.bk-stylist[data-id="misaki"]'); await snap(c, 'book2');
    await c.click('.bk-day[data-date="2026-11-05"]'); await c.waitForSelector('.bk-slot'); await snap(c, 'book3');
    await c.click('.bk-slot[data-start="15:00"]'); await snap(c, 'book4');
    await c.type('#name', '佐々木 遥'); await c.type('#phone', '090-0000-5678'); await snap(c, 'book5');
    await c.click('#toConfirm'); await c.waitForSelector('#submit'); await snap(c, 'book6');
    await c.click('#submit'); await c.waitForSelector('.bk-done'); await snap(c, 'book7');
    await wait(400);
    record('devBook', since(at));
    await c.close();

    /* ---- 4 the staff screen: UTC (mistake 2), then Japan time */
    at = mark();
    const s = await newPage();
    await load(s, BASE + '/staff?date=2026-11-05');
    await snap(s, 'staffUtc');
    await wait(300);
    record('devStaff1', since(at));
    ST.apply(2, WORK);
    await wait(1500);
    at = mark();
    await load(s);
    await snap(s, 'staff');
    await wait(400);
    record('devStaff2', since(at));

    /* ---- 5 five bookings at once: double-booked (mistake 3)
       A race: whether two requests pass the slot check before either inserts depends on timing (on this machine it
       happens on most runs of a server that was idle, seldom on one that is busy). The run is repeated until it shows,
       as a developer would re-run a flaky test; the number of runs is kept (RUNS.race1.tries) for the notes. */
    await wait(12000);
    let tries = 0;
    do {
      if (tries) await wait(12000);
      tries++;
      at = mark();
      r = await npm('test:race');
    } while (r.code === 0 && tries < 8);
    record('race1', r.raw, { code: r.code, tries });
    if (r.code === 0) throw new Error('the race did not show in 8 runs');
    await wait(300);
    record('devRace1', since(at));

    // the fix: the exclusion constraint (002), 23P01 → 409, btree_gist loaded by the database server (restarted)
    ST.apply(3, WORK);
    await wait(2500);
    stop(dbs);
    await wait(1500);
    at = mark();
    dbs = await server('db', DB_READY);
    record('db2', dbs.buf);
    r = await npm('db:migrate');
    record('migrate', r.raw, { code: r.code });
    r = await npm('test:race');
    record('race2', r.raw, { code: r.code });
    await wait(300);
    record('devRace2', since(at));
    record('dbLog2', since({ db: 0 }, 'db'));
    // the fix holds on every run (also on an idle server): checked, not shown
    const checks = [];
    for (let i = 0; i < 4; i++) { await wait(i % 2 ? 1500 : 12000); checks.push((await npm('test:race')).code); }
    RUNS.race2.checks = checks;
    if (r.code !== 0 || checks.some((c) => c !== 0)) throw new Error('the fixed race test failed: ' + JSON.stringify([r.code, ...checks]));

    /* ---- 6 two customers on the same slot, through the screens */
    at = mark();
    // both pages open first: next dev reloads every open page when another page is first loaded (its HMR), so the
    // flows start once both have stopped reloading
    const b = await newPage(), a = await newPage();
    let navs = 0;
    const count = (p) => (f) => { if (f === p.mainFrame()) navs++; };
    b.on('framenavigated', count(b)); a.on('framenavigated', count(a)); s.on('framenavigated', count(s));
    await b.goto(BASE + '/book', { waitUntil: 'networkidle0' });
    await a.goto(BASE + '/book', { waitUntil: 'networkidle0' });
    for (let i = 0, n = -1; i < 10 && n !== navs; i++) { n = navs; await wait(3500); }
    const pick = async (p, menu, stylist, date) => {
      await p.click(`.bk-menu[data-id="${menu}"]`);
      await p.click(`.bk-stylist[data-id="${stylist}"]`);
      await p.click(`.bk-day[data-date="${date}"]`);
      await p.waitForSelector('.bk-slot');
    };
    // (headless Chrome pauses a tab in the background: each page is brought to the front before it is used)
    await b.bringToFront();
    await pick(b, 'cut', 'ryo', '2026-11-07');
    await snap(b, 'fB1');
    await b.click('.bk-slot[data-start="13:00"]');
    await b.type('#name', '伊藤 蒼'); await b.type('#phone', '090-0000-2468');
    await snap(b, 'fB2');
    await b.click('#toConfirm'); await b.waitForSelector('#submit'); await snap(b, 'fB3');
    await a.bringToFront();
    await pick(a, 'cut', 'ryo', '2026-11-07');
    await snap(a, 'fA1');
    await a.click('.bk-slot[data-start="13:00"]');
    await a.type('#name', '森 さくら'); await a.type('#phone', '090-0000-1357');
    await snap(a, 'fA2');
    await a.click('#toConfirm'); await a.waitForSelector('#submit'); await snap(a, 'fA3');
    await a.click('#submit'); await a.waitForSelector('.bk-done'); await snap(a, 'fA4');
    await b.bringToFront();
    await b.click('#submit'); await b.waitForSelector('.bk-error'); await b.waitForSelector('.bk-slot'); await snap(b, 'fB4');
    await b.click('.bk-slot[data-start="15:00"]'); await snap(b, 'fB5');
    await b.click('#toConfirm'); await b.waitForSelector('#submit'); await snap(b, 'fB6');
    await b.click('#submit'); await b.waitForSelector('.bk-done'); await snap(b, 'fB7');
    await s.bringToFront();
    await load(s, BASE + '/staff?date=2026-11-07');
    await snap(s, 'staff07');
    await wait(400);
    record('devFinal', since(at));
  } finally {
    await browser.close();
    if (dev) stop(dev);
    if (dbs) stop(dbs);
    ST.apply(3, WORK);
  }

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/sys-salon-booking/capture-app.js from the real app (project/ run at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.book0, favicon: null, titles: TITLES, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'screens', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(WORK, '..', 'capture-partial.json'), JSON.stringify({ RUNS, TITLES, pages: Object.keys(PAGES) }, null, 1)); } catch (x) { /* ignore */ }
  try { if (dev) stop(dev); if (dbs) stop(dbs); ST.apply(3, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
