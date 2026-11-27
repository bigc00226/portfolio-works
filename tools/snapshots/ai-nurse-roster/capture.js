/*
 * The REAL runs of the ai-nurse-roster video (a self-developed demo project with synthetic data): the Python project in
 * project/ (OR-Tools 9.9 CP-SAT / FastAPI, Python 3.12 from movie-work/toolchains) run in its working folder at each
 * stage of the video (stages.js). Every command's terminal output and every screen of the roster page in the video
 * comes from these runs.
 *
 *   node tools/snapshots/ai-nurse-roster/capture.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/ai-nurse-roster/nurse-roster) holds the
 * project's own virtual environment (.venv, made with uv; nothing is installed in the movie project). Port 4840 (the
 * page) must be free; the page's server runs through serve.py, which stops it the way Ctrl+C does (the video shows
 * Ctrl+C and the restart). Changed for the video: the working folder's path → C:\dev\nurse-roster (the project path VS Code
 * shows). Colours: pytest gets PY_COLORS=1, roster.check FORCE_COLOR=1 and uvicorn --use-colors (the capture is not a
 * terminal; VS Code's terminal would colour them the same way).
 *
 * Writes public/videos/ai-nurse-roster/js/runs.js (window.RUNS: each command's output as terminal HTML, the data files)
 * and public/videos/ai-nurse-roster/js/site-snapshot.js (window.SITE_SNAPSHOT: the roster page's states, DOM + CSS).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/ai-nurse-roster/nurse-roster');
const OUT = path.join(ROOT, 'public/videos/ai-nurse-roster/js');
const PORT = 4840;
const BASE = `http://localhost:${PORT}`;
const SHOWN = 'C:\\dev\\nurse-roster';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BIN = path.join(WORK, '.venv', 'Scripts');
const ENV = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1', FORCE_COLOR: '1' };
const LATE = 'data/requests_1108.csv';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);
const read = (f) => fs.readFileSync(path.join(WORK, f), 'utf8').replace(/\r\n/g, '\n');

/* ------------------------------------------------------------------ terminal output → HTML */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = (() => {
  const w = WORK.replace(/\//g, '\\');
  return [[w.replace(/\\/g, '\\\\'), SHOWN.replace(/\\/g, '\\\\')], [w, SHOWN], [w.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')]]
    .map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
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
const SERVERS = [];   // the page's server processes (stopped on error)
function record(key, r, hhmm, ok) {
  RUNS[key] = { html: toHtml(r.raw), code: r.code, at: hhmm, ms: r.ms };
  log(key, `${RUNS[key].html.length} lines`, `code ${r.code}`, `${(r.ms / 1000).toFixed(1)} s`);
  if (ok != null && (r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got code ${r.code}\n${r.raw.slice(-4000)}`);
}

/* ------------------------------------------------------------------ commands (the venv's python / pytest) */
function run(exe, args) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const p = spawn(path.join(BIN, exe), args, { cwd: WORK, env: ENV });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf, ms: Date.now() - t0 }));
  });
}
const py = (...a) => run('python.exe', a);
const pytest = (...a) => run('pytest.exe', a);

/* ------------------------------------------------------------------ the roster page */
const PAGES = {}, CSS = {}, TITLES = {};
const clean = (html) => html
  .replace(/<script\b[\s\S]*?<\/script>/g, '')
  .replace(/(<link\b[^>]*\brel="stylesheet"[^>]*\bhref=")\/static\/style\.css"/g, '$1app/style.css"');
async function snap(page, key) {
  await wait(300);
  const r = await page.evaluate(async () => {
    document.querySelectorAll('input').forEach((i) => i.setAttribute('value', i.value));
    const css = await fetch('/static/style.css').then((x) => x.text());
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, title: document.title, url: location.pathname + location.search };
  });
  CSS['app/style.css'] = r.css;
  PAGES[key] = { pc: clean(r.html), url: r.url };
  TITLES[key] = r.title;
  log('page', key, r.url, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}
/** 条件を選んで「勤務表を作る」（POST /solve → 303 → GET /） */
async function make(page, requests) {
  await page.select('#requests', requests);
  const t0 = Date.now();
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 180000 }), page.click('#make')]);
  return Date.now() - t0;
}

async function main() {
  // a fresh start: the project at stage 0, no data / results yet
  for (const d of ['data', 'out', '.pytest_cache']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
  ST.apply(0, WORK);

  /* 1 the synthetic data (07:41) */
  record('makeData', await py('scripts/make_data.py'), '07:41', true);
  for (const f of ['staff.csv', 'last_month.csv', 'requests.csv', 'requests_1108.csv']) RUNS['data/' + f] = read('data/' + f);
  /* 2 the model as first written (07:58) → 3 the check finds the month boundary (08:02) → fixed (08:12) */
  record('solve0', await py('-m', 'roster.solve'), '07:58', true);
  record('check0', await py('-m', 'roster.check', 'out/roster_2026-12.json'), '08:02', false);
  ST.apply(1, WORK);
  record('solve1', await py('-m', 'roster.solve'), '08:12', true);
  record('check1', await py('-m', 'roster.check', 'out/roster_2026-12.json'), '08:13', true);
  /* 4 fairness as a sum (08:24) → max − min (08:35) */
  ST.apply(2, WORK);
  record('solve2', await py('-m', 'roster.solve'), '08:24', true);
  ST.apply(3, WORK);
  record('solve3', await py('-m', 'roster.solve'), '08:35', true);
  RUNS.result3 = JSON.parse(read('out/roster_2026-12.json'));

  /* 5 the roster page (08:58) → 6 the late requests: infeasible, nothing shown (09:10) → explained (09:24) → N08 (09:31) */
  ST.apply(4, WORK);
  /** the page's server (`uvicorn app.main:app --port 4840` in the video; serve.py stops it like Ctrl+C) */
  function server() {
    const stopFile = path.join(WORK, '..', 'serve.stop');
    fs.rmSync(stopFile, { force: true });
    const s = { p: spawn(path.join(BIN, 'python.exe'), [path.join(__dirname, 'serve.py'), String(PORT), stopFile], { cwd: WORK, env: ENV }), buf: '', marks: {} };
    SERVERS.push(s.p);
    s.p.stdout.on('data', (d) => (s.buf += d));
    s.p.stderr.on('data', (d) => (s.buf += d));
    s.closed = new Promise((r) => s.p.on('close', r));
    s.mark = (k) => { s.marks[k] = s.buf.length; };
    s.ready = async () => {
      for (let i = 0; i < 400 && !/Application startup complete/.test(s.buf); i++) await wait(250);
      if (!/Application startup complete/.test(s.buf)) throw new Error('uvicorn did not start:\n' + s.buf);
    };
    s.stop = async (key, at) => {
      fs.writeFileSync(stopFile, 'stop');
      await Promise.race([s.closed, wait(20000)]);
      fs.rmSync(stopFile, { force: true });
      try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ }
      RUNS[key] = { html: toHtml(s.buf), parts: Object.fromEntries(Object.entries(s.marks).map(([k, n]) => [k, toHtml(s.buf.slice(0, n)).length])), at };
      log(key, RUNS[key].html.length, 'lines', JSON.stringify(RUNS[key].parts));
    };
    return s;
  }
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  try {
    const p = await browser.newPage();
    await p.setViewport({ width: 1920, height: 1000 });
    p.setDefaultTimeout(180000);
    let srv = server();
    await srv.ready();
    srv.mark('dash1');
    await p.goto(BASE + '/', { waitUntil: 'networkidle0' });
    await snap(p, 'dash1');
    srv.mark('dash2');
    RUNS.ms2 = await make(p, LATE);
    await snap(p, 'dash2');
    srv.mark('end');
    await srv.stop('uv1', '08:58');
    // the fix (stage 5), then the server again
    ST.apply(5, WORK);
    srv = server();
    await srv.ready();
    srv.mark('dash3');
    RUNS.ms3 = await make(p, LATE);
    await snap(p, 'dash3');
    // 師長と相談：N08 の 12/31 は指定休 → 希望休
    const csv = path.join(WORK, LATE);
    const before = fs.readFileSync(csv, 'utf8');
    if (!before.includes('N08,2026-12-31,指定')) throw new Error('no N08 12/31 指定 in ' + LATE);
    fs.writeFileSync(csv, before.replace('N08,2026-12-31,指定', 'N08,2026-12-31,希望'));
    srv.mark('dash4');
    RUNS.ms4 = await make(p, LATE);
    await snap(p, 'dash4');
    srv.mark('end');
    await srv.stop('uv2', '09:22');
  } finally {
    await browser.close();
  }
  RUNS.result4 = JSON.parse(read('out/roster_2026-12.json'));

  /* 7 every test (09:40) */
  record('pytestAll', await pytest(), '09:40', true);

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/ai-nurse-roster/capture.js from the real runs (project/ at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.dash1, favicon: null, titles: TITLES, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'pages', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  for (const sp of SERVERS) { try { execSync(`taskkill /pid ${sp.pid} /T /F`, { stdio: 'ignore' }); } catch (x) { /* already gone */ } }
  try { ST.apply(ST.LAST, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
