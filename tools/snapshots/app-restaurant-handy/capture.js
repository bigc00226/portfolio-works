/*
 * The REAL runs of the app-restaurant-handy video (a self-developed demo with fictional data): the .NET 10 "MAUI Blazor
 * Hybrid and Web App" solution in project/ (the UI in the shared Razor class library Handy.Shared; Handy.Web = the
 * store's server running the same UI with Blazor Server + EF Core SQLite; Handy = the MAUI app for Android; xUnit +
 * bUnit) run in a working folder at each stage of the video (stages.js).
 *
 *   source /c/Users/Administrator/Documents/movie-work/toolchains/env.sh      # .NET SDK 10.0.404 + maui-android, Android SDK
 *   node tools/snapshots/app-restaurant-handy/capture.js [working folder]
 *
 * The phone screens are the shared Razor UI running in the Web app, opened at phone size (412 × 859) in headless
 * Chrome and captured as DOM + CSS by tools/mobile/capture.js (two tabs = two terminals). The MAUI app is built for
 * Android (dotnet build -f net10.0-android); it is not run (no device or emulator on this PC).
 *
 * Changed for the video: the working folder's path → C:\dev\order-handy; MSBuild's terminal logger on
 * (MSBUILDTERMINALLOGGER=on) and the console colours kept, as in VS Code's terminal; the store's clock (APP_NOW) set
 * at each start of the server to the video's time; the server is stopped with a real Ctrl+C (ctrlc.ps1).
 * Writes public/videos/app-restaurant-handy/js/runs.js (window.RUNS) and js/app-snapshot.js (window.APP_SNAPSHOT).
 */
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const MC = require(path.join(ROOT, 'tools/mobile/capture'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/app-restaurant-handy/order-handy');
const OUT = path.join(ROOT, 'public/videos/app-restaurant-handy/js');
const BASE = 'http://localhost:4731';
const SHOWN = 'C:\\dev\\order-handy';
const ENV = { ...process.env, MSBUILDTERMINALLOGGER: 'on', DOTNET_SYSTEM_CONSOLE_ALLOW_ANSI_COLOR_REDIRECTION: '1', Logging__Console__FormatterOptions__ColorBehavior: 'Enabled' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);

/* ------------------------------------------------------------------ terminal output → HTML */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = (() => {
  const w = WORK.replace(/\//g, '\\');
  return [[w, SHOWN], [w.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')]].map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
})();
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, () => to), s);
const CLS = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tbl', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tbl', 95: 'tm', 96: 'tc', 97: 'tw2' };
const BG = { 41: 'tbr', 42: 'tbg', 43: 'tby', 44: 'tbb', 46: 'tbc', 101: 'tbr', 102: 'tbg', 103: 'tby' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function toHtml(raw) {
  const text = shownPaths(raw).replace(/\x1b\][\s\S]*?(?:\x07|\x1b\\)/g, '').replace(/\r+\n/g, '\n');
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
const record = (key, raw, hhmm, extra = {}) => { RUNS[key] = { html: toHtml(raw), at: hhmm, ...extra }; log(key, `${RUNS[key].html.length} lines`, extra.code != null ? `code ${extra.code}` : ''); };
function decode(buf) {
  const u = buf.toString('utf8');
  if (!u.includes('\uFFFD')) return u;
  try { return new TextDecoder('shift_jis').decode(buf); } catch (e) { return u; }
}

/* ------------------------------------------------------------------ commands */
function dotnet(args) {
  return new Promise((resolve) => {
    const p = spawn('dotnet', args, { cwd: WORK, env: ENV });
    const chunks = [];
    p.stdout.on('data', (d) => chunks.push(d));
    p.stderr.on('data', (d) => chunks.push(d));
    p.on('close', (code) => resolve({ code, raw: decode(Buffer.concat(chunks)) }));
  });
}
async function expectCode(key, r, ok, hhmm) {
  record(key, r.raw, hhmm, { code: r.code });
  if ((r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got code ${r.code}\n${r.raw.slice(-3000)}`);
}
/* dotnet run in a console of its own (Start-Process; output in files) so that a real Ctrl+C can stop it */
const LOGS = path.join(WORK, '..', 'run-logs');
let runN = 0;
const readBuf = (f) => { try { return fs.readFileSync(f); } catch (e) { return Buffer.alloc(0); } };
async function runStart(appNow) {
  fs.mkdirSync(LOGS, { recursive: true });
  const n = ++runN, out = path.join(LOGS, `run${n}.out`), err = path.join(LOGS, `run${n}.err`), pidFile = path.join(LOGS, `run${n}.pid`);
  const ps = `$p = Start-Process -FilePath dotnet -ArgumentList 'run','--project','Handy.Web' -WorkingDirectory '${WORK}' -WindowStyle Hidden -PassThru -RedirectStandardOutput '${out}' -RedirectStandardError '${err}'; Set-Content -Path '${pidFile}' -Value $p.Id`;
  spawnSync('powershell', ['-NoProfile', '-Command', ps], { env: { ...ENV, APP_NOW: appNow }, windowsHide: true, stdio: 'ignore', timeout: 60000 });
  const pid = Number(fs.readFileSync(pidFile, 'utf8').trim());
  const s = { pid, get buf() { return decode(Buffer.concat([readBuf(out), readBuf(err)])); } };
  for (let i = 0; i < 720 && !/Content root path/.test(s.buf); i++) await wait(250);
  if (!/Content root path/.test(s.buf)) throw new Error('dotnet run did not start:\n' + s.buf);
  await wait(800);
  return s;
}
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return false; } };
async function runStop(s, key, hhmm) {
  const at = s.buf.length;
  spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'ctrlc.ps1'), String(s.pid)], { stdio: 'ignore', windowsHide: true, timeout: 60000 });
  for (let i = 0; i < 120 && alive(s.pid); i++) await wait(250);
  await wait(500);
  if (key) record(key, s.buf.slice(at), hhmm);
  if (alive(s.pid)) { log('dotnet run did not stop on Ctrl+C → taskkill'); stop(s); }
}
function stop(s) { try { if (s) execSync(`taskkill /pid ${s.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } }
let app = null;

/* ------------------------------------------------------------------ phone screens (Blazor Server, real clicks) */
async function open(page, url) {
  await page.bringToFront();
  for (let i = 0; ; i++) {
    try { await page.goto(BASE + url, { waitUntil: 'networkidle2' }); break; } catch (e) { if (i > 40) throw e; await wait(1500); }
  }
  await page.waitForFunction(() => window.Blazor && document.querySelector('.page'), { timeout: 60000 });
  await wait(2000);
}
const T = { after: 1100 };

async function main() {
  ST.apply(0, WORK);
  for (const f of ['handy.db', 'handy.db-shm', 'handy.db-wal']) fs.rmSync(path.join(WORK, 'Handy.Web', f), { force: true });
  let r = await dotnet(['build', 'Handy.Tests']); // warm-up (not shown)
  if (r.code !== 0) throw new Error('build: ' + r.raw.slice(-3000));

  /* ---- 1 the database (11:44) */
  r = await dotnet(['ef', 'database', 'update', '--project', 'Handy.Web']);
  await expectCode('ef1', r, true, '11:44');

  /* ---- 2 the shared UI in the Web app at phone size (11:56) */
  app = await runStart('2026-11-12T11:56');
  record('run1', app.buf, '11:56');
  const cap = await MC.start({ id: 'app-restaurant-handy', global: 'APP_SNAPSHOT', file: 'app-snapshot.js', assets: 'assets/app', source: 'the shared Razor UI (Handy.Shared) running in the Web app (Blazor Server), at phone size (tools/mobile/capture.js)' });
  // two tabs (two terminals): a click on a background tab hangs in headless Chrome, so the tab comes to the front first
  const tap0 = cap.tap.bind(cap), capture0 = cap.capture.bind(cap);
  cap.tap = async (page, what, o) => { await page.bringToFront(); return tap0(page, what, o); };
  cap.capture = async (page, key, o) => { await page.bringToFront(); return capture0(page, key, o); };
  try {
    const p1 = await cap.page({ width: 412, height: 859 });
    await open(p1, '/');
    await cap.capture(p1, 'tables0', { url: '/' });
    await cap.tap(p1, '卓 2', T);
    await cap.capture(p1, 'table2');
    await cap.tap(p1, '生ビール', T);
    await cap.capture(p1, 'table2b1');
    await cap.tap(p1, '生ビール', T);
    await cap.capture(p1, 'table2b2');
    await cap.tap(p1, 'フード', T);
    await cap.capture(p1, 'table2food');
    await cap.tap(p1, '唐揚げ', T);
    await cap.capture(p1, 'table2cart');
    await cap.tap(p1, '送信（キッチン・ドリンクへ）', T);
    await cap.capture(p1, 'table2sent');
    await cap.tap(p1, '伝票', T);
    await cap.capture(p1, 'slips2');
    await open(p1, '/table/6');
    await cap.capture(p1, 'table6bug');

    /* ---- 3 飲み放題: counted from the time it was ordered (12:10–12:21) */
    r = await dotnet(['test', 'Handy.Tests', '--filter', '飲み放題']);
    await expectCode('tDrink1', r, false, '12:10');
    ST.apply(1, WORK);
    await runStop(app, 'stop1', '12:17'); // the tests build Handy.Web too: its bin is in use while the server runs
    r = await dotnet(['test', 'Handy.Tests', '--filter', '飲み放題']);
    await expectCode('tDrink2', r, true, '12:18');
    app = await runStart('2026-11-12T12:21');
    record('run2', app.buf, '12:21');
    await open(p1, '/table/6');
    await cap.capture(p1, 'table6ok');
    await open(p1, '/');
    await cap.capture(p1, 'tables1');

    /* ---- 4 割り勘: the shares do not add up (12:30–12:47) */
    await open(p1, '/table/6/bill');
    await cap.capture(p1, 'bill6bug');
    r = await dotnet(['test', 'Handy.Tests', '--filter', '割り勘']);
    await expectCode('tSplit1', r, false, '12:36');
    ST.apply(2, WORK);
    await runStop(app, 'stop2', '12:43');
    r = await dotnet(['test', 'Handy.Tests', '--filter', '割り勘']);
    await expectCode('tSplit2', r, true, '12:44');
    app = await runStart('2026-11-12T12:46');
    record('run3', app.buf, '12:46');
    await open(p1, '/table/6/bill');
    await cap.capture(p1, 'bill6ok');
    await p1.bringToFront();
    await p1.click('.bill label.line:nth-of-type(3) input');
    await wait(1100);
    await cap.capture(p1, 'bill6sep');

    /* ---- 5 two terminals on one table: an order lost (12:55–13:20) */
    const p2 = await cap.page({ width: 412, height: 859 });
    await open(p1, '/table/3');
    await cap.capture(p1, 'c1a');
    await open(p2, '/table/3?t=2');
    await cap.capture(p2, 'c2a');
    await cap.tap(p1, 'ハイボール', T);
    await cap.capture(p1, 'c1h1');
    await cap.tap(p1, 'ハイボール', T);
    await cap.capture(p1, 'c1cart');
    await cap.tap(p1, '送信（キッチン・ドリンクへ）', T);
    await cap.capture(p1, 'c1sent');
    await cap.tap(p2, 'フード', T);
    await cap.capture(p2, 'c2food');
    await cap.tap(p2, '枝豆', T);
    await cap.capture(p2, 'c2cart');
    await cap.tap(p2, '送信（キッチン・ドリンクへ）', T);
    await cap.capture(p2, 'c2sent');
    await open(p1, '/table/3');
    await cap.capture(p1, 'c1reload');
    await cap.tap(p1, '伝票', T);
    await cap.capture(p1, 'c1slips');
    r = await dotnet(['test', 'Handy.Tests', '--filter', 'TwoTerminals']);
    await expectCode('tTwo1', r, false, '13:05');
    ST.apply(3, WORK);
    await runStop(app, 'stop3', '13:12');
    r = await dotnet(['test', 'Handy.Tests', '--filter', 'TwoTerminals']);
    await expectCode('tTwo2', r, true, '13:13');
    app = await runStart('2026-11-12T13:15');
    record('run4', app.buf, '13:15');
    await open(p1, '/table/3');
    await cap.capture(p1, 'r1a');
    await open(p2, '/table/3?t=2');
    await cap.capture(p2, 'r2a');
    await cap.tap(p1, 'ハイボール', T);
    await cap.capture(p1, 'r1h1');
    await cap.tap(p1, 'ハイボール', T);
    await cap.capture(p1, 'r1cart');
    await cap.tap(p1, '送信（キッチン・ドリンクへ）', T);
    await cap.capture(p1, 'r1sent');
    await cap.tap(p2, '烏龍茶', T);
    await cap.capture(p2, 'r2cart');
    await cap.tap(p2, '送信（キッチン・ドリンクへ）', T);
    await cap.capture(p2, 'r2retry');
    await open(p1, '/table/3');
    await cap.capture(p1, 'r1reload');
  } finally {
    await cap.finish();
  }

  /* ---- 6 every test, the Android build (13:32–13:36) */
  r = await dotnet(['test', 'Handy.Tests']);
  await expectCode('tAll', r, true, '13:32');
  await runStop(app, null);
  r = await dotnet(['build', 'Handy', '-f', 'net10.0-android']);
  await expectCode('android1', r, false, '13:36');
  ST.apply(4, WORK);
  r = await dotnet(['build', 'Handy', '-f', 'net10.0-android']);
  await expectCode('android2', r, true, '13:41');

  execSync('dotnet build-server shutdown', { cwd: WORK, env: ENV, stdio: 'ignore' });
  ST.apply(4, WORK);
  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/app-restaurant-handy/capture.js from the real runs (project/ run at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  log('done', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(WORK, '..', 'capture-partial.json'), JSON.stringify({ RUNS, app: app && app.buf.slice(-8000) }, null, 1)); } catch (x) { /* ignore */ }
  stop(app);
  try { execSync('dotnet build-server shutdown', { cwd: WORK, env: ENV, stdio: 'ignore' }); } catch (x) { /* ignore */ }
  try { ST.apply(4, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
