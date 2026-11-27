/*
 * The REAL runs of the ai-contract-check video (a self-developed demo project; the contracts are fictional, written by
 * hand): the Python project in project/ (GiNZA 5.3 / ja_ginza 5.3 / spaCy 3.8, Python 3.12 from movie-work/toolchains)
 * run in its working folder at each stage of the video (stages.js). Every command's terminal output, and the HTML
 * report as Chrome shows it, come from these runs.
 *
 *   node tools/snapshots/ai-contract-check/capture.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/ai-contract-check/contract-check) holds the
 * project's own virtual environment (.venv, made with uv; nothing is installed in the movie project). The report is a
 * file (reports/system_hoshu.html, no server); headless Chrome opens it with file:// and its DOM is saved.
 * Changed for the video: the working folder's path → C:\dev\contract-check. Colours: pytest gets PY_COLORS=1.
 *
 * Writes public/videos/ai-contract-check/js/runs.js (window.RUNS) and js/site-snapshot.js (window.SITE_SNAPSHOT).
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/ai-contract-check/contract-check');
const OUT = path.join(ROOT, 'public/videos/ai-contract-check/js');
const SHOWN = 'C:\\dev\\contract-check';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BIN = path.join(WORK, '.venv', 'Scripts');
const ENV = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1' };
const log = (...a) => console.log('[capture]', ...a);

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
async function step(key, stage, hhmm, ok, exe, ...a) {
  ST.apply(stage, WORK);
  const r = await run(exe, a);
  RUNS[key] = { html: toHtml(r.raw), code: r.code, at: hhmm, ms: r.ms };
  log(key, `stage ${stage}`, `${RUNS[key].html.length} lines`, `code ${r.code}`, `${(r.ms / 1000).toFixed(1)} s`);
  if (ok != null && (r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got code ${r.code}\n${r.raw.slice(-4000)}`);
}
const py = (key, stage, hhmm, ok, ...a) => step(key, stage, hhmm, ok, 'python.exe', ...a);
const pytest = (key, stage, hhmm, ok, ...a) => step(key, stage, hhmm, ok, 'pytest.exe', ...a);
const PARSED = '本契約は、期間満了をもって終了し、自動的に更新されないものとする。';

async function main() {
  for (const d of ['reports', '.pytest_cache']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
  /* 1 the clauses: 第十二条 → 102 (the test fails) → units */
  await py('split0', 0, '07:12', true, '-m', 'contract.split');
  await pytest('splitTest0', 0, '07:13', false, 'tests/test_split.py');
  await pytest('splitTest1', 1, '07:16', true, 'tests/test_split.py');
  await py('split1', 1, '07:17', true, '-m', 'contract.split');
  /* 2 masking: 金壱百万円 → 金壱［金額］ → a rule for kanji amounts */
  await py('pii1', 1, '07:27', true, '-m', 'contract.evaluate', '--pii');
  await py('pii2', 2, '07:31', true, '-m', 'contract.evaluate', '--pii');
  await py('maskShow2', 2, '07:32', true, '-m', 'contract.mask', 'data/contracts/web_seisaku.txt');
  /* 3 the clause checks: 「更新されないものとする」 flagged → negation from the dependencies */
  await py('chk2', 2, '07:42', true, '-m', 'contract.evaluate');
  await py('parse2', 2, '07:45', true, '-m', 'contract.parse', PARSED);
  await py('chk3', 3, '07:51', true, '-m', 'contract.evaluate');
  /* 4 the report and every test */
  await py('report4', 4, '08:04', true, '-m', 'contract.report', 'data/contracts/system_hoshu.txt');
  RUNS.parsed = PARSED;

  const PAGES = {}, TITLES = {};
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  try {
    const p = await browser.newPage();
    await p.setViewport({ width: 1920, height: 1000 });
    await p.goto('file:///' + path.join(WORK, 'reports', 'system_hoshu.html').replace(/\\/g, '/'), { waitUntil: 'load' });
    const r = await p.evaluate(() => ({ html: '<!DOCTYPE html>' + document.documentElement.outerHTML, title: document.title }));
    PAGES.report = { pc: r.html.replace(/<script\b[\s\S]*?<\/script>/g, ''), url: 'C:/dev/contract-check/reports/system_hoshu.html' };
    TITLES.report = r.title;
    log('page report', `${(PAGES.report.pc.length / 1024).toFixed(1)} KB`);
  } finally {
    await browser.close();
  }
  await pytest('pytestAll', ST.LAST, '08:10', true);

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/ai-contract-check/capture.js from the real runs (project/ at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: 'file:///C:/dev/contract-check/reports/system_hoshu.html', capturedAt: new Date().toISOString(), title: TITLES.report, favicon: null, titles: TITLES, pages: PAGES, css: {} };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'pages', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  try { ST.apply(ST.LAST, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
