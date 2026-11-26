/*
 * The REAL runs of the sys-approval-workflow video (a self-developed demo project with fictional data): the app in
 * project/ (Next.js 16.4 + pg, PostgreSQL = PGlite 0.6 served over the PostgreSQL protocol by pglite-server) run in a
 * working folder at each stage of the video (stages.js). Every command's terminal output and every app screen in the
 * video comes from these runs.
 *
 *   node tools/snapshots/sys-approval-workflow/capture-app.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/sys-approval-workflow/approval-flow) holds the
 * project's dependencies: pg, PGlite and pglite-socket installed there (pure JavaScript / WebAssembly); next / react
 * resolved through a junction to the movie project's node_modules (nothing is installed in the movie project).
 * Ports 4640 (the app) and 4641 (the database server) must be free.
 *
 * The app's clock (lib/clock.ts) is set before each part through the app's development endpoint /api/dev/clock, so the
 * dates and times the app writes match the video's clock; those requests of the capture itself are left out of the
 * dev server's log in the video. The user is switched through the app's own form (開発用ユーザー → /api/dev/login).
 *
 * Writes public/videos/sys-approval-workflow/js/runs.js (window.RUNS: each command's output as terminal HTML) and
 * public/videos/sys-approval-workflow/js/site-snapshot.js (window.SITE_SNAPSHOT: the app's screens, DOM + CSS, scripts
 * removed). Changed for the video: the working folder's path → C:\dev\approval-flow (the project path VS Code shows);
 * the Network address `next dev` prints is wrapped in .pii (blurred).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/sys-approval-workflow/approval-flow');
const OUT = path.join(ROOT, 'public/videos/sys-approval-workflow/js');
const BASE = 'http://localhost:4640';
const SHOWN = 'C:\\dev\\approval-flow';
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
/** raw output (ANSI colors) → lines of HTML with the kit's terminal classes */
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
  // the machine's own network address (next dev's "Network:" line): blurred
  return lines.map((l) => l.replace(/\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})(:\d+)?/g, (all, ip, port) => (ip.startsWith('127.') ? all : `<span class="pii">${ip}</span>${port || ''}`)));
}
const RUNS = {};
const record = (key, raw, extra = {}) => { RUNS[key] = { html: toHtml(raw), ...extra }; log(key, `${RUNS[key].html.length} lines`); };

/* ------------------------------------------------------------------ commands */
function npm(script) {
  return new Promise((resolve) => {
    const p = spawn('npm', ['run', script], { cwd: WORK, env: ENV, shell: true });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf }));
  });
}
/** a long-running npm script (the database server, the dev server): its output kept while it runs */
async function server(script, ready) {
  const p = spawn('npm', ['run', script], { cwd: WORK, env: ENV, shell: true });
  const s = { p, buf: '' };
  p.stdout.on('data', (d) => (s.buf += d));
  p.stderr.on('data', (d) => (s.buf += d));
  for (let i = 0; i < 240 && !ready.test(s.buf); i++) await wait(250);
  if (!ready.test(s.buf)) throw new Error(`npm run ${script} did not start:\n` + s.buf);
  await wait(600);
  return s;
}
function stop(s) { try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ } }
let dbs = null, dev = null;
const DB_READY = /listening on/, DEV_READY = /Ready in/;
const mark = () => ({ dev: dev ? dev.buf.length : 0, db: dbs ? dbs.buf.length : 0 });
// the capture's own requests (the app's clock) are not part of the video's log
const since = (at, s = 'dev') => (s === 'dev' ? dev.buf.slice(at.dev) : dbs.buf.slice(at.db)).split('\n').filter((l) => !/\/api\/dev\/clock/.test(l)).join('\n');
/** the app's clock (lib/clock.ts) set to the video's time */
async function clock(hhmm) {
  const r = await fetch(`${BASE}/api/dev/clock`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ at: `2026-11-10T${hhmm}:00+09:00` }) });
  log('clock', hhmm, (await r.json()).now);
}

