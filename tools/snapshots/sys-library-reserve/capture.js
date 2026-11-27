/*
 * The REAL runs of the sys-library-reserve video (a self-developed demo project with fictional data): the Django
 * project in project/ (Django 6.1 + psycopg 3; PostgreSQL = PGlite served over the PostgreSQL protocol by pglite-server)
 * run in a working folder at each stage of the video (stages.js). Every command's terminal output and every screen of
 * the app in the video comes from these runs.
 *
 *   node tools/snapshots/sys-library-reserve/capture.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/sys-library-reserve/library-reserve) holds
 * the project's own .venv (uv venv + uv pip install -r requirements.txt, Python 3.12 from movie-work/toolchains) and
 * node_modules (npm install: PGlite + pglite-server). Nothing is installed in the movie project. Ports 4710 (runserver),
 * 4711 (the development database) and 4712 (the tests' database, started by config/test_runner.py) must be free.
 *
 * The app's "today" is pinned to the video's day with APP_TODAY=2026-11-04 (library/clock.py). Changed for the video:
 * the working folder's path → C:\dev\library-reserve (the project path VS Code shows), and the clock printed by
 * runserver (its start line and the request log) → the video's day and clock (the runs happened on a later day).
 * Django commands run with --force-color (the colours Django prints in VS Code's terminal; the command shown in the
 * video is without the flag).
 *
 * Writes public/videos/sys-library-reserve/js/runs.js (window.RUNS) and js/site-snapshot.js (window.SITE_SNAPSHOT: the
 * app's screens, DOM + CSS, scripts removed; Django admin's images copied to public/videos/sys-library-reserve/app/),
 * and copies the migration that makemigrations generated into project/library/migrations/.
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/sys-library-reserve/library-reserve');
const VIDEO = path.join(ROOT, 'public/videos/sys-library-reserve');
const OUT = path.join(VIDEO, 'js');
const STAFF = 'http://localhost:4710', PATRON = 'http://127.0.0.1:4710';
const SHOWN = 'C:\\dev\\library-reserve';
const DAY = '2026-11-04';
const PY = path.join(WORK, '.venv', 'Scripts', 'python.exe');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ENV = { ...process.env, APP_TODAY: DAY, PYTHONUNBUFFERED: '1', PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);

/* ------------------------------------------------------------------ terminal output → HTML */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = (() => {
  const w = WORK.replace(/\//g, '\\');
  return [[w, SHOWN], [w.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')]].map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
})();
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, to), s);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** the clock runserver printed → the video's day and clock (hh:mm = the first one; later ones keep their distance) */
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
  const [y, mo, d] = DAY.split('-').map(Number);
  return raw
    .replace(/\[(\d{2})\/([A-Z][a-z]{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})\]/g, (all, dd, mon, yy, h, m, s) => {
      const [a, b, c] = at(+h, +m, +s);
      return `[${p2(d)}/${MONTHS[mo - 1]}/${y} ${p2(a)}:${p2(b)}:${p2(c)}]`;
    })
    .replace(new RegExp(`(${MONTHS_LONG.join('|')}) (\\d{2}), (\\d{4}) - (\\d{2}):(\\d{2}):(\\d{2})`, 'g'), (all, mon, dd, yy, h, m, s) => {
      const [a, b, c] = at(+h, +m, +s);
      return `${MONTHS_LONG[mo - 1]} ${p2(d)}, ${y} - ${p2(a)}:${p2(b)}:${p2(c)}`;
    });
}

const CLS = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tbl', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tbl', 95: 'tm', 96: 'tc', 97: 'tw2' };
const BG = { 41: 'tbr', 42: 'tbg', 43: 'tby', 44: 'tbb', 46: 'tbc', 101: 'tbr', 102: 'tbg', 103: 'tby' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** raw output (ANSI colours) → lines of HTML with the kit's terminal classes */
function toHtml(raw, hhmm) {
  // Django writes os.linesep ("\r\n") to a text stream on Windows → "\r\r\n"
  const text = retime(shownPaths(raw), hhmm).replace(/\r+\n/g, '\n').replace(/\x1b\][^\x07]*\x07/g, '');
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
  RUNS[key] = { html: toHtml(raw, hhmm), at: hhmm, ...extra };
  log(key, `${RUNS[key].html.length} lines`, extra.code != null ? `code ${extra.code}` : '');
};

