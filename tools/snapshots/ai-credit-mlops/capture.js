/*
 * The REAL runs of the ai-credit-mlops video (a self-developed demo project with synthetic data): the Python project in
 * project/ (MLflow 3.18 / scikit-learn 1.9 / pandas / FastAPI, Python 3.12 from movie-work/toolchains) run in its working
 * folder at each stage of the video (stages.js), against a real MLflow tracking server. Every command's terminal output,
 * every screen of the API's dashboard and every MLflow screen in the video comes from these runs.
 *
 *   node tools/snapshots/ai-credit-mlops/capture.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/ai-credit-mlops/credit-mlops) holds the
 * project's own virtual environment (.venv, made with uv). Ports (must be free): 4830 the MLflow tracking server,
 * 4831 the API (serve.py stops it like Ctrl+C), 4832 MLflow again on a copy of its database for the screens.
 *
 * Changed for the video (documented in docs/videos/ai-credit-mlops.md):
 *   - the working folder's path → C:\dev\credit-mlops (in outputs and in MLflow's source tag), the OS user → dev
 *     (LOGNAME, as the git author)
 *   - clock: the date-times in MLflow's log lines and in MLflow's database (copied at the moment shown, mlflow_db.py)
 *     move to the video's clock; durations stay real. The headless Chrome that shows MLflow gets the same clock (Date)
 *   - colours: pytest gets PY_COLORS=1 and uvicorn use_colors (VS Code's terminal colours them the same way);
 *     MLFLOW_DISABLE_AGENT_HINT=1 silences an INFO line MLflow 3.18 prints on import
 *
 * Writes public/videos/ai-credit-mlops/js/runs.js (window.RUNS), js/app-snapshot.js (window.WP_SNAPSHOT: the
 * dashboard and the MLflow screens, DOM + CSS) and assets/mlflow/ (the images and favicon MLflow's pages use).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync, execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const { serializeInPage } = require(path.join(ROOT, 'tools/wp/playground'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/ai-credit-mlops/credit-mlops');
const VIDEO = path.join(ROOT, 'public/videos/ai-credit-mlops');
const OUT = path.join(VIDEO, 'js');
const SHOWN = 'C:\\dev\\credit-mlops';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BIN = path.join(WORK, '.venv', 'Scripts');
const DBDIR = path.join(WORK, '..', 'ui-db');
const DAY = '2026-11-15';
const ML = 'http://127.0.0.1:4830', API = 'http://127.0.0.1:4831', UI = 'http://127.0.0.1:4832';
const ENV = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1', MLFLOW_DISABLE_AGENT_HINT: '1', LOGNAME: 'dev', MLFLOW_TRACKING_URI: ML };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);
const videoMs = (hhmm, sec = 0) => new Date(`${DAY}T${hhmm}:00`).getTime() + sec * 1000;

/* ------------------------------------------------------------------ terminal output → HTML (as ai-usedcar-price) */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = (() => {
  const w = WORK.replace(/\//g, '\\');
  return [[w, SHOWN], [w.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')]].map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
})();
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, to), s);
/** MLflow's log lines carry the date-time: moved to the video's clock (real start t0 → hh:mm, +5 s) */
const pad = (n) => String(n).padStart(2, '0');
function retimeText(s, t0, hhmm) {
  return s.replace(/(\d{4})\/(\d\d)\/(\d\d) (\d\d):(\d\d):(\d\d)/g, (m, y, mo, d, h, mi, se) => {
    const real = new Date(+y, +mo - 1, +d, +h, +mi, +se).getTime();
    const v = new Date(videoMs(hhmm, 5) + Math.max(0, real - t0));
    return `${v.getFullYear()}/${pad(v.getMonth() + 1)}/${pad(v.getDate())} ${pad(v.getHours())}:${pad(v.getMinutes())}:${pad(v.getSeconds())}`;
  });
}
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
const ANCHORS = [];
const CHILDREN = [];
function record(key, r, hhmm, ok) {
  RUNS[key] = { html: toHtml(retimeText(r.raw, r.t0, hhmm)), code: r.code, at: hhmm, ms: r.ms };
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
    p.on('close', (code) => resolve({ code, raw: buf, ms: Date.now() - t0, t0 }));
  });
}
const py = (...a) => run('python.exe', a);
const pytest = (...a) => run('pytest.exe', a);
/** a training run: its MLflow timestamps move to the video's clock at hh:mm */
const anchor = (hhmm) => ANCHORS.push([Date.now(), videoMs(hhmm, 5)]);
const kill = (p) => { try { execSync(`taskkill /pid ${p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ } };

/** an MLflow tracking server (the video shows `mlflow server … --port 4830`) */
async function mlflowServer(port, db) {
  const s = { p: spawn(path.join(BIN, 'mlflow.exe'), ['server', '--backend-store-uri', db, '--artifacts-destination', './mlartifacts', '--host', '127.0.0.1', '--port', String(port), '--workers', '1'], { cwd: WORK, env: ENV }), buf: '', t0: Date.now() };
  CHILDREN.push(s.p);
  s.p.stdout.on('data', (d) => (s.buf += d));
  s.p.stderr.on('data', (d) => (s.buf += d));
  for (let i = 0; i < 240; i++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/health`)).ok) break; } catch (e) { /* not yet */ }
    await wait(500);
  }
  if (!/startup complete/i.test(s.buf)) throw new Error('mlflow server did not start:\n' + s.buf);
  return s;
}