/* ------------------------------------------------------------------ screens */
const PAGES = {}, CSS = {}, TITLES = {};
function clean(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<link\b[^>]*\b(?:rel="(?:preload|modulepreload)"|as="script")[^>]*>/g, '')
    .replace(/<nextjs-portal\b[\s\S]*?<\/nextjs-portal>/g, '')
    .replace(/<next-route-announcer\b[\s\S]*?<\/next-route-announcer>/g, '')
    .replace(/<link\b[^>]*\brel="icon"[^>]*>/g, '')
    .replace(/<style>@font-face\{font-family:'__nextjs-[\s\S]*?<\/style>/g, '')
    .replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/g, (tag) => tag.replace(/\bhref="(\/_next\/[^"?]+)(?:\?[^"]*)?"/, 'href="app$1"'));
}
/** goto (or reload) and wait until the page stays put: next dev reloads a page once after its first compile */
async function settle(p) {
  let navs = 0;
  const onNav = (f) => { if (f === p.mainFrame()) navs++; };
  p.on('framenavigated', onNav);
  for (let i = 0; i < 8; i++) {
    const n = navs;
    await wait(2200);
    if (navs === n) break;
    await p.waitForNetworkIdle({ idleTime: 500 }).catch(() => null);
  }
  p.off('framenavigated', onNav);
}
async function load(p, url) {
  await p.goto(url, { waitUntil: 'networkidle0' });
  await settle(p);
}
async function snap(page, key) {
  await wait(300);
  const r = await page.evaluate(async () => {
    document.querySelectorAll('input, textarea').forEach((i) => { if (i.tagName === 'TEXTAREA') i.textContent = i.value; else i.setAttribute('value', i.value); });
    document.querySelectorAll('select').forEach((s) => [...s.options].forEach((o) => (o.selected ? o.setAttribute('selected', '') : o.removeAttribute('selected'))));
    const css = {};
    for (const l of document.querySelectorAll('link[rel="stylesheet"]')) {
      const h = l.getAttribute('href');
      if (/^\/_next\//.test(h)) css[h] = await fetch(h).then((x) => x.text());
    }
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, title: document.title, url: location.pathname };
  });
  for (const [h, t] of Object.entries(r.css)) CSS['app' + h.replace(/\?.*$/, '')] = t;
  PAGES[key] = { pc: clean(r.html) };
  TITLES[key] = r.title;
  log('screen', key, r.url, r.title, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}
/** the user switched through the app's own form (開発用ユーザー) */
async function switchUser(p, id) {
  await p.select('#devUser', id);
  await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }), p.click('.hd-dev button')]);
  await wait(500);
}
const steps = (p, n) => p.waitForFunction((k) => document.querySelectorAll('.nf-route .rt li[data-step]').length === k, { timeout: 150000 }, n);
async function routeIs(p, text) {
  await p.waitForFunction((t) => (document.querySelector('.nf-route .rt') || {}).textContent?.includes(t), { timeout: 150000 }, text);
  await wait(300);
}
async function typeIn(p, sel, text) { await p.click(sel); await p.type(sel, text, { delay: 25 }); }

