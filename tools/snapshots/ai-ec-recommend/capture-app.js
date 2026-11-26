/*
 * The REAL runs of the ai-ec-recommend video (a self-developed demo project with fictional data): the project in
 * project/ (Node.js 22, no framework; embeddings by multilingual-e5-small in headless Chrome through transformers.js /
 * WebAssembly) run in a working folder at each stage of the video (stages.js). Every command's terminal output and
 * every app screen in the video comes from these runs.
 *
 *   node tools/snapshots/ai-ec-recommend/capture-app.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/ai-ec-recommend/ec-recommend) holds the
 * model and transformers.js files (public/models, public/vendor — copied from the ai-mail-triage project, not in this
 * repo); puppeteer-core is resolved through a junction to the movie project's node_modules. Port 4642 must be free.
 *
 * Writes public/videos/ai-ec-recommend/js/runs.js (window.RUNS: each command's output as terminal HTML) and
 * public/videos/ai-ec-recommend/js/site-snapshot.js (window.SITE_SNAPSHOT: the shop's pages, DOM + CSS, the product
 * images inlined). Changed for the video: the working folder's path → C:\dev\ec-recommend.
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/ai-ec-recommend/ec-recommend');
const OUT = path.join(ROOT, 'public/videos/ai-ec-recommend/js');
const BASE = 'http://localhost:4642';
const SHOWN = 'C:\\dev\\ec-recommend';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ENV = { ...process.env, FORCE_COLOR: '1' };
delete ENV.NO_COLOR;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);

/* ------------------------------------------------------------------ terminal output → HTML */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = [[WORK.replace(/\//g, '\\'), SHOWN], [WORK.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')]].map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, to), s);
const CLS = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tbl', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tbl', 95: 'tm', 96: 'tc', 97: 'tw2' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function toHtml(raw) {
  // (node --watch clears the screen with ESC c before it restarts the server: dropped here, the video clears the terminal)
  const text = shownPaths(raw).replace(/\r\n/g, '\n').replace(/\x1b\][^\x07]*\x07/g, '').replace(/\x1bc/g, '');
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
const record = (key, raw, extra = {}) => { RUNS[key] = { html: toHtml(raw), ...extra }; log(key, `${RUNS[key].html.length} lines`); };

/* ------------------------------------------------------------------ commands */
function run(cmd, args) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd: WORK, env: ENV, shell: cmd === 'npm' });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf }));
  });
}
const npm = (script) => run('npm', ['run', script]);
let dev = null;
const READY = /サンプル雑貨店：http/g;
const readyCount = () => (dev.buf.match(READY) || []).length;
async function startDev() {
  const p = spawn('npm', ['run', 'dev'], { cwd: WORK, env: ENV, shell: true });
  dev = { p, buf: '' };
  p.stdout.on('data', (d) => (dev.buf += d));
  p.stderr.on('data', (d) => (dev.buf += d));
  for (let i = 0; i < 240 && readyCount() < 1; i++) await wait(250);
  if (readyCount() < 1) throw new Error('npm run dev did not start:\n' + dev.buf);
  await wait(400);
}
/** node --watch restarts the server after a file is saved: wait for the next "サンプル雑貨店：…" line */
async function restarted(before) {
  for (let i = 0; i < 240 && readyCount() <= before; i++) await wait(250);
  if (readyCount() <= before) throw new Error('the dev server did not restart:\n' + dev.buf.slice(-2000));
  await wait(400);
}
function stop(s) { try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ } }
const mark = () => (dev ? dev.buf.length : 0);
const since = (at) => dev.buf.slice(at);

/* ------------------------------------------------------------------ screens */
const PAGES = {}, CSS = {}, TITLES = {};
const clean = (html) => html
  .replace(/<script\b[\s\S]*?<\/script>/g, '')
  .replace(/<link\b[^>]*\brel="stylesheet"[^>]*href="\/shop\.css"[^>]*>/g, '<link rel="stylesheet" href="app/shop.css">');
async function snap(page, key) {
  await wait(250);
  const r = await page.evaluate(async () => {
    const svgs = {};
    for (const img of document.querySelectorAll('img[src^="/img/"]')) {
      const src = img.getAttribute('src');
      svgs[src] ??= 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(await fetch(src).then((x) => x.text()));
      img.setAttribute('src', svgs[src]);
    }
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css: await fetch('/shop.css').then((x) => x.text()), title: document.title, url: location.pathname };
  });
  CSS['app/shop.css'] = r.css;
  PAGES[key] = { pc: clean(r.html) };
  TITLES[key] = r.title;
  log('screen', key, r.url, r.title, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}
const list = async (page, sel) => page.$$eval(`${sel} .card .nm`, (els) => els.map((e) => e.textContent));

