/*
 * The REAL runs of the ai-churn-predict video (a self-developed demo project with synthetic data): the Python project in
 * project/ (pandas 3 / scikit-learn 1.9 / SHAP 0.54 / FastAPI, Python 3.12 from movie-work/toolchains) run in its working
 * folder at each stage of the video (stages.js). Every command's terminal output and every screen of the dashboard in
 * the video comes from these runs.
 *
 *   node tools/snapshots/ai-churn-predict/capture.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/ai-churn-predict/churn-predict) holds the
 * project's own virtual environment (.venv, made with uv; nothing is installed in the movie project). Port 4800 (the
 * dashboard) must be free. Changed for the video: the working folder's path → C:\dev\churn-predict (the project path
 * VS Code shows). Colours: pytest gets PY_COLORS=1 and uvicorn --use-colors (the capture is not a terminal; VS Code's
 * terminal would colour them the same way).
 *
 * Writes public/videos/ai-churn-predict/js/runs.js (window.RUNS: each command's output as terminal HTML) and
 * public/videos/ai-churn-predict/js/site-snapshot.js (window.SITE_SNAPSHOT: the dashboard's pages, DOM + CSS).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/ai-churn-predict/churn-predict');
const OUT = path.join(ROOT, 'public/videos/ai-churn-predict/js');
const BASE = 'http://localhost:4800';
const SHOWN = 'C:\\dev\\churn-predict';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BIN = path.join(WORK, '.venv', 'Scripts');
const ENV = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1' };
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

/* ------------------------------------------------------------------ the dashboard's pages */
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
  // a fresh start: the project at stage 0, no data / models / reports yet
  for (const d of ['data', 'models', 'reports', '.pytest_cache']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
  ST.apply(0, WORK);

  /* 1 the synthetic data (07:41) */
  record('makeData', await py('scripts/make_data.py'), '07:41', true);
  RUNS.membersCsv = fs.readFileSync(path.join(WORK, 'data', 'members.csv'), 'utf8').split(/\r?\n/).slice(0, 200).join('\n');
  /* 2 the features' tests (08:12) */
  record('feat0', await pytest('tests/test_features.py'), '08:12', true);
  /* 3 the baseline: accuracy (08:23) → PR-AUC / recall in the top 10% (08:31) */
  record('lr0', await py('-m', 'churn.train', '--model', 'logreg'), '08:23', true);
  ST.apply(1, WORK);
  record('evalTest', await pytest('tests/test_evaluate.py'), '08:30', true);
  record('lr1', await py('-m', 'churn.train', '--model', 'logreg'), '08:31', true);
  /* 4 gradient boosting with the cancel-page feature (08:41): too good → the leak test fails (08:50) → fixed */
  ST.apply(2, WORK);
  record('hgb2', await py('-m', 'churn.train', '--model', 'hgb'), '08:41', true);
  ST.apply(3, WORK);
  record('leak1', await pytest('tests/test_features.py'), '08:50', false);
  ST.apply(4, WORK);
  record('leak2', await pytest('tests/test_features.py'), '08:53', true);
  record('hgb4', await py('-m', 'churn.train', '--model', 'hgb'), '08:55', true);
  record('lr4', await py('-m', 'churn.train', '--model', 'logreg'), '08:58', true);
  /* 5 the targets with uncalibrated probabilities (09:10) → calibration (09:21) */
  record('target4', await py('-m', 'churn.target'), '09:10', true);
  ST.apply(5, WORK);
  record('hgb5', await py('-m', 'churn.train', '--model', 'hgb'), '09:21', true);
  record('target5', await py('-m', 'churn.target'), '09:23', true);

  /* 6 the dashboard (09:34) */
  const srv = { p: spawn(path.join(BIN, 'uvicorn.exe'), ['app.main:app', '--port', '4800', '--use-colors'], { cwd: WORK, env: ENV }), buf: '' };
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
    await snap(p, 'dash1');
    const first = await p.$eval('.grid tbody tr a', (a) => a.textContent);
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click('.grid tbody tr a')]);
    await snap(p, 'member1');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click('.back a')]);
    await p.click('#cost', { clickCount: 3 });
    await p.type('#cost', '1000');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click('#apply')]);
    await snap(p, 'dash2');
    RUNS.member = first;
  } finally {
    await browser.close();
  }
  await wait(500);
  RUNS.uv1 = { html: toHtml(srv.buf), at: '09:34' };
  log('uv1', RUNS.uv1.html.length, 'lines');
  try { execSync(`taskkill /pid ${srv.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ }

  /* 7 every test (09:50) */
  record('pytestAll', await pytest(), '09:50', true);
  for (const k of ['eval_hgb.json', 'eval_logreg.json']) {
    const j = JSON.parse(fs.readFileSync(path.join(WORK, 'reports', k), 'utf8'));
    for (const x of ['y', 'p', 'p_raw']) delete j[x];
    RUNS[k] = j;
  }

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/ai-churn-predict/capture.js from the real runs (project/ at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.dash1, favicon: null, titles: TITLES, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'pages', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(WORK, '..', 'capture-partial.json'), JSON.stringify({ RUNS: Object.keys(RUNS) }, null, 1)); } catch (x) { /* ignore */ }
  try { ST.apply(ST.LAST, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
