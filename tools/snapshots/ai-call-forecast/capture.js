/*
 * The REAL runs of the ai-call-forecast video (a self-developed demo project with synthetic data): the Python project in
 * project/ (Prophet 1.5 / cmdstanpy / FastAPI, Python 3.12 from movie-work/toolchains) run in its working folder at each
 * stage of the video (stages.js). Every command's terminal output and every screen of the dashboard in the video
 * comes from these runs.
 *
 *   node tools/snapshots/ai-call-forecast/capture.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/ai-call-forecast/call-forecast) holds the
 * project's own virtual environment (.venv, made with uv; nothing is installed in the movie project). Port 4841 (the
 * page) must be free; the page's server runs through serve.py, which stops it the way Ctrl+C does (the video shows
 * Ctrl+C and the restart). Changed for the video: the working folder's path → C:\dev\call-forecast (the project path VS Code
 * shows). Colours: pytest gets PY_COLORS=1, FORCE_COLOR=1 and uvicorn --use-colors (the capture is not a
 * terminal; VS Code's terminal would colour them the same way).
 *
 * Writes public/videos/ai-call-forecast/js/runs.js (window.RUNS: each command's output as terminal HTML, the data files)
 * and public/videos/ai-call-forecast/js/site-snapshot.js (window.SITE_SNAPSHOT: the dashboard's states, DOM + CSS).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/ai-call-forecast/call-forecast');
const OUT = path.join(ROOT, 'public/videos/ai-call-forecast/js');
const PORT = 4841;
const BASE = `http://localhost:${PORT}`;
const SHOWN = 'C:\\dev\\call-forecast';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BIN = path.join(WORK, '.venv', 'Scripts');
const ENV = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1', FORCE_COLOR: '1' };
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

/* ------------------------------------------------------------------ the dashboard */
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

async function main() {
  // a fresh start: the project at stage 0, no data / reports / plans yet
  for (const d of ['data', 'reports', 'out', '.pytest_cache']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
  ST.apply(0, WORK);

  /* 1 the synthetic data */
  record('makeData', await py('scripts/make_data.py'), '07:41', true);
  RUNS['data/calls_30min.csv'] = read('data/calls_30min.csv').split('\n').slice(0, 200).join('\n');
  RUNS['data/campaigns.csv'] = read('data/campaigns.csv');
  /* 2 Prophet without holidays → with holidays */
  record('bt0', await py('-m', 'forecast.backtest'), '08:05', true);
  ST.apply(1, WORK);
  record('bt1', await py('-m', 'forecast.backtest'), '08:21', true);
  /* 3 the intraday profile per kind of day */
  ST.apply(2, WORK);
  record('bt2', await py('-m', 'forecast.backtest'), '08:38', true);
  RUNS.report2 = JSON.parse(read('reports/backtest.json'));
  /* 4 Erlang C: the unit test fails → fixed; the plan for November */
  record('erl2', await pytest('tests/test_erlang.py'), '08:52', false);
  ST.apply(3, WORK);
  record('erl3', await pytest('tests/test_erlang.py'), '08:55', true);
  record('plan3', await py('-m', 'forecast.plan'), '09:01', true);

  /* 5 the dashboard */
  ST.apply(4, WORK);
  const stopFile = path.join(WORK, '..', 'serve.stop');
  fs.rmSync(stopFile, { force: true });
  const srv = { p: spawn(path.join(BIN, 'python.exe'), [path.join(__dirname, 'serve.py'), String(PORT), stopFile], { cwd: WORK, env: ENV }), buf: '', marks: {} };
  SERVERS.push(srv.p);
  srv.p.stdout.on('data', (d) => (srv.buf += d));
  srv.p.stderr.on('data', (d) => (srv.buf += d));
  const closed = new Promise((r) => srv.p.on('close', r));
  for (let i = 0; i < 400 && !/Application startup complete/.test(srv.buf); i++) await wait(250);
  if (!/Application startup complete/.test(srv.buf)) throw new Error('uvicorn did not start:\n' + srv.buf);
  const mark = (k) => { srv.marks[k] = srv.buf.length; };
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  try {
    const p = await browser.newPage();
    await p.setViewport({ width: 1920, height: 1000 });
    p.setDefaultTimeout(120000);
    mark('dash1');
    await p.goto(BASE + '/', { waitUntil: 'networkidle0' });
    await snap(p, 'dash1');
    for (const [key, day] of [['dash2', '2026-11-27'], ['dash3', '2026-11-03']]) {
      mark(key);
      await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click(`a[href="/?day=${day}"]`)]);
      await snap(p, key);
    }
    mark('end');
  } finally {
    await browser.close();
  }
  fs.writeFileSync(stopFile, 'stop');
  await Promise.race([closed, wait(20000)]);
  fs.rmSync(stopFile, { force: true });
  try { execSync(`taskkill /pid ${srv.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ }
  RUNS.uv = { html: toHtml(srv.buf), parts: Object.fromEntries(Object.entries(srv.marks).map(([k, n]) => [k, toHtml(srv.buf.slice(0, n)).length])), at: '09:12' };
  log('uv', RUNS.uv.html.length, 'lines', JSON.stringify(RUNS.uv.parts));

  /* 6 every test */
  record('pytestAll', await pytest(), '09:40', true);

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/ai-call-forecast/capture.js from the real runs (project/ at each stage) — do not edit by hand */\n';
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