async function main() {
  // the finished project → the working folder at stage 0 (as first written); a new database
  fs.rmSync(path.join(WORK, '.next'), { recursive: true, force: true });
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  fs.mkdirSync(path.join(WORK, 'data'), { recursive: true });
  ST.apply(0, WORK);

  /* ---- 1 the database server, the tables and the development data */
  dbs = await server('db', DB_READY);
  record('db1', dbs.buf);
  let at = mark();
  let r = await npm('db:reset');
  record('dbReset', r.raw, { code: r.code });
  await wait(300);
  record('dbLog1', since(at, 'db'));

  /* ---- 2 the route: the unit test fails (100 万円ちょうど), then passes */
  r = await npm('test');
  record('test1', r.raw, { code: r.code });
  ST.apply(1, WORK);
  r = await npm('test');
  record('test2', r.raw, { code: r.code });

  /* ---- 3 the dev server; a request through the screens (stage 1) */
  dev = await server('dev', DEV_READY);
  record('dev1', dev.buf);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  try {
    const p = await browser.newPage();
    await p.setViewport({ width: 1920, height: 1000 });
    p.setDefaultTimeout(150000);
    p.setDefaultNavigationTimeout(240000);
    await clock('16:41');
    at = mark();
    await load(p, BASE + '/inbox');
    await snap(p, 'home0');
    await switchUser(p, 'nakamura');
    await snap(p, 'inboxN');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }).catch(() => null), p.click('.hd-nav a[href="/requests/new"]')]);
    await p.waitForSelector('#title');
    await steps(p, 2);
    await settle(p);
    await steps(p, 2);
    await snap(p, 'new0');
    await typeIn(p, '#title', '展示会用ディスプレイ一式');
    await typeIn(p, '#amount', '1000000');
    await steps(p, 3);
    await snap(p, 'new1');
    await typeIn(p, '#reason', '11/20〜22 の産業展の自社ブースで使う 65 型ディスプレイ 2 台とスタンド。展示会のあとは本社の会議室で使う。');
    await snap(p, 'new2');
    await p.click('#submit');
    await p.waitForSelector('.rq-head');
    await wait(800);
    await snap(p, 'req1N');
    record('devNew', since(at));

    await clock('16:46');
    at = mark();
    await switchUser(p, 'yamada');
    await p.waitForSelector('.act-box');
    await snap(p, 'req1Y');
    await typeIn(p, '#comment', '展示会の準備、了解です。');
    await snap(p, 'req1Y1');
    await p.click('#approve');
    await p.waitForFunction(() => !document.querySelector('.act-box'), { timeout: 150000 });
    await wait(600);
    await snap(p, 'req1Y2');
    record('devApproveY', since(at));

    /* ---- 4 the 課長's own request: the route preview shows himself (stage 1), then the fix (stage 2) */
    await clock('16:55');
    at = mark();
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }).catch(() => null), p.click('.hd-nav a[href="/requests/new"]')]);
    await p.waitForSelector('#title');
    await steps(p, 2);
    await snap(p, 'newY0');
    await p.click('.nf-cat[data-cat="travel"]');
    await steps(p, 1);
    await typeIn(p, '#title', '大阪出張（展示会の打ち合わせ）');
    await typeIn(p, '#amount', '86400');
    await routeIs(p, '山田');
    await snap(p, 'newY1');
    record('devNewY1', since(at));

    ST.apply(2, WORK);
    r = await npm('test');
    record('test3', r.raw, { code: r.code });
    await wait(2500);
    await clock('17:03');
    at = mark();
    // the form keeps what was typed: 物品購入 → 出張 again makes it ask for the route again
    await p.click('.nf-cat[data-cat="purchase"]');
    await steps(p, 2); // 課長自身の物品購入：部長 → 経理
    await p.click('.nf-cat[data-cat="travel"]');
    await routeIs(p, '佐藤');
    await snap(p, 'newY2');
    await typeIn(p, '#reason', '産業展の会場（大阪）での打ち合わせ。新幹線と 1 泊。');
    await p.click('#submit');
    await p.waitForSelector('.rq-head');
    await wait(800);
    await snap(p, 'req2Y');
    record('devNewY2', since(at));

    /* ---- 5 the 部長's step approved by the 部長 and the deputy at once: a step skipped (mistake 3) */
    await clock('17:10');
    await wait(1500);
    let tries = 0;
    do {
      if (tries) await wait(3000);
      tries++;
      at = mark();
      r = await npm('test:race');
    } while (r.code === 0 && tries < 8);
    record('race1', r.raw, { code: r.code, tries });
    if (r.code === 0) throw new Error('the race did not show in 8 runs');
    await wait(400);
    record('devRace1', since(at));

    // the fix: requests.version (002) checked in the transaction → 409
    ST.apply(3, WORK);
    await wait(3000);
    at = mark();
    r = await npm('db:migrate');
    record('migrate', r.raw, { code: r.code });
    record('dbLog2', since(at, 'db'));
    at = mark();
    r = await npm('test:race');
    record('race2', r.raw, { code: r.code });
    await wait(400);
    record('devRace2', since(at));
    // the fix holds on every run: checked, not shown
    const checks = [];
    for (let i = 0; i < 3; i++) { await wait(2000); checks.push((await npm('test:race')).code); }
    RUNS.race2.checks = checks;
    if (r.code !== 0 || checks.some((c) => c !== 0)) throw new Error('the fixed race test failed: ' + JSON.stringify([r.code, ...checks]));

    /* ---- 6 the deputy approves, then 経理: 決裁 (stage 3) */
    await clock('17:26');
    at = mark();
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }).catch(() => null), p.click('.hd-nav a[href="/inbox"]')]);
    await snap(p, 'inboxY');
    await switchUser(p, 'kato');
    await snap(p, 'inboxK');
    await Promise.all([p.waitForNavigation({ waitUntil: 'networkidle0' }).catch(() => null), p.click('tr[data-id="1"] a.ttl')]);
    await p.waitForSelector('.act-box');
    await wait(500);
    await snap(p, 'req1K');
    await typeIn(p, '#comment', '佐藤部長の出張中のため、代理で承認します。');
    await snap(p, 'req1K1');
    await p.click('#approve');
    await p.waitForFunction(() => !document.querySelector('.act-box'), { timeout: 150000 });
    await wait(600);
    await snap(p, 'req1K2');
    record('devKato', since(at));

    await clock('17:31');
    at = mark();
    await switchUser(p, 'suzuki');
    await p.waitForSelector('.act-box');
    await snap(p, 'req1S');
    await typeIn(p, '#comment', '予算の範囲内です。');
    await snap(p, 'req1S1');
    await p.click('#approve');
    await p.waitForFunction(() => !document.querySelector('.act-box'), { timeout: 150000 });
    await wait(600);
    await snap(p, 'req1S2');
    record('devSuzuki', since(at));
  } finally {
    await browser.close();
    if (dev) stop(dev);
    if (dbs) stop(dbs);
    ST.apply(3, WORK);
  }

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/sys-approval-workflow/capture-app.js from the real app (project/ run at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.home0, favicon: null, titles: TITLES, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'screens', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(WORK, '..', 'capture-partial.json'), JSON.stringify({ RUNS, TITLES, pages: Object.keys(PAGES), dev: dev && dev.buf.slice(-4000), db: dbs && dbs.buf.slice(-2000) }, null, 1)); } catch (x) { /* ignore */ }
  try { if (dev) stop(dev); if (dbs) stop(dbs); ST.apply(3, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