/** the API (`uvicorn app.main:app --port 4831` in the video) */
async function apiServer() {
  const stopFile = path.join(WORK, '..', 'serve.stop');
  fs.rmSync(stopFile, { force: true });
  const s = { p: spawn(path.join(BIN, 'python.exe'), [path.join(__dirname, 'serve.py'), '4831', stopFile], { cwd: WORK, env: ENV }), buf: '' };
  CHILDREN.push(s.p);
  s.p.stdout.on('data', (d) => (s.buf += d));
  s.p.stderr.on('data', (d) => (s.buf += d));
  s.closed = new Promise((r) => s.p.on('close', r));
  for (let i = 0; i < 480 && !/Application startup complete/.test(s.buf); i++) await wait(250);
  if (!/Application startup complete/.test(s.buf)) throw new Error('uvicorn did not start:\n' + s.buf);
  /* the log in parts for the video: the start, the last requests of the replay, the dashboard's requests, and what
     uvicorn prints when it is stopped (Ctrl+C in the video) */
  s.stop = async (key, at) => {
    const before = s.buf.length;
    fs.writeFileSync(stopFile, 'stop');
    await Promise.race([s.closed, wait(20000)]);
    fs.rmSync(stopFile, { force: true });
    kill(s.p);
    const lines = toHtml(s.buf.slice(0, before));
    const ready = lines.findIndex((l) => /startup complete/.test(l));
    const rest = lines.slice(ready + 2);
    RUNS[key] = { head: lines.slice(0, ready + 2), post: rest.filter((l) => /POST/.test(l)).slice(-8), get: rest.filter((l) => /GET/.test(l)), stop: toHtml(s.buf.slice(before)), n: lines.length, at };
    log(key, lines.length, 'lines', RUNS[key].get.length, 'GET', RUNS[key].stop.length, 'stop lines');
  };
  return s;
}

/* ------------------------------------------------------------------ screens (DOM + CSS, as ai-receipt-ocr) */
const SNAP = { pages: {}, css: {}, data: { urls: {} } };
const SHEETS = {};
const ASSET_URLS = new Set();
async function grab(page, key, shownUrl) {
  await page.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await wait(400);
  const r = await page.evaluate(serializeInPage, { inputs: [] });
  SNAP.pages[key] = { title: r.title, url: r.url, w: 1920, h: 947, scroll: r.scroll, html: r.html, frames: r.frames };
  SNAP.data.urls[key] = shownUrl;
  for (const [k, s] of Object.entries(r.sheets)) SHEETS[k] = s;
  r.assets.forEach((a) => ASSET_URLS.add(a));
  const shots = path.join(WORK, '..', 'shots');
  fs.mkdirSync(shots, { recursive: true });
  await page.screenshot({ path: path.join(shots, key + '.png') });
  log('screen', key, r.title, (r.html.length / 1024).toFixed(0) + ' KB');
}
/** the MLflow pages' images, CSS url()s and favicon → assets/mlflow/ (while the server for the screens runs) */
const LOCAL = new Map();
async function saveAsset(u) {
  if (LOCAL.has(u)) return LOCAL.get(u);
  const url = new URL(u);
  if (url.origin !== UI) return null;
  const name = decodeURIComponent(url.pathname).split('/').pop();
  if (!name) return null;
  const r = await fetch(u);
  if (!r.ok) { log('missing asset', u); return null; }
  const lp = `assets/mlflow/${name}`;
  fs.mkdirSync(path.join(VIDEO, 'assets/mlflow'), { recursive: true });
  fs.writeFileSync(path.join(VIDEO, lp), Buffer.from(await r.arrayBuffer()));
  LOCAL.set(u, lp);
  return lp;
}

