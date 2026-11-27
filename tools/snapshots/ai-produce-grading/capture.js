/*
 * The REAL runs of the ai-produce-grading video (a self-developed demo project with synthetic images): the Python project
 * in project/ (PyTorch 2.6 CPU / torchvision 0.21 / ONNX Runtime 1.17 / FastAPI, Python 3.12 from movie-work/toolchains)
 * run in its working folder at each stage of the video (stages.js). Every command's terminal output, every picture the
 * project wrote (reports/*.png) and every screen of the line page in the video comes from these runs.
 *
 *   node tools/snapshots/ai-produce-grading/capture.js [--redo=key,key] [--only=key]
 *
 * Each step's result is kept in movie-work/ai-produce-grading/runs/<key>.json (a training run takes 10–20 minutes on
 * this CPU); a step that is already there is not run again, so the capture can resume. The working folder
 * (C:/Users/Administrator/Documents/movie-work/ai-produce-grading/ichigo-grading) holds the project's own virtual
 * environment (.venv, made with uv) and the synthetic data. Port 4810 (the line page) must be free.
 * Changed for the video: the working folder's path → C:\dev\ichigo-grading (the project path VS Code shows).
 * Colours: pytest gets PY_COLORS=1 and uvicorn --use-colors (the capture is not a terminal).
 *
 * Writes public/videos/ai-produce-grading/js/runs.js (window.RUNS), js/site-snapshot.js (window.SITE_SNAPSHOT: the line
 * page, DOM + CSS) and assets/ (the pictures as WebP).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const sharp = require(path.join(ROOT, 'node_modules/sharp'));
const ST = require('./stages');

const BASE_DIR = 'C:/Users/Administrator/Documents/movie-work/ai-produce-grading';
const WORK = path.join(BASE_DIR, 'ichigo-grading');
const CACHE = path.join(BASE_DIR, 'runs');
const VID = path.join(ROOT, 'public/videos/ai-produce-grading');
const OUT = path.join(VID, 'js');
const BASE = 'http://localhost:4810';
const SHOWN = 'C:\\dev\\ichigo-grading';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BIN = path.join(WORK, '.venv', 'Scripts');
const ENV = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1',
  TORCH_HOME: 'C:\\Users\\Administrator\\Documents\\movie-work\\cache\\torch' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', new Date().toTimeString().slice(0, 8), ...a);
const opt = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1];
const REDO = new Set((opt('redo') || '').split(',').filter(Boolean));
const ONLY = opt('only');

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

/*
 * The steps in the order of the video. stage: the project's stage (stages.js) before the command. at: the clock in the
 * video. ok: expected success. files: pictures the step wrote (kept per step, shown in the video).
 */
const STEPS = [
  { key: 'render', stage: 0, at: '21:06', cmd: ['python.exe', 'scripts/render.py'], files: ['reports/samples.png'], imported: 'runs-raw-render.json' },
  { key: 'train1', stage: 0, at: '21:21', cmd: ['python.exe', '-m', 'grading.train'] },
  { key: 'evalTest1', stage: 0, at: '21:36', cmd: ['python.exe', '-m', 'grading.evaluate'] },
  { key: 'split1', stage: 1, at: '21:41', cmd: ['pytest.exe', 'tests/test_split.py'], ok: false },
  { key: 'split2', stage: 2, at: '21:44', cmd: ['pytest.exe', 'tests/test_split.py'] },
  { key: 'train2', stage: 2, at: '21:45', cmd: ['python.exe', '-m', 'grading.train'] },
  { key: 'preview3', stage: 3, at: '22:03', cmd: ['python.exe', '-m', 'grading.preview'], files: ['reports/aug_preview.png'] },
  { key: 'data3', stage: 3, at: '22:06', cmd: ['pytest.exe', 'tests/test_data.py'], ok: false },
  { key: 'data4', stage: 4, at: '22:08', cmd: ['pytest.exe', 'tests/test_data.py'] },
  { key: 'preview4', stage: 4, at: '22:08', cmd: ['python.exe', '-m', 'grading.preview'], files: ['reports/aug_preview.png'] },
  { key: 'train3', stage: 4, at: '22:09', cmd: ['python.exe', '-m', 'grading.train'] },
  { key: 'train4', stage: 5, at: '22:27', cmd: ['python.exe', '-m', 'grading.train'] },
  { key: 'evalTest4', stage: 5, at: '22:42', cmd: ['python.exe', '-m', 'grading.evaluate'] },
  { key: 'gradcam', stage: 5, at: '22:47', cmd: ['python.exe', '-m', 'grading.gradcam'], files: ['reports/gradcam.png'] },
  { key: 'export', stage: 5, at: '22:51', cmd: ['python.exe', '-m', 'grading.export'] },
  { key: 'app', stage: 5, at: '22:55' },
  { key: 'pytestAll', stage: 5, at: '23:06', cmd: ['pytest.exe'] },
];