/* ------------------------------------------------------------------ commands */
function proc(cmd, args) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd: WORK, env: ENV });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf }));
  });
}
/** python manage.py <cmd> … (with --force-color: the colours of VS Code's terminal) */
const manage = (cmd, ...args) => proc(PY, ['manage.py', cmd, ...args, '--force-color']);
const python = (...args) => proc(PY, args);
async function expectCode(key, r, ok, hhmm, extra = {}) {
  record(key, r.raw, hhmm, { code: r.code, ...extra });
  if ((r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got code ${r.code}\n${r.raw.slice(-3000)}`);
}
/** a long-running process (the database server, the dev server): its output kept while it runs */
async function server(cmd, args, ready, o = {}) {
  const p = spawn(cmd, args, { cwd: WORK, env: ENV, shell: !!o.shell });
  const s = { p, buf: '' };
  p.stdout.on('data', (d) => (s.buf += d));
  p.stderr.on('data', (d) => (s.buf += d));
  for (let i = 0; i < 600 && !ready.test(s.buf); i++) await wait(250);
  if (!ready.test(s.buf)) throw new Error(`${args.join(' ')} did not start:\n` + s.buf);
  await wait(800);
  return s;
}
function stop(s) { try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ } }
let db = null, dev = null;
const mark = () => (dev ? dev.buf.length : 0);
const since = (at) => dev.buf.slice(at);
/** after a change to the sources: runserver's autoreloader restarts the app */
async function reloaded(at) {
  for (let i = 0; i < 400; i++) {
    if (/Quit the server with/.test(since(at))) { await wait(1200); return; }
    await wait(250);
  }
  throw new Error('runserver did not reload:\n' + since(at));
}

/* ------------------------------------------------------------------ screens */
const PAGES = {}, CSS = {}, TITLES = {}, URLS = {};
const ASSET_DONE = new Set();
/** a static file of the app, read from disk (not fetched: the dev server's log keeps only the browser's requests) */
const STATIC_DIRS = [path.join(WORK, 'library', 'static'), path.join(WORK, '.venv', 'Lib', 'site-packages', 'django', 'contrib', 'admin', 'static')];
function staticFile(pathname) {
  const rel = decodeURIComponent(pathname.replace(/^\/static\//, ''));
  for (const d of STATIC_DIRS) { const f = path.join(d, ...rel.split('/')); if (fs.existsSync(f)) return f; }
  throw new Error('static file not found: ' + pathname);
}
async function asset(base, pathname) {
  if (ASSET_DONE.has(pathname)) return;
  ASSET_DONE.add(pathname);
  const dest = path.join(VIDEO, 'app', ...pathname.split('/').filter(Boolean));
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(staticFile(pathname), dest);
}
/** a stylesheet: url(…) pointing at local copies under app/ (the page's <base> is the video folder) */
async function sheet(base, href, text) {
  const urls = [...text.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)].map((m) => m[2]).filter((u) => !/^(data:|#)/.test(u));
  const map = {};
  for (const u of urls) {
    const p = new URL(u, base + href).pathname;
    await asset(base, p);
    map[u] = 'app' + p;
  }
  return text.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (all, q, u) => (map[u] ? `url("${map[u]}")` : all));
}
function clean(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/(<input\b[^>]*\bname="csrfmiddlewaretoken"[^>]*\bvalue=")[^"]*"/g, '$1"')
    .replace(/<link\b[^>]*\brel="icon"[^>]*>/g, '')
    .replace(/(\s(?:href|src)=")\/static\//g, '$1app/static/')
    .replace(/<html([^>]*)\sdata-theme="[^"]*"/, '<html$1')
    .replace(/<html\b/, '<html data-theme="light"');
}
async function snap(page, key, base) {
  await wait(350);
  const r = await page.evaluate(async () => {
    document.querySelectorAll('input, textarea').forEach((i) => {
      if (i.tagName === 'TEXTAREA') i.textContent = i.value;
      else if (i.type !== 'password' && i.type !== 'hidden') i.setAttribute('value', i.value);
    });
    document.querySelectorAll('select').forEach((s) => [...s.options].forEach((o) => (o.selected ? o.setAttribute('selected', '') : o.removeAttribute('selected'))));
    const css = [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href'));
    const imgs = [...document.querySelectorAll('img[src^="/static/"]')].map((i) => i.getAttribute('src'));
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, imgs, title: document.title, url: location.pathname + location.search };
  });
  for (const href of r.css) {
    const k = 'app' + href;
    if (!CSS[k]) CSS[k] = await sheet(base, href, fs.readFileSync(staticFile(href), 'utf8'));
  }
  for (const src of r.imgs) await asset(base, src);
  PAGES[key] = { pc: clean(r.html) };
  TITLES[key] = r.title;
  URLS[key] = r.url;
  log('screen', key, r.url, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}
async function go(page, url) { await page.goto(url, { waitUntil: 'networkidle0' }); await wait(300); }
async function clickNav(page, sel) { await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click(sel)]); await wait(300); }
async function typeIn(page, sel, text) {
  await page.click(sel, { clickCount: 3 });
  await page.keyboard.press('Backspace');
  if (text) await page.type(sel, text, { delay: 15 });
}

/** the race script, run again until the double allocation shows (the runs where it did not are left out; see the docs) */
async function raceUntil(want, max = 6) {
  for (let i = 1; i <= max; i++) {
    const at = mark();
    const r = await python('scripts/race_returns.py');
    if (r.code !== 0) throw new Error('race: ' + r.raw);
    if (want.test(r.raw)) return { r, tries: i, at };
    log('race try', i, 'did not show', want, '→ reseed and again');
    const s = await manage('seed');
    if (s.code !== 0) throw new Error('seed: ' + s.raw);
  }
  throw new Error('race: never showed ' + want);
}

async function main() {
  // the finished project → the working folder at stage 0 (as first written); no migration yet; a new database
  ST.apply(0, WORK);
  fs.rmSync(path.join(WORK, ST.GENERATED[0]), { force: true });
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  fs.mkdirSync(path.join(WORK, 'data'), { recursive: true }); // pglite-server makes only the last folder
  fs.rmSync(path.join(VIDEO, 'app'), { recursive: true, force: true });

  /* ---- 1 the database server, the migration, the tables and the development data (10:24–10:29) */
  db = await server('npm', ['run', 'db'], /listening on/i, { shell: true });
  record('db1', db.buf, '10:24');
  let r = await manage('makemigrations', 'library');
  await expectCode('makemig', r, true, '10:26');
  const mig = fs.readFileSync(path.join(WORK, ST.GENERATED[0]), 'utf8');
  fs.writeFileSync(path.join(ST.PROJECT, ST.GENERATED[0]), mig);
  r = await manage('migrate');
  await expectCode('migrate', r, true, '10:27');
  r = await manage('seed');
  await expectCode('seed1', r, true, '10:28');

  /* ---- 2 the queue: the head taken by id (受付番号) → fixed (10:52–10:57) */
  r = await manage('test', 'library.tests.test_returns');
  await expectCode('tReturns1', r, false, '10:52');
  ST.apply(1, WORK);
  r = await manage('test', 'library.tests.test_returns');
  await expectCode('tReturns2', r, true, '10:57');

  /* ---- 3 the hold deadline: calendar days → open days; the daily job (11:12–11:25) */
  r = await manage('test', 'library.tests.test_holds');
  await expectCode('tHolds1', r, false, '11:12');
  ST.apply(2, WORK);
  r = await manage('test', 'library.tests.test_holds');
  await expectCode('tHolds2', r, true, '11:21');
  r = await manage('daily');
  await expectCode('daily1', r, true, '11:24');

  /* ---- 4 two returns at the same moment: the dev server, the race, the admin, the fix (11:43–12:08) */
  dev = await server(PY, ['manage.py', 'runserver', '4710', '--force-color'], /Quit the server with/);
  record('dev1', dev.buf, '11:43');
  let at = mark();
  const race1 = await raceUntil(/二重の割り当て/);
  record('race1', race1.r.raw, '11:45', { code: 0, tries: race1.tries });
  await wait(500);
  record('devRace1', since(race1.at), '11:45');

  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  try {
    const p = await browser.newPage();
    await p.setViewport({ width: 1920, height: 1000 });
    p.setDefaultTimeout(120000);
    p.setDefaultNavigationTimeout(180000);

    at = mark();
    await go(p, STAFF + '/admin/');
    await snap(p, 'login', STAFF);
    await typeIn(p, '#id_username', 'staff');
    await typeIn(p, '#id_password', 'staff-dev-pass');
    await clickNav(p, 'input[type="submit"]');
    await snap(p, 'index', STAFF);
    await clickNav(p, '#content-main a[href="/admin/library/reservation/"]');
    await snap(p, 'resBug', STAFF);
    await clickNav(p, '#nav-sidebar a[href="/admin/library/copy/"]');
    await snap(p, 'copiesBug', STAFF);
    record('devAdmin1', since(at), '11:47');

    at = mark();
    ST.apply(3, WORK);
    await reloaded(at);
    record('devS3', since(at), '12:02');
    r = await manage('seed');
    await expectCode('seed2', r, true, '12:04');
    at = mark();
    const race2 = await raceUntil(/重複なし/, 1);
    record('race2', race2.r.raw, '12:05', { code: 0 });
    await wait(500);
    record('devRace2', since(race2.at), '12:05');
    r = await manage('test', 'library.tests.test_race');
    await expectCode('tRace', r, true, '12:07');

    // which copy went where (the race decides): the one held at 中央館, the one on its way to 北分館
    const out = race2.r.raw;
    const held = (out.match(/^(\d+) → 予約 #\d+：中央館で取り置き/m) || [])[1];
    const toKit = (out.match(/^(\d+) → 予約 #\d+：北分館へ回送/m) || [])[1];
    if (!held || !toKit) throw new Error('race2: unexpected allocation\n' + out);
    RUNS.meta = { held, toKit, race1Tries: race1.tries };

    /* ---- 5 through the screens (12:20–12:30) */
    at = mark();
    await clickNav(p, '#nav-sidebar a[href="/admin/library/reservation/"]');
    await snap(p, 'resFixed', STAFF);
    await clickNav(p, '#user-tools a[href="/admin/library/copy/counter/"]');
    await snap(p, 'counter0', STAFF);
    await p.select('#branch', 'KIT');
    await typeIn(p, '#barcode', toKit);
    await clickNav(p, 'input[name="return"]');
    await snap(p, 'counterArrive', STAFF);
    await p.select('#branch', 'CEN');
    await typeIn(p, '#barcode', '1000401');
    await typeIn(p, '#card', '20010003');
    await clickNav(p, 'input[name="lend"]');
    await snap(p, 'counterRefused', STAFF);
    await typeIn(p, '#barcode', held);
    await typeIn(p, '#card', '20010001');
    await clickNav(p, 'input[name="lend"]');
    await snap(p, 'counterLent', STAFF);
    record('devFinal1', since(at), '12:20');
    // the title's page: its copies and its queue (予約日時の順)
    at = mark();
    await clickNav(p, '#nav-sidebar a[href="/admin/library/biblio/"]');
    await snap(p, 'biblios', STAFF);
    await clickNav(p, '#result_list tbody tr:first-child th a');
    await snap(p, 'biblio1', STAFF);
    record('devBiblio', since(at), '12:26');

    at = mark();
    const q = await browser.newPage();
    await q.setViewport({ width: 1920, height: 1000 });
    await go(q, PATRON + '/mypage/');
    await snap(q, 'myLogin', PATRON);
    await typeIn(q, '#id_username', '20010002');
    await typeIn(q, '#id_password', 'library-dev');
    await clickNav(q, 'form.login button[type="submit"]');
    await snap(q, 'myPage', PATRON);
    record('devFinal2', since(at), '12:28');
  } finally {
    await browser.close();
  }

  r = await manage('test');
  await expectCode('tAll', r, true, '12:31');

  stop(dev);
  stop(db);
  ST.apply(3, WORK);
  RUNS.migration = mig;

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/sys-library-reserve/capture.js from the real app (project/ run at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: STAFF + '/admin/', capturedAt: new Date().toISOString(), title: TITLES.index, favicon: null, titles: TITLES, urls: URLS, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'screens', Object.keys(RUNS).length, 'runs', ASSET_DONE.size, 'assets');
}

main().catch((e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(WORK, '..', 'capture-partial.json'), JSON.stringify({ RUNS, TITLES, pages: Object.keys(PAGES), dev: dev && dev.buf.slice(-6000), db: db && db.buf.slice(-2000) }, null, 1)); } catch (x) { /* ignore */ }
  try { if (dev) stop(dev); if (db) stop(db); ST.apply(3, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
