/*
 * The REAL runs of the sys-fleet-geofence video (a self-developed demo project with fictional data): the Rust workspace in
 * project/ (geofence: rstar + the tracker; fleetd: Axum + tokio-postgres; PostgreSQL = PGlite served by pglite-server)
 * run in a working folder at each stage of the video (stages.js). Every command's terminal output and every screen of
 * the map page comes from these runs.
 *
 *   node tools/snapshots/sys-fleet-geofence/capture-app.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/sys-fleet-geofence/fleet-geofence) keeps
 * cargo's target/ (built once, then only the changed crates) and node_modules for pglite-server. Ports 4744 (fleetd)
 * and 4745 (the development database) must be free. Rust comes from movie-work/toolchains (1.100, GNU host). The
 * simulator's device time is 2026-11-12 20:00–20:40 (synthetic), so no clock needs to be set. The working folder's
 * path is shown as C:\dev\fleet-geofence.
 *
 * Writes public/videos/sys-fleet-geofence/js/runs.js (window.RUNS) and js/site-snapshot.js (window.SITE_SNAPSHOT).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/sys-fleet-geofence/fleet-geofence');
const OUT = path.join(ROOT, 'public/videos/sys-fleet-geofence/js');
const BASE = 'http://localhost:4744';
const SHOWN = 'C:\\dev\\fleet-geofence';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const TW = 'C:\\Users\\Administrator\\Documents\\movie-work\\toolchains';
const ENV = (() => {
  const e = { ...process.env };
  const pk = Object.keys(e).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
  e[pk] = `${TW}\\rust\\cargo\\bin;${e[pk]}`;
  Object.assign(e, {
    RUSTUP_HOME: `${TW}\\rust\\rustup`, CARGO_HOME: `${TW}\\rust\\cargo`, CARGO_TERM_COLOR: 'always', FORCE_COLOR: '1',
    CARGO_TARGET_X86_64_PC_WINDOWS_GNU_LINKER: `${TW}\\rust\\rustup\\toolchains\\stable-x86_64-pc-windows-gnu\\lib\\rustlib\\x86_64-pc-windows-gnu\\bin\\self-contained\\x86_64-w64-mingw32-gcc.exe`,
  });
  delete e.NO_COLOR;
  return e;
})();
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
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function toHtml(raw) {
  const text = shownPaths(raw).replace(/\r\n/g, '\n').replace(/\x1b\][^\x07]*\x07/g, '');
  let bold = false, fg = null;
  const lines = [''];
  const cls = () => [bold && 'tb', fg].filter(Boolean).join(' ');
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
      if (c === 0) { bold = false; fg = null; } else if (c === 1) bold = true; else if (c === 22) bold = false; else if (c === 39) fg = null; else if (CLS[c]) fg = CLS[c];
    }
  }
  put(text.slice(last));
  // cargo's progress bar ("Building [===>  ] 12/40") is redrawn in place: keep only finished lines
  return lines.filter((l) => !/Building <\/span>\[|Building \[/.test(l.replace(/<[^>]+>/g, '')) || /Finished/.test(l)).filter((l, i, a) => !(l === '' && i === a.length - 1));
}
const RUNS = {};
const record = (key, raw, at, extra = {}) => {
  RUNS[key] = { html: toHtml(raw), at, ...extra };
  log(key, `${RUNS[key].html.length} lines`, extra.code != null ? `code ${extra.code}` : '');
};

/* ------------------------------------------------------------------ commands */
function run(cmd, args) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd: WORK, env: ENV, shell: true });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf }));
  });
}
async function server(cmd, args, ready) {
  const p = spawn(cmd, args, { cwd: WORK, env: ENV, shell: true });
  const s = { p, buf: '' };
  p.stdout.on('data', (d) => (s.buf += d));
  p.stderr.on('data', (d) => (s.buf += d));
  for (let i = 0; i < 2400 && !ready.test(s.buf); i++) await wait(250);
  if (!ready.test(s.buf)) throw new Error(`${cmd} ${args.join(' ')} did not start:\n` + s.buf);
  await wait(500);
  return s;
}
function stop(s) { if (s) try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ } }
function expect(key, r, ok, at) {
  record(key, r.raw, at, { code: r.code });
  if ((r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got code ${r.code}\n${r.raw.slice(-3000)}`);
}
let dbs = null, srv = null;
const cargo = (...a) => run('cargo', a);
/** the server started again on a new database: cargo run -p fleetd -- reset, then cargo run -p fleetd */
async function restart(key, at) {
  stop(srv);
  await wait(800);
  expect(key + 'Reset', await cargo('run', '-p', 'fleetd', '--', 'reset'), true, at);
  srv = await server('cargo', ['run', '-p', 'fleetd'], /fleetd: http/);
  record(key, srv.buf, at);
}

/* ------------------------------------------------------------------ screens */
const PAGES = {}, CSS = {}, TITLES = {};
function clean(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<link\b[^>]*\brel="icon"[^>]*>/g, '')
    .replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/g, (tag) => tag.replace(/\bhref="\/style\.css"/, 'href="app/style.css"'));
}
async function snap(page, key) {
  const r = await page.evaluate(async () => {
    const css = await fetch('/style.css').then((x) => x.text());
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, title: document.title };
  });
  CSS['app/style.css'] = r.css;
  PAGES[key] = { pc: clean(r.html) };
  TITLES[key] = r.title;
  log('screen', key, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}
/** the simulator run while the map page is open; screens taken when its output reaches each mark */
async function simulate(page, key, marks, at) {
  await page.goto(BASE + '/', { waitUntil: 'networkidle2' });
  await page.waitForFunction(() => document.getElementById('conn').classList.contains('on'));
  const mark = srv.buf.length;
  const p = spawn('cargo', ['run', '-p', 'fleetd', '--bin', 'sim'], { cwd: WORK, env: ENV, shell: true });
  let buf = '';
  p.stdout.on('data', (d) => (buf += d));
  p.stderr.on('data', (d) => (buf += d));
  const done = new Promise((r) => p.on('close', r));
  for (const [re, shot, ms] of marks) {
    for (let i = 0; i < 2400 && !re.test(buf); i++) await wait(100);
    await wait(ms || 700);
    await snap(page, shot);
  }
  const code = await done;
  record(key, buf, at, { code });
  record(key + 'Log', srv.buf.slice(mark), at);
}

async function main() {
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  fs.mkdirSync(path.join(WORK, 'data'), { recursive: true });
  ST.apply(0, WORK);

  /* ---- 1 the database, the tables (21:47) */
  dbs = await server('npm', ['run', 'db'], /listening on/i);
  record('db1', dbs.buf, '21:47');
  expect('reset1', await cargo('run', '-p', 'fleetd', '--', 'reset'), true, '21:48');

  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1000 });
    page.setDefaultTimeout(120000);

    /* ---- 2 stage 0 on the map: no enter / exit at all; the tests; the fix; the benchmark (22:01–22:12) */
    srv = await server('cargo', ['run', '-p', 'fleetd'], /fleetd: http/);
    record('srv0', srv.buf, '22:01');
    await simulate(page, 'sim0', [[/sim: 終わり/, 'map0', 900]], '22:02');
    expect('test0', await cargo('test', '-p', 'geofence'), false, '22:05');
    ST.apply(1, WORK);
    expect('test1', await cargo('test', '-p', 'geofence'), false, '22:09');
    expect('bench1', await cargo('bench', '-p', 'geofence'), true, '22:11');

    /* ---- 3 stage 1: flapping at the boundary (22:20–22:30) */
    await restart('srv1', '22:20');
    await simulate(page, 'sim1', [[/20:20 送信/, 'map1', 900]], '22:21');
    ST.apply(2, WORK);
    expect('test2', await cargo('test', '-p', 'geofence'), false, '22:29');

    /* ---- 4 stage 2: a late batch, a negative dwell (22:38–22:48) */
    await restart('srv2', '22:38');
    await simulate(page, 'sim2', [[/T-05：電波が戻った/, 'map2', 1500]], '22:39');
    ST.apply(3, WORK);
    expect('test3', await cargo('test', '-p', 'geofence'), true, '22:47');

    /* ---- 5 stage 3: the whole run (22:58–23:03) */
    await restart('srv3', '22:58');
    await simulate(page, 'sim3', [[/20:10 送信/, 'map3a'], [/20:20 送信/, 'map3b'], [/20:30 送信/, 'map3c'], [/sim: 終わり/, 'map3d', 1200]], '22:59');
  } finally {
    await browser.close();
  }
  expect('testAll', await cargo('test'), true, '23:02');
  stop(srv);
  stop(dbs);
  ST.apply(3, WORK);

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/sys-fleet-geofence/capture-app.js from the real app (project/ run at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.map0, favicon: null, titles: TITLES, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'screens', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  try { stop(srv); stop(dbs); ST.apply(3, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
