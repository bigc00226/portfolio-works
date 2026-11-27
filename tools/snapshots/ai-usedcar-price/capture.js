/*
 * The REAL runs of the ai-usedcar-price video (a self-developed demo project with synthetic data): the Python project in
 * project/ (LightGBM 4.7 / Optuna 5.1 / pandas / scikit-learn / FastAPI, Python 3.12 from movie-work/toolchains) run in
 * its working folder at each stage of the video (stages.js). Every command's terminal output and every screen of the
 * appraisal page in the video comes from these runs.
 *
 *   node tools/snapshots/ai-usedcar-price/capture.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/ai-usedcar-price/usedcar-price) holds the
 * project's own virtual environment (.venv, made with uv). Port 4801 (the appraisal page) must be free. Changed for the
 * video: the working folder's path → C:\dev\usedcar-price. Colours: pytest gets PY_COLORS=1 and uvicorn --use-colors
 * (the capture is not a terminal; VS Code's terminal would colour them the same way).
 *
 * Writes public/videos/ai-usedcar-price/js/runs.js (window.RUNS) and js/site-snapshot.js (window.SITE_SNAPSHOT).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/ai-usedcar-price/usedcar-price');
const OUT = path.join(ROOT, 'public/videos/ai-usedcar-price/js');
const BASE = 'http://localhost:4801';
const SHOWN = 'C:\\dev\\usedcar-price';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BIN = path.join(WORK, '.venv', 'Scripts');
const ENV = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);

/* ------------------------------------------------------------------ terminal output → HTML (as ai-churn-predict) */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = (() => {
  const w = WORK.replace(/\//g, '\\');
  return [[w, SHOWN], [w.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')]].map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
})();
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, to), s);
const CLS = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tbl', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tbl', 95: 'tm', 96: 'tc', 97: 'tw2' };
const BG = { 41: 'tbr', 42: 'tbg', 43: 'tby', 44: 'tbb', 46: 'tbc', 101: 'tbr', 102: 'tbg', 103: 'tby' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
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
function record(key, r, hhmm, ok) {
  RUNS[key] = { html: toHtml(r.raw), code: r.code, at: hhmm, ms: r.ms };
  log(key, `${RUNS[key].html.length} lines`, `code ${r.code}`, `${(r.ms / 1000).toFixed(1)} s`);
  if (ok != null && (r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got code ${r.code}\n${r.raw.slice(-4000)}`);
}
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

/* ------------------------------------------------------------------ the appraisal page */
const PAGES = {}, CSS = {}, TITLES = {};
const clean = (html) => html
  .replace(/<script\b[\s\S]*?<\/script>/g, '')
  .replace(/(<link\b[^>]*\brel="stylesheet"[^>]*\bhref=")\/static\/style\.css"/g, '$1app/style.css"');
async function snap(page, key) {
  await wait(300);
  const r = await page.evaluate(async () => {
    document.querySelectorAll('input').forEach((i) => i.setAttribute('value', i.value));
    document.querySelectorAll('select').forEach((s) => [...s.options].forEach((o) => (o.selected ? o.setAttribute('selected', '') : o.removeAttribute('selected'))));
    const css = await fetch('/static/style.css').then((x) => x.text());
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, title: document.title, url: location.pathname + location.search };
  });
  CSS['app/style.css'] = r.css;
  PAGES[key] = { pc: clean(r.html), url: decodeURIComponent(r.url) };
  TITLES[key] = r.title;
  log('page', key, PAGES[key].url, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}

async function main() {
  for (const d of ['data', 'models', 'reports', '.pytest_cache']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
  ST.apply(0, WORK);

  /* 1 the synthetic listings (11:58) */
  record('makeData', await py('scripts/make_data.py'), '11:58', true);
  RUNS.listingsCsv = fs.readFileSync(path.join(WORK, 'data', 'listings.csv'), 'utf8').split(/\r?\n/).slice(0, 200).join('\n');
  /* 2 rows split at random (12:08) → the test of the split fails (12:12) → split by car (12:15) */
  record('train0', await py('-m', 'satei.train'), '12:08', true);
  ST.apply(1, WORK);
  record('split1', await pytest('tests/test_split.py'), '12:12', false);
  ST.apply(2, WORK);
  record('split2', await pytest('tests/test_split.py'), '12:15', true);
  record('train2', await py('-m', 'satei.train'), '12:16', true);
  /* 3 Optuna (12:24) → the tuned parameters (12:31) */
  record('tune2', await py('-m', 'satei.tune', '--trials', '25'), '12:24', true);
  record('train2b', await py('-m', 'satei.train'), '12:31', true);
  /* 4 monotonicity: the test fails (12:42) → constraints on every model: LightGBM refuses (12:50) → the median only (12:54) */
  ST.apply(3, WORK);
  record('mono3', await pytest('tests/test_monotone.py'), '12:42', false);
  ST.apply(4, WORK);
  record('train4', await py('-m', 'satei.train'), '12:50', false);
  ST.apply(5, WORK);
  record('mono5', await pytest('tests/test_monotone.py'), '12:54', true);
  record('train5', await py('-m', 'satei.train'), '12:56', true);
  /* 5 the range: the coverage test fails (13:08) → conformal margin (13:13) */
  ST.apply(6, WORK);
  record('cover6', await pytest('tests/test_model.py'), '13:08', false);
  ST.apply(7, WORK);
  record('cover7', await pytest('tests/test_model.py'), '13:13', true);
  record('train7', await py('-m', 'satei.train'), '13:14', true);

  /* 6 the appraisal page (13:30) */
  ST.apply(8, WORK);
  const srv = { p: spawn(path.join(BIN, 'uvicorn.exe'), ['app.main:app', '--port', '4801', '--use-colors'], { cwd: WORK, env: ENV }), buf: '' };
  srv.p.stdout.on('data', (d) => (srv.buf += d));
  srv.p.stderr.on('data', (d) => (srv.buf += d));
  for (let i = 0; i < 240 && !/Application startup complete/.test(srv.buf); i++) await wait(250);
  if (!/Application startup complete/.test(srv.buf)) throw new Error('uvicorn did not start:\n' + srv.buf);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  try {
    const p = await browser.newPage();
    await p.setViewport({ width: 1920, height: 1000 });
    p.setDefaultTimeout(120000);
    await p.goto(BASE + '/', { waitUntil: 'networkidle0' });
    await snap(p, 'app1');
    await p.click('#mileage', { clickCount: 3 });
    await p.type('#mileage', '98000');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click('#apply')]);
    await snap(p, 'app2');
    await p.select('#repaired', '1');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click('#apply')]);
    await snap(p, 'app3');
  } finally {
    await browser.close();
  }
  await wait(500);
  RUNS.uv1 = { html: toHtml(srv.buf), at: '13:30' };
  log('uv1', RUNS.uv1.html.length, 'lines');
  try { execSync(`taskkill /pid ${srv.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ }

  /* 7 every test (13:44) */
  record('pytestAll', await pytest(), '13:44', true);
  RUNS.params = JSON.parse(fs.readFileSync(path.join(WORK, 'models', 'params.json'), 'utf8'));

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/ai-usedcar-price/capture.js from the real runs (project/ at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.app1, favicon: null, titles: TITLES, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'pages', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  try { ST.apply(ST.LAST, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
