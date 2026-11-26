/*
 * The REAL runs of the sys-invoice-reconcile video (a self-developed demo project; companies, bank and amounts are
 * fictional): the project in project/ (Node.js + TypeScript, pg, PostgreSQL = PGlite 0.6 served by pglite-server,
 * iconv-lite for Shift_JIS) run in a working folder at each stage of the video (stages.js). Every command's terminal
 * output, the exported CSV and every screen of the review page in the video come from these runs.
 *
 *   node tools/snapshots/sys-invoice-reconcile/capture-app.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/sys-invoice-reconcile/invoice-reconcile) holds
 * the dependencies (installed there; pure JavaScript / WebAssembly). Ports 3000 and 5432 must be free.
 * Writes public/videos/sys-invoice-reconcile/js/runs.js (window.RUNS) and js/site-snapshot.js (window.SITE_SNAPSHOT).
 * Changed for the video: the working folder's path → C:\dev\invoice-reconcile (the project path VS Code shows).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/sys-invoice-reconcile/invoice-reconcile');
const OUT = path.join(ROOT, 'public/videos/sys-invoice-reconcile/js');
const BASE = 'http://localhost:3000';
const SHOWN = 'C:\\dev\\invoice-reconcile';
const SAMPLE = 'samples/nyukin_20261105.txt';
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
  return lines;
}
const RUNS = {};
const record = (key, raw, extra = {}) => { RUNS[key] = { html: toHtml(raw), ...extra }; log(key, `${RUNS[key].html.length} lines`, extra.code != null ? `exit ${extra.code}` : ''); };

/* ------------------------------------------------------------------ commands */
function npm(...args) {
  return new Promise((resolve) => {
    const p = spawn('npm', ['run', ...args], { cwd: WORK, env: ENV, shell: true });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf }));
  });
}
async function server(script, ready) {
  const p = spawn('npm', ['run', script], { cwd: WORK, env: ENV, shell: true });
  const s = { p, buf: '' };
  p.stdout.on('data', (d) => (s.buf += d));
  p.stderr.on('data', (d) => (s.buf += d));
  for (let i = 0; i < 240 && !ready.test(s.buf); i++) await wait(250);
  if (!ready.test(s.buf)) throw new Error(`npm run ${script} did not start:\n` + s.buf);
  await wait(500);
  return s;
}
function stop(s) { try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ } }
let dbs = null, rv = null;

/* ------------------------------------------------------------------ screens */
const PAGES = {}, TITLES = {};
async function snap(page, key) {
  await wait(250);
  const r = await page.evaluate(() => {
    document.querySelectorAll('input[type=radio], input[type=checkbox]').forEach((i) => { if (i.checked) i.setAttribute('checked', ''); else i.removeAttribute('checked'); });
    document.querySelectorAll('select').forEach((s) => [...s.options].forEach((o) => { if (o.selected) o.setAttribute('selected', ''); else o.removeAttribute('selected'); }));
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, title: document.title };
  });
  PAGES[key] = { pc: r.html.replace(/<script\b[\s\S]*?<\/script>/g, '') };
  TITLES[key] = r.title;
  log('screen', key, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}

async function main() {
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  fs.rmSync(path.join(WORK, 'out'), { recursive: true, force: true });
  fs.mkdirSync(path.join(WORK, 'data'), { recursive: true });
  ST.apply(0, WORK);

  /* ---- 1 the database server, the tables and the development data */
  dbs = await server('db', /listening on/);
  record('db1', dbs.buf);
  let r = await npm('db:reset');
  record('dbReset', r.raw, { code: r.code });

  /* ---- 2 the bank file: the parser cuts the fields one byte late (mistake 1), then fixed */
  r = await npm('test');
  record('test0', r.raw, { code: r.code });
  ST.apply(1, WORK);
  r = await npm('test');
  record('test1', r.raw, { code: r.code });

  /* ---- 3 payer names: the dakuten stays a separate character (mistake 2) */
  r = await npm('import', '--', SAMPLE);
  record('import1', r.raw, { code: r.code });
  ST.apply(2, WORK);
  r = await npm('test');
  record('test2', r.raw, { code: r.code });
  ST.apply(3, WORK);
  r = await npm('test');
  record('test3', r.raw, { code: r.code });
  r = await npm('import', '--', SAMPLE);
  record('import2', r.raw, { code: r.code });

  /* ---- 4 the reconciliation: a fee-deducted payment taken for a partial one (mistake 3) */
  r = await npm('reconcile');
  record('reconcile1', r.raw, { code: r.code });
  ST.apply(4, WORK);
  r = await npm('test');
  record('test4', r.raw, { code: r.code });
  r = await npm('reconcile');
  record('reconcile2', r.raw, { code: r.code });

  /* ---- 5 the review page */
  rv = await server('review', /localhost:3000/);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  try {
    const p = await browser.newPage();
    await p.setViewport({ width: 1920, height: 1000 });
    const go = async (fn) => { await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), fn()]); await wait(300); };
    await p.goto(BASE + '/', { waitUntil: 'networkidle0' });
    await snap(p, 'rv0');
    await go(() => p.click('#d3 button'));                       // 有限会社テスト製作所：10 月末期日の 2 件（1 つ目の案）
    await snap(p, 'rv1');
    await go(() => p.click('#d6 button'));                       // 見本建設：一部入金（残りは未消込のまま）
    await snap(p, 'rv2');
    await p.select('#d8 select[name=customer]', 'C006');         // 得意先が不明 → 見本建設、名義を覚える
    await snap(p, 'rv3a');
    await go(() => p.click('#d8 button'));
    await snap(p, 'rv3');
    await go(() => p.click('#d7 button'));                       // サンプル工業：過入金 1,000 円は前受金
    await snap(p, 'rv4');
  } finally {
    await browser.close();
  }
  record('review', rv.buf);
  stop(rv); rv = null;
  await wait(1500);

  /* ---- 6 the journal CSV */
  r = await npm('export');
  record('export', r.raw, { code: r.code });
  RUNS.csv = fs.readFileSync(path.join(WORK, 'out/journal_20261105.csv'), 'utf8');
  stop(dbs); dbs = null;
  ST.apply(4, WORK);

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/sys-invoice-reconcile/capture-app.js from the real project (project/ run at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.rv0, favicon: null, titles: TITLES, pages: PAGES, css: {} };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'screens', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  try { if (rv) stop(rv); if (dbs) stop(dbs); ST.apply(4, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
