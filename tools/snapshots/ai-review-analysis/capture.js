/*
 * The REAL runs of the ai-review-analysis video (a self-developed demo project; the reviews are fictional, written by
 * hand): the Python project in project/ (PyTorch 2.6 CPU / Transformers 5 / fugashi + unidic-lite / FastAPI, Python 3.12
 * from movie-work/toolchains) run in its working folder at each stage of the video (stages.js). Every command's
 * terminal output and every screen of the dashboard in the video comes from these runs; the fine-tuning really runs
 * on the CPU (3 threads, ~8 min per run).
 *
 *   node tools/snapshots/ai-review-analysis/capture.js [--fresh] [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/ai-review-analysis/review-aspects) holds the
 * project's own virtual environment (.venv, made with uv; nothing is installed in the movie project); the model
 * (tohoku-nlp/bert-base-japanese-v3) is in movie-work/cache/huggingface (HF_HOME) and is read offline. Each command's
 * raw output is kept in movie-work/ai-review-analysis/runs-raw/<key>.json as it finishes, so a capture that stopped
 * resumes at the first missing step (--fresh starts over). Port 4820 (the dashboard) must be free; the server runs
 * through serve.py, which stops it the way Ctrl+C does. Changed for the video: the working folder's path →
 * C:\dev\review-aspects. Colours: pytest gets PY_COLORS=1, uvicorn --use-colors.
 *
 * Writes public/videos/ai-review-analysis/js/runs.js (window.RUNS) and js/site-snapshot.js (window.SITE_SNAPSHOT).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const args = process.argv.slice(2);
const FRESH = args.includes('--fresh');
const WORK = path.resolve(args.find((a) => !a.startsWith('--')) || 'C:/Users/Administrator/Documents/movie-work/ai-review-analysis/review-aspects');
const RAW = path.join(WORK, '..', 'runs-raw');
const OUT = path.join(ROOT, 'public/videos/ai-review-analysis/js');
const PORT = 4820;
const BASE = `http://localhost:${PORT}`;
const SHOWN = 'C:\\dev\\review-aspects';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BIN = path.join(WORK, '.venv', 'Scripts');
const HF = 'C:\\Users\\Administrator\\Documents\\movie-work\\cache\\huggingface';
const ENV = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1', HF_HOME: HF, HF_HUB_OFFLINE: '1' };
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

/* ------------------------------------------------------------------ commands (the venv's python / pytest), resumable */
const RUNS = {};
const SERVERS = [];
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
let resuming = !FRESH;
async function step(key, stage, hhmm, ok, exe, ...a) {
  const file = path.join(RAW, key + '.json');
  let r;
  if (resuming && fs.existsSync(file)) {
    r = JSON.parse(fs.readFileSync(file, 'utf8'));
    log(key, 'reused');
  } else {
    resuming = false;   // from the first missing step on, everything runs again (models/ holds the last trained model)
    ST.apply(stage, WORK);
    r = await run(exe, a);
    fs.writeFileSync(file, JSON.stringify(r));
  }
  RUNS[key] = { html: toHtml(r.raw), code: r.code, at: hhmm, ms: r.ms };
  log(key, `stage ${stage}`, `${RUNS[key].html.length} lines`, `code ${r.code}`, `${(r.ms / 1000).toFixed(1)} s`);
  if (ok != null && (r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got code ${r.code}\n${r.raw.slice(-4000)}`);
}
const py = (key, stage, hhmm, ok, ...a) => step(key, stage, hhmm, ok, 'python.exe', ...a);
const pytest = (key, stage, hhmm, ok, ...a) => step(key, stage, hhmm, ok, 'pytest.exe', ...a);

/* ------------------------------------------------------------------ the dashboard */
const PAGES = {}, CSS = {}, TITLES = {};
const clean = (html) => html
  .replace(/<script\b[\s\S]*?<\/script>/g, '')
  .replace(/(<link\b[^>]*\brel="stylesheet"[^>]*\bhref=")\/static\/style\.css"/g, '$1app/style.css"');
async function snap(page, key) {
  await wait(300);
  const r = await page.evaluate(async () => {
    document.querySelectorAll('input').forEach((i) => i.setAttribute('value', i.value));
    document.querySelectorAll('textarea').forEach((t) => { t.textContent = t.value; });
    const css = await fetch('/static/style.css').then((x) => x.text());
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, title: document.title, url: location.pathname + location.search };
  });
  CSS['app/style.css'] = r.css;
  PAGES[key] = { pc: clean(r.html), url: r.url };
  TITLES[key] = r.title;
  log('page', key, r.url, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}
const NEW_REVIEW = '香りは好きだけど、ポンプがすぐ詰まって出てこない。肌はしっとりします。';

async function main() {
  fs.mkdirSync(RAW, { recursive: true });
  if (FRESH) for (const f of fs.readdirSync(RAW)) fs.rmSync(path.join(RAW, f));
  if (FRESH || !fs.existsSync(path.join(RAW, 'train1.json'))) {
    for (const d of ['models', 'reports', '.pytest_cache']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
  }

  /* 1 the data, the keyword baseline (negation ignored → fixed) */
  await py('data0', 0, '18:38', true, '-m', 'absa.data');
  await py('base0', 0, '18:44', true, '-m', 'absa.baseline');
  await pytest('baseTest0', 0, '18:47', false, 'tests/test_baseline.py');
  await pytest('baseTest1', 1, '18:50', true, 'tests/test_baseline.py');
  await py('base1', 1, '18:51', true, '-m', 'absa.baseline');
  /* 2 fine-tuning on the shuffled rows → the split test fails → one row per text */
  await py('train1', 1, '18:58', true, '-m', 'absa.train');
  await py('eval1', 1, '19:09', true, '-m', 'absa.evaluate');
  await pytest('split2', 2, '19:12', false, 'tests/test_split.py');
  await pytest('split3', 3, '19:15', true, 'tests/test_split.py');
  await py('train3', 3, '19:16', true, '-m', 'absa.train');
  await py('eval3', 3, '19:27', true, '-m', 'absa.evaluate', '--errors');
  /* 3 long reviews: max_length 64 → 128 */
  await py('train4', 4, '19:33', true, '-m', 'absa.train');
  await py('eval4', 4, '19:44', true, '-m', 'absa.evaluate', '--errors');
  /* 4 the negation checklist, the predictions for the dashboard */
  await py('check5', 5, '19:50', true, '-m', 'absa.checklist');
  await py('predict5', 5, '19:55', true, '-m', 'absa.predict');
  RUNS.eval = JSON.parse(read('reports/eval.json'));
  RUNS['data/reviews.csv'] = read('data/reviews.csv').split('\n').slice(0, 120).join('\n');

  /* 5 the dashboard */
  ST.apply(ST.LAST, WORK);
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
    p.setDefaultTimeout(180000);
    mark('dash');
    await p.goto(BASE + '/', { waitUntil: 'networkidle0' });
    await snap(p, 'dash');
    mark('worst');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click('.worst li:first-child a')]);
    await snap(p, 'worst');
    mark('product');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click('.clear')]);
    await snap(p, 'product');
    mark('form');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click('nav a[href="/analyze"]')]);
    await snap(p, 'form');
    await p.type('#text', NEW_REVIEW);
    mark('analyze');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click('#go')]);
    await snap(p, 'analyze');
    mark('end');
  } finally {
    await browser.close();
  }
  fs.writeFileSync(stopFile, 'stop');
  await Promise.race([closed, wait(20000)]);
  fs.rmSync(stopFile, { force: true });
  try { execSync(`taskkill /pid ${srv.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ }
  RUNS.uv = { html: toHtml(srv.buf), parts: Object.fromEntries(Object.entries(srv.marks).map(([k, n]) => [k, toHtml(srv.buf.slice(0, n)).length])), at: '19:56' };
  RUNS.newReview = NEW_REVIEW;
  log('uv', RUNS.uv.html.length, 'lines', JSON.stringify(RUNS.uv.parts));

  /* 6 every test */
  await pytest('pytestAll', ST.LAST, '20:12', null);

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/ai-review-analysis/capture.js from the real runs (project/ at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.dash, favicon: null, titles: TITLES, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'pages', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  for (const sp of SERVERS) { try { execSync(`taskkill /pid ${sp.pid} /T /F`, { stdio: 'ignore' }); } catch (x) { /* already gone */ } }
  try { ST.apply(ST.LAST, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