async function main() {
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  fs.rmSync(path.join(WORK, 'cache'), { recursive: true, force: true });
  ST.apply(0, WORK);

  /* ---- 1 the data */
  let r = await npm('data');
  record('data', r.raw, { code: r.code });
  r = await run('powershell', ['-NoProfile', '-Command', 'Get-Content data\\events.jsonl -TotalCount 3']);
  record('head', r.raw, { code: r.code });

  /* ---- 2, 3 the unit tests; the evaluation: a random split (mistake 1), then by date */
  r = await npm('test');
  record('test1', r.raw, { code: r.code });
  r = await run('npm', ['run', 'similar', '--', 'dripper-2']);
  record('sim0', r.raw, { code: r.code });
  r = await npm('eval');
  record('eval0', r.raw, { code: r.code });
  ST.apply(1, WORK);
  r = await npm('eval');
  record('eval1', r.raw, { code: r.code });

  /* ---- 4 the shop's pages: popular items in every row (mistake 2), then discounted */
  await startDev();
  record('dev1', dev.buf);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  try {
    const p = await browser.newPage();
    await p.setViewport({ width: 1920, height: 1000 });
    let at = mark();
    await p.goto(BASE + '/products/mug-1', { waitUntil: 'networkidle0' });
    await snap(p, 'mug1');
    log('mug-1 bought row', (await list(p, '#bought')).join(' / '));
    await p.goto(BASE + '/products/pan-1', { waitUntil: 'networkidle0' });
    await snap(p, 'pan1');
    log('pan-1 bought row', (await list(p, '#bought')).join(' / '));
    await wait(300);
    record('devPages1', since(at));

    let n = readyCount();
    at = mark();
    ST.apply(2, WORK);
    await restarted(n);
    record('devRestart2', since(at));
    r = await npm('eval');
    record('eval2', r.raw, { code: r.code });
    at = mark();
    await p.goto(BASE + '/products/mug-1', { waitUntil: 'networkidle0' });
    await snap(p, 'mug2');
    log('mug-1 bought row', (await list(p, '#bought')).join(' / '));
    await p.goto(BASE + '/products/pan-1', { waitUntil: 'networkidle0' });
    await snap(p, 'pan2');

    /* ---- 5 a product not sold yet (no history): empty rows; the embeddings; the hybrid */
    await p.goto(BASE + '/products/blend-1', { waitUntil: 'networkidle0' });
    await snap(p, 'blend2');
    await wait(300);
    record('devPages2', since(at));
    r = await npm('embed');
    record('embed', r.raw, { code: r.code });
    r = await run('npm', ['run', 'similar', '--', 'blend-1']);
    record('simBlend', r.raw, { code: r.code });
    n = readyCount();
    at = mark();
    ST.apply(3, WORK);
    await restarted(n);
    record('devRestart3', since(at));
    r = await npm('eval');
    record('eval3', r.raw, { code: r.code });
    at = mark();
    await p.goto(BASE + '/products/blend-1', { waitUntil: 'networkidle0' });
    await snap(p, 'blend3');
    log('blend-1 rows', (await list(p, '#viewed')).join(' / '), '|', (await list(p, '#bought')).join(' / '));

    /* ---- 6 a member: an out-of-stock item and a tool already bought (mistake 3), then not shown */
    await p.goto(BASE + '/products/dripper-2', { waitUntil: 'networkidle0' });
    await snap(p, 'drip3');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click('a.member.login')]);
    await snap(p, 'drip3m');
    log('dripper-2 (member) bought row', (await list(p, '#bought')).join(' / '));
    await wait(300);
    record('devPages3', since(at));
    n = readyCount();
    at = mark();
    ST.apply(4, WORK);
    await restarted(n);
    record('devRestart4', since(at));
    r = await npm('test');
    record('test4', r.raw, { code: r.code });
    at = mark();
    await p.reload({ waitUntil: 'networkidle0' });
    await snap(p, 'drip4m');
    log('dripper-2 (member) bought row', (await list(p, '#bought')).join(' / '));
    await wait(300);
    record('devPages4', since(at));
  } finally {
    await browser.close();
    if (dev) stop(dev);
    ST.apply(4, WORK);
  }

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/ai-ec-recommend/capture-app.js from the real project (project/ run at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.mug1, favicon: null, titles: TITLES, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'screens', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(WORK, '..', 'capture-partial.json'), JSON.stringify({ RUNS, TITLES, pages: Object.keys(PAGES), dev: dev && dev.buf.slice(-4000) }, null, 1)); } catch (x) { /* ignore */ }
  try { if (dev) stop(dev); ST.apply(4, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