const cacheFile = (key) => path.join(CACHE, key + '.json');
const done = (key) => fs.existsSync(cacheFile(key)) && !REDO.has(key);

/* ------------------------------------------------------------------ the line page (uvicorn + headless Chrome) */
const SHOW = (process.env.LINE_SHOW || '').split(',').filter(Boolean).map(Number);
async function captureApp() {
  const srv = { p: spawn(path.join(BIN, 'uvicorn.exe'), ['app.main:app', '--port', '4810', '--use-colors'], { cwd: WORK, env: ENV }), buf: '' };
  srv.p.stdout.on('data', (d) => (srv.buf += d));
  srv.p.stderr.on('data', (d) => (srv.buf += d));
  for (let i = 0; i < 240 && !/Application startup complete/.test(srv.buf); i++) await wait(250);
  if (!/Application startup complete/.test(srv.buf)) throw new Error('uvicorn did not start:\n' + srv.buf);
  const pages = {}, titles = {}, css = {}, images = {};
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  let api = [];
  try {
    const p = await browser.newPage();
    await p.setViewport({ width: 1920, height: 1000 });
    p.setDefaultTimeout(120000);
    const show = SHOW.length ? SHOW : [0, 1, 2, 3];
    for (const i of show) {
      await p.goto(`${BASE}/?i=${i}`, { waitUntil: 'networkidle0' });
      const r = await p.evaluate(async () => ({
        html: '<!DOCTYPE html>' + document.documentElement.outerHTML, title: document.title, url: location.pathname + location.search,
        css: await fetch('/static/style.css').then((x) => x.text()),
        imgs: [...document.images].map((im) => im.getAttribute('src')),
      }));
      pages['line' + i] = r; titles['line' + i] = r.title; css['app/style.css'] = r.css;
      r.imgs.forEach((s) => { images[s] = true; });
      log('page', 'line' + i, r.url);
    }
    await p.goto(`${BASE}/eval`, { waitUntil: 'networkidle0' });
    const e = await p.evaluate(() => ({ html: '<!DOCTYPE html>' + document.documentElement.outerHTML, title: document.title, url: location.pathname }));
    pages.eval = e; titles.eval = e.title;
    // every fruit of the line, in order (after the pages, so the server's log starts with what the browser asked for)
    api = await p.evaluate(async (base) => { const out = []; for (let i = 0; i < 24; i++) out.push(await (await fetch(`${base}/api/fruit/${i}`)).json()); return out; }, BASE);
    // the pictures the pages show: camera frames (/img) and Grad-CAM overlays (/cam) → WebP
    fs.mkdirSync(path.join(VID, 'assets/app'), { recursive: true });
    const local = {};
    for (const src of Object.keys(images)) {
      const buf = await p.evaluate(async (u) => Array.from(new Uint8Array(await (await fetch(u)).arrayBuffer())), src);
      const name = src.replace(/^\/(img|cam)\//, '$1-').replace(/\.(jpg|png)$/, '') + '.webp';
      await sharp(Buffer.from(buf)).webp({ quality: 90 }).toFile(path.join(VID, 'assets/app', name));
      local[src] = 'assets/app/' + name;
    }
    const fix = (html) => html.replace(/<script\b[\s\S]*?<\/script>/g, '')
      .replace(/(<link\b[^>]*\brel="stylesheet"[^>]*\bhref=")\/static\/style\.css"/g, '$1app/style.css"')
      .replace(/src="(\/(?:img|cam)\/[^"]+)"/g, (m, s) => `src="${local[s] || s}"`);
    for (const k of Object.keys(pages)) pages[k] = { pc: fix(pages[k].html), url: pages[k].url };
  } finally {
    await browser.close();
  }
  await wait(500);
  try { execSync(`taskkill /pid ${srv.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ }
  return { pages, titles, css, api, uv: toHtml(srv.buf) };
}

async function main() {
  fs.mkdirSync(CACHE, { recursive: true });
  let stage = -1;
  for (const s of STEPS) {
    if (ONLY && s.key !== ONLY) continue;
    if (done(s.key)) continue;
    if (s.stage !== stage) { ST.apply(s.stage, WORK); stage = s.stage; }
    log('step', s.key, 'stage', s.stage);
    let rec;
    if (s.key === 'app') {
      rec = { app: await captureApp(), at: s.at };
    } else if (s.imported && fs.existsSync(path.join(BASE_DIR, s.imported)) && !REDO.has(s.key)) {
      const r = JSON.parse(fs.readFileSync(path.join(BASE_DIR, s.imported), 'utf8'));
      rec = { html: toHtml(r.raw), code: r.code, ms: r.ms, at: s.at };
    } else {
      if (s.key === 'render') for (const d of ['data', 'reports', 'models']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
      const r = await run(s.cmd[0], s.cmd.slice(1));
      rec = { html: toHtml(r.raw), code: r.code, ms: r.ms, at: s.at };
      if ((r.code === 0) !== (s.ok !== false)) throw new Error(`${s.key}: expected ${s.ok === false ? 'failure' : 'success'}, got code ${r.code}\n${r.raw.slice(-3000)}`);
    }
    for (const f of s.files || []) fs.copyFileSync(path.join(WORK, f), path.join(CACHE, `${s.key}-${path.basename(f)}`));
    fs.writeFileSync(cacheFile(s.key), JSON.stringify(rec));
    log('done', s.key, rec.html ? `${rec.html.length} lines, ${(rec.ms / 1000).toFixed(0)} s` : '');
  }
  ST.apply(ST.LAST, WORK);
  if (!STEPS.every((s) => fs.existsSync(cacheFile(s.key)))) { log('not finished yet'); return; }

  /* the video's data: runs.js, site-snapshot.js, the pictures as WebP */
  const RUNS = {};
  for (const s of STEPS) {
    const rec = JSON.parse(fs.readFileSync(cacheFile(s.key), 'utf8'));
    if (s.key === 'app') { RUNS.uv1 = { html: rec.app.uv, at: rec.at }; RUNS.line = rec.app.api.map(({ views, ...x }) => ({ ...x, views: views.map((v) => ({ grade: v.grade, p: v.p })) })); continue; }
    RUNS[s.key] = rec;
    for (const f of s.files || []) {
      const name = `${s.key}-${path.basename(f).replace(/\.png$/, '')}.webp`;
      const src = path.join(CACHE, `${s.key}-${path.basename(f)}`);
      const meta = await sharp(src).metadata();
      await sharp(src).webp({ quality: 92 }).toFile(path.join(VID, 'assets', name));
      RUNS[s.key].image = { src: 'assets/' + name, w: meta.width, h: meta.height, bytes: fs.statSync(src).size };
    }
  }
  const app = JSON.parse(fs.readFileSync(cacheFile('app'), 'utf8')).app;
  const head = '/* Auto-generated by tools/snapshots/ai-produce-grading/capture.js from the real runs (project/ at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const first = Object.keys(app.pages)[0];
  const snap = { url: BASE + '/', capturedAt: new Date().toISOString(), title: app.titles[first], favicon: null, titles: app.titles, pages: app.pages, css: app.css };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snap)};\n`);
  log('wrote runs.js and site-snapshot.js', Object.keys(RUNS).length, 'runs', Object.keys(app.pages).length, 'pages');
}

main().catch((e) => {
  console.error(e);
  try { ST.apply(ST.LAST, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