async function mlflowScreens(browser, db, hhmm, pages) {
  execFileSync(path.join(BIN, 'python.exe'), [path.join(__dirname, 'mlflow_db.py'), 'retime', db, path.join(DBDIR, 'anchors.json'), WORK.replace(/\//g, '\\'), SHOWN], { env: ENV, stdio: 'inherit' });
  const s = await mlflowServer(4832, 'sqlite:///' + db.replace(/\\/g, '/'));
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 947 });
    page.setDefaultTimeout(120000);
    // the clock of the moment the video shows this screen (MLflow writes "… minutes ago" from the browser's clock)
    await page.evaluateOnNewDocument((shift) => {
      const D = Date;
      class VDate extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + shift); } static now() { return D.now() + shift; } }
      VDate.UTC = D.UTC; VDate.parse = D.parse;
      window.Date = VDate;
    }, videoMs(hhmm, 20) - Date.now());
    const runs = (await fetch(UI + '/api/2.0/mlflow/runs/search', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ experiment_ids: ['1'] }) }).then((x) => x.json())).runs;
    const runId = (name) => runs.find((r) => r.info.run_name === name && r.info.status === 'FINISHED').info.run_id;
    for (const [key, route, after, ready] of pages) {
      const hash = route.replace(/\{run:([^}]+)\}/, (m, name) => runId(name));
      await page.goto(UI + '/' + hash, { waitUntil: 'networkidle0' });
      await wait(3000);
      if (after) await after(page);
      // MLflow renders its tables after the data arrives (and again after a layout change): wait for them
      if (ready) await page.waitForFunction((sel) => [...document.querySelectorAll(sel)].some((e) => e.offsetParent), { timeout: 60000 }, ready);
      await wait(1500);
      await grab(page, key, 'localhost:4830/' + page.url().split('/').slice(3).join('/'));
    }
    if (!SNAP.data.favicon) {
      const fav = await page.evaluate(() => { const l = document.querySelector('link[rel~="icon"]'); return l ? l.href : null; });
      if (fav) SNAP.data.favicon = await saveAsset(fav);
    }
    for (const u of ASSET_URLS) if (u.startsWith(UI) && !/#/.test(u)) await saveAsset(u);
    for (const s2 of Object.values(SHEETS)) {
      for (const m of s2.text.matchAll(/url\((['"]?)([^'")]+)\1\)/g)) {
        if (/^(data:|#)/.test(m[2])) continue;
        let a;
        try { a = new URL(m[2], s2.base).href; } catch (e) { continue; }
        if (a.startsWith(UI)) await saveAsset(a);
      }
    }
    await page.close();
  } finally {
    kill(s.p);
    await wait(1500);
  }
}
/** the first visit: MLflow's own switches — "Model training" (not GenAI) and the Assistant panel closed */
async function setupMlflow(page) {
  await page.evaluate(() => { const el = [...document.querySelectorAll('span, button, label')].find((e) => (e.innerText || '').trim() === 'Model training'); if (el) el.click(); });
  await wait(1500);
  await page.evaluate(() => { const b = [...document.querySelectorAll('button[aria-label="Close"]')].pop(); if (b) b.click(); });
  await wait(1200);
}
async function clickText(page, text) {
  await page.evaluate((t) => { const el = [...document.querySelectorAll('span, div, button, a')].find((e) => (e.innerText || '').trim() === t && e.offsetParent); if (el) el.click(); }, text);
  await wait(2500);
}

async function main() {
  for (const d of ['data', 'logs', 'reports', 'mlartifacts', '.pytest_cache']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
  fs.rmSync(path.join(WORK, 'mlflow.db'), { force: true });
  fs.rmSync(DBDIR, { recursive: true, force: true });
  fs.mkdirSync(DBDIR, { recursive: true });
  ST.apply(0, WORK);
  const copyDb = (name) => execFileSync(path.join(BIN, 'python.exe'), [path.join(__dirname, 'mlflow_db.py'), 'copy', path.join(WORK, 'mlflow.db'), path.join(DBDIR, name)], { env: ENV });

  /* 1 the synthetic data (16:46) */
  record('makeData', await py('scripts/make_data.py'), '16:46', true);
  RUNS.csvHead = fs.readFileSync(path.join(WORK, 'data/applications.csv'), 'utf8').split(/\r?\n/).slice(0, 120).join('\n');
  RUNS.prodHead = fs.readFileSync(path.join(WORK, 'data/production.csv'), 'utf8').split(/\r?\n/).slice(0, 60).join('\n');

  /* 2 the tracking server (16:55); the champion: MLflow refuses the untrusted types (16:57) → skops_trusted_types (17:00) */
  const ml = await mlflowServer(4830, 'sqlite:///mlflow.db');
  RUNS.mlflowServer = { html: toHtml(retimeText(ml.buf, ml.t0, '16:55')), at: '16:55' };
  anchor('16:57');
  record('train0', await py('-m', 'credit.train', '--model', 'hgb', '--alias', 'champion'), '16:57', false);
  ST.apply(1, WORK);
  anchor('17:00');
  record('train1', await py('-m', 'credit.train', '--model', 'hgb', '--alias', 'champion'), '17:00', true);
  copyDb('ui1.db');

  /* 3 the API after a cut: the parity test fails (17:22) → 円 / 10,000 (17:26) */
  ST.apply(2, WORK);
  ST.apply(3, WORK);
  record('parity3', await pytest('tests/test_parity.py'), '17:22', false);
  ST.apply(4, WORK);
  record('parity4', await pytest('tests/test_parity.py'), '17:26', true);

  /* 4 the challenger: logistic regression (17:31) */
  anchor('17:31');
  record('train4', await py('-m', 'credit.train', '--model', 'logreg', '--alias', 'challenger'), '17:31', true);
  copyDb('ui2.db');

  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', protocolTimeout: 900000, args: ['--lang=ja-JP', '--hide-scrollbars', '--no-first-run'] });
  const dash = await browser.newPage();
  await dash.setViewport({ width: 1920, height: 947 });
  try {
    /* 5 shadow: the API (17:44), the replay of 11/01–11/07 (17:45), the dashboard (17:49) */
    ST.apply(5, WORK);
    let api = await apiServer();
    record('replay5', await py('scripts/replay.py', '--from', '2026-11-01', '--to', '2026-11-07'), '17:45', true);
    RUNS.logLines = fs.readFileSync(path.join(WORK, 'logs/requests.jsonl'), 'utf8').split(/\r?\n/).slice(0, 40).join('\n');
    await dash.goto(API + '/', { waitUntil: 'networkidle0' });
    await grab(dash, 'dash1', 'localhost:4831');
    await api.stop('api5', '17:44');

    /* 6 canary: the routing test fails (18:03) → a hash of the customer id (18:07) → the replay of 11/08–11/14 (18:10) */
    ST.apply(6, WORK);
    record('routing6', await pytest('tests/test_routing.py'), '18:03', false);
    ST.apply(7, WORK);
    record('routing7', await pytest('tests/test_routing.py'), '18:07', true);
    api = await apiServer();
    record('replay7', await py('scripts/replay.py', '--from', '2026-11-08', '--to', '2026-11-14'), '18:10', true);
    await dash.goto(API + '/', { waitUntil: 'networkidle0' });
    await grab(dash, 'dash2', 'localhost:4831');

    /* 7 drift after a cut: the monitor says 安定 everywhere (18:33) → the PSI test fails (18:39) → bins from the
       reference (18:43) → the monitor fires the retraining trigger (18:45) */
    ST.apply(8, WORK);
    record('monitor8', await py('-m', 'credit.monitor'), '18:33', true);
    ST.apply(9, WORK);
    record('drift9', await pytest('tests/test_drift.py'), '18:39', false);
    ST.apply(10, WORK);
    record('drift10', await pytest('tests/test_drift.py'), '18:43', true);
    anchor('18:45');
    record('monitor10', await py('-m', 'credit.monitor'), '18:45', true);
    RUNS.driftJson = fs.readFileSync(path.join(WORK, 'reports/drift.json'), 'utf8');
    copyDb('ui3.db');
    await dash.goto(API + '/', { waitUntil: 'networkidle0' });
    await grab(dash, 'dash3', 'localhost:4831');
    await api.stop('api7', '18:09');

    /* 8 after a cut: every test (19:04) */
    ST.apply(ST.LAST, WORK);
    record('pytestAll', await pytest(), '19:04', true);
    kill(ml.p);
    await wait(1500);

    /* 9 the MLflow screens, each from the database as it was at that moment */
    fs.writeFileSync(path.join(DBDIR, 'anchors.json'), JSON.stringify(ANCHORS));
    const RUNLINK = '[role="gridcell"] a[href*="/runs/"]', VERSION = 'a[href*="/versions/"]', TABS = 'button[role="tab"]';
    await mlflowScreens(browser, path.join(DBDIR, 'ui1.db'), '17:04', [
      ['ml0', '#/experiments/1', setupMlflow],
      ['ml1Runs', '#/experiments/1/runs', null, RUNLINK],
      ['ml1Run', '#/experiments/1/runs/{run:hgb-2026-08}', null, TABS],
      ['ml1Model', '#/models/credit-scoring', null, VERSION],
    ]);
    delete SNAP.pages.ml0; // only the first visit's switches (Model training, the Assistant panel closed)
    delete SNAP.data.urls.ml0;
    await mlflowScreens(browser, path.join(DBDIR, 'ui2.db'), '17:35', [
      ['ml2Runs', '#/experiments/1/runs', null, RUNLINK],
      ['ml2Model', '#/models/credit-scoring', null, VERSION],
    ]);
    await mlflowScreens(browser, path.join(DBDIR, 'ui3.db'), '18:50', [
      ['ml3Model', '#/models/credit-scoring', null, VERSION],
      ['ml3Runs', '#/experiments/1/runs', null, RUNLINK],
      ['ml3Run', '#/experiments/1/runs/{run:hgb-2026-10}', null, TABS],
      ['ml3Card', '#/experiments/1/runs/{run:hgb-2026-10}/artifacts', (p) => clickText(p, 'model_card.md'), 'h1'],
    ]);
  } finally {
    await browser.close();
    CHILDREN.forEach(kill);
  }

  /* write: the runs, the screens (asset urls → local copies) */
  const fix = (h) => {
    let s = h;
    for (const [u, lp] of [...LOCAL].sort((a, b) => b[0].length - a[0].length)) s = s.split(u).join(lp);
    return s.split(UI + '/#').join('#').split(UI).join('http://localhost:4830'); // url(#gradient) stays in the page
  };
  for (const k of Object.keys(SNAP.pages)) SNAP.pages[k].html = fix(SNAP.pages[k].html);
  for (const [k, s] of Object.entries(SHEETS)) {
    SNAP.css[k] = s.text.replace(/url\((['"]?)([^'")]+)\1\)/g, (m, q, u) => {
      if (/^(data:|#)/.test(u)) return m;
      let a;
      try { a = new URL(u, s.base).href; } catch (e) { return m; }
      return LOCAL.has(a) ? `url(${q}${LOCAL.get(a)}${q})` : m;
    });
  }
  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/ai-credit-mlops/capture.js from the real runs (project/ at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snap = { capturedAt: new Date().toISOString().slice(0, 10), source: 'credit-mlops (local): the API on 4831, MLflow 3.18 on 4830', site: 'http://localhost:4831', ...SNAP };
  fs.writeFileSync(path.join(OUT, 'app-snapshot.js'), `${head}window.WP_SNAPSHOT = ${JSON.stringify(snap)};\n`);
  log('done', Object.keys(SNAP.pages).length, 'screens', Object.keys(RUNS).length, 'runs', LOCAL.size, 'assets',
    (fs.statSync(path.join(OUT, 'app-snapshot.js')).size / 1024).toFixed(0) + ' KB');
}

main().catch((e) => {
  console.error(e);
  CHILDREN.forEach(kill);
  try { ST.apply(ST.LAST, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
