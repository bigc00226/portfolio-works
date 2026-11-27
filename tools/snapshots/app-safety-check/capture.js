/*
 * The REAL runs of the app-safety-check video (a self-developed demo project with fictional data): the Kotlin
 * Multiplatform project in project/ (shared logic in commonMain, a Ktor server, a Compose Multiplatform app) built and
 * run with Gradle at each stage of the video (stages.js). Every command's output, every admin-page screen (the page
 * as its WebSocket left it) and every app screen in the video comes from these runs.
 *
 *   node tools/snapshots/app-safety-check/capture.js [working folder]
 *
 * - The server runs with `gradlew :server:run` (port 4725). ANPI_CLOCK starts its clock at the video's time, and
 *   POST /dev/clock moves it on to the reminder times (dev only; the code is in the project).
 * - The 気象庁 sample (震度速報, official sample of the 防災情報XML technical material) is posted with curl.exe.
 * - The app's screens: Compose's desktop UI test runner renders the real composables (ScreenTour in composeApp's
 *   desktopTest): it taps and types through Compose's input system as employee E1023, the app calls the running
 *   server, and each screen is saved as a PNG with the positions of its tappable parts.
 * - The other employees' answers (fictional) are posted to the same API by this script.
 * - Log times are moved to the video's time of each command (per server-log segment); durations and order stay.
 *
 * Writes public/videos/app-safety-check/js/runs.js, js/site-snapshot.js (admin pages), js/app-snapshot.js and
 * assets/app/*.png (then: npm run webp -- app-safety-check).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/app-safety-check/anpi');
const VID = path.join(ROOT, 'public/videos/app-safety-check');
const OUT = path.join(VID, 'js');
const BASE = 'http://localhost:4725';
const SHOWN = 'C:\\dev\\anpi';
const DAY = '2026-11-01';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const TW = 'C:\\Users\\Administrator\\Documents\\movie-work\\toolchains';
const SCREENS = path.join(WORK, '..', 'screens');
const ENV = (() => {
  const e = { ...process.env };
  const pk = Object.keys(e).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
  e[pk] = `${TW}\\jdk-21\\bin;${e[pk]}`;
  Object.assign(e, { JAVA_HOME: `${TW}\\jdk-21`, GRADLE_USER_HOME: `${TW}\\gradle-home` });
  delete e.ANPI_CLOCK;
  return e;
})();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);

/* ------------------------------------------------------------------ the video's clock */
const at = (hhmmss) => Date.parse(`${DAY}T${hhmmss.length === 5 ? hhmmss + ':00' : hhmmss}+09:00`);
const iso = (hhmmss) => `${DAY}T${hhmmss.length === 5 ? hhmmss + ':00' : hhmmss}+09:00`;
const pad = (n, w = 2) => String(n).padStart(w, '0');
function shift(raw, delta) {
  return raw.replace(/(?<!\d)(\d{2}):(\d{2}):(\d{2})\.(\d{3})(?!\d)/g, (m, h, mi, s, ms) => {
    let t = ((+h * 60 + +mi) * 60 + +s) * 1000 + +ms + delta;
    t = ((t % 86400000) + 86400000) % 86400000;
    return `${pad(Math.floor(t / 3600000))}:${pad(Math.floor(t / 60000) % 60)}:${pad(Math.floor(t / 1000) % 60)}.${pad(t % 1000, 3)}`;
  });
}

/* ------------------------------------------------------------------ terminal output → HTML */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = [[WORK.replace(/\//g, '\\'), SHOWN], [WORK.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')],
  [`${TW}\\gradle-home`, 'C:\\Users\\dev\\.gradle'], [`${TW}\\jdk-21`, 'C:\\Program Files\\Eclipse Adoptium\\jdk-21'],
  ['C:\\Users\\Administrator', 'C:\\Users\\dev'], ['C:/Users/Administrator', 'C:/Users/dev']].map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, to), s);
const CLS = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tbl', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tbl', 95: 'tm', 96: 'tc', 97: 'tw2' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function toHtml(raw) {
  const text = shownPaths(raw).replace(/\r+\n/g, '\n');
  let bold = false, fg = null;
  const lines = [''];
  const cls = () => [bold && 'tb', fg].filter(Boolean).join(' ');
  const put = (s) => s.split('\n').forEach((part, i) => {
    if (i) lines.push('');
    if (part.includes('\r')) { lines[lines.length - 1] = ''; part = part.split('\r').pop(); }
    if (!part) return;
    const c = cls();
    lines[lines.length - 1] += c ? `<span class="${c}">${escHtml(part)}</span>` : escHtml(part);
  });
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
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}
const RUNS = {}, RAW = {};
function record(key, raw, hhmmss, real) {
  const delta = real != null ? at(hhmmss) - real : 0;
  RAW[key] = { raw, hhmmss, real };
  RUNS[key] = { html: toHtml(shift(raw, delta)), at: hhmmss };
  log(key, `${RUNS[key].html.length} lines`);
}

/* ------------------------------------------------------------------ commands */
function run(cmd, args, env = {}) {
  return new Promise((resolve) => {
    const start = Date.now();
    const p = spawn(cmd, args, { cwd: WORK, env: { ...ENV, ...env }, shell: true });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf, start }));
  });
}
function expect(key, r, ok, hhmmss) {
  record(key, r.raw, hhmmss, r.start);
  if ((r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got ${r.code}\n${r.raw.slice(-3000)}`);
}
const gradle = (...a) => run('.\\gradlew.bat', a);
let srv = null;
/** the server (gradlew :server:run) with its clock starting at the video's time */
async function startServer(key, hhmmss) {
  const start = Date.now();
  const p = spawn('.\\gradlew.bat', [':server:run'], { cwd: WORK, env: { ...ENV, ANPI_CLOCK: iso(hhmmss) }, shell: true });
  srv = { p, buf: '', start, mark: 0, markAt: start };
  p.stdout.on('data', (d) => (srv.buf += d));
  p.stderr.on('data', (d) => (srv.buf += d));
  for (let i = 0; i < 600 && !/Responding at/.test(srv.buf); i++) await wait(250);
  if (!/Responding at/.test(srv.buf)) throw new Error('server did not start:\n' + srv.buf);
  await wait(500);
  record(key, srv.buf, hhmmss, start);
  srv.mark = srv.buf.length;
  srv.markAt = Date.now();
}
/** the server's log since the last segment, at the video's time `hhmmss` */
async function serverLog(key, hhmmss, until) {
  for (let i = 0; until && i < 40 && !until.test(srv.buf.slice(srv.mark)); i++) await wait(250); // a line the server logs a moment later (the 1 s reminder loop)
  await wait(700);
  record(key, srv.buf.slice(srv.mark), hhmmss, srv.markAt);
  srv.mark = srv.buf.length;
  srv.markAt = Date.now();
}
function freePort() {
  try {
    const out = execSync('netstat -ano', { encoding: 'utf8' });
    for (const l of out.split('\n')) {
      const m = l.match(/127\.0\.0\.1:4725\s+\S+\s+LISTENING\s+(\d+)/);
      if (m) execSync(`taskkill /PID ${m[1]} /T /F`, { stdio: 'ignore' });
    }
  } catch (e) { /* nothing listening */ }
}
async function stopServer() {
  if (srv) try { execSync(`taskkill /pid ${srv.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ }
  srv = null;
  await wait(2500);
  freePort();
  await wait(500);
}
const post = (p, body, type = 'application/json') => fetch(BASE + p, { method: 'POST', headers: { 'content-type': type }, body }).then((r) => r.text());
const clock = (hhmmss) => post('/dev/clock', iso(hhmmss), 'text/plain');
/** the 気象庁 sample posted with curl.exe (as in the video; -s keeps curl's progress meter out of a pipe) at the video's time */
async function jma(key, hhmmss) {
  await clock(hhmmss);
  const r = await run('curl.exe', ['-s', '-X', 'POST', '--data-binary', '"@samples/jma/32-35_07_02_100915_VXSE51.xml"', '-H', '"Content-Type: application/xml"', BASE + '/api/jma']);
  if (r.code !== 0) throw new Error(key + ': curl failed\n' + r.raw);
  record(key, r.raw, hhmmss, r.start);
}
/** the other employees' answers (fictional), through the same API as the app */
async function answers(list) {
  for (const [id, condition, canWork, comment] of list) {
    await post('/api/checks/1/answers', JSON.stringify({ employeeId: id, condition, canWork, comment: comment || '' }));
    await wait(120);
  }
}
const BATCH1 = [
  ['E1020', 'SAFE', true], ['E1021', 'SAFE', true], ['E1022', 'SAFE', true], ['E1024', 'SAFE', true], ['E1025', 'SAFE', false, '家の片付けがあるため、明日は休みます'],
  ['E1026', 'SAFE', true], ['E1027', 'SAFE', true],
  ['E1007', 'SAFE', true], ['E1008', 'SAFE', true], ['E1009', 'MINOR', false, '割れたガラスで足を切りました'], ['E1010', 'SAFE', true],
  ['E1028', 'SAFE', true], ['E1029', 'MINOR', true], ['E1030', 'SAFE', true],
  ['E1033', 'SAFE', true], ['E1035', 'SAFE', true], ['E1036', 'SERIOUS', false, '棚の下敷きになり、救急車を待っています'], ['E1037', 'SAFE', true], ['E1038', 'SAFE', true], ['E1044', 'SAFE', true],
];
const BATCH2 = [['E1011', 'SAFE', true], ['E1031', 'SAFE', true], ['E1039', 'SAFE', false], ['E1040', 'SAFE', true], ['E1045', 'SAFE', true]];

/* ------------------------------------------------------------------ the admin page (DOM as the WebSocket left it) */
const PAGES = {}, TITLES = {};
let browser = null, admin = null;
async function snapAdmin(key, until) {
  for (let i = 0; i < 80; i++) {
    if (await admin.evaluate(until)) break;
    await wait(250);
  }
  await wait(400);
  const r = await admin.evaluate(() => ({ html: '<!DOCTYPE html>' + document.documentElement.outerHTML, title: document.title }));
  PAGES[key] = { pc: r.html.replace(/<script\b[\s\S]*?<\/script>/g, '') };
  TITLES[key] = r.title;
  log('admin', key, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}
const kpi = (id, v) => new Function(`return document.getElementById('${id}') && document.getElementById('${id}').textContent === '${v}'`);
async function openAdmin() {
  if (admin) await admin.close();
  admin = await browser.newPage();
  await admin.setViewport({ width: 1920, height: 1000 });
  await admin.goto(BASE + '/admin', { waitUntil: 'load' });
}

/** a screen tour of the app (ScreenTour): phase answer | change, into SCREENS/<dir> */
const tour = (dir, phase) => gradle(':composeApp:desktopTest', '--tests', '"*ScreenTour*"', `-Panpi.screens=${path.join(SCREENS, dir).replace(/\\/g, '/')}`, `-Panpi.phase=${phase}`, `-Panpi.server=${BASE}`);

async function main() {
  fs.rmSync(SCREENS, { recursive: true, force: true });
  freePort();
  ST.apply(0, WORK);
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run'] });
  try {
    /* ---- 1 the tests as first written (20:47) */
    expect('test0', await gradle(':shared:jvmTest', ':server:test'), true, '20:47:10');

    /* ---- 2 the 気象庁 sample → the safety check (mistake 1: 震度5強 compared as a string) */
    await startServer('srv0', '20:50:20');
    await jma('jma0', '20:51:40');
    await serverLog('log0', '20:51:41');
    await stopServer(); // Ctrl+C: the running server keeps shared-jvm.jar open (Windows), the tests rebuild it
    ST.apply(1, WORK);
    expect('test1', await gradle(':shared:jvmTest'), false, '20:57:30');
    ST.apply(2, WORK);
    expect('test2', await gradle(':shared:jvmTest'), true, '21:03:40');
    await startServer('srv1', '21:05:00');
    await jma('jma1', '21:06:10');
    await serverLog('log1', '21:06:11');
    await openAdmin();
    await snapAdmin('adm1', () => document.querySelectorAll('#rows tr[data-dept]').length > 3); // 21:07 (mistake 2: the upper departments are 0)

    /* ---- 3 departments with their sub-departments; the app; a changed answer counted twice */
    await stopServer();
    ST.apply(3, WORK);
    expect('test3', await gradle(':shared:jvmTest'), true, '21:15:20');
    await startServer('srv2', '21:16:30');
    await jma('jma2', '21:17:20');
    await serverLog('log2', '21:17:21');
    await openAdmin();
    await snapAdmin('adm2', kpi('k-targets', '34'));
    await clock('21:19:40');
    const t1 = await tour('s3', 'answer');
    if (t1.code !== 0) throw new Error('tour answer failed\n' + t1.raw.slice(-3000));
    await serverLog('log3', '21:20:05');
    await snapAdmin('adm3', kpi('k-answered', '1'));
    await clock('21:22:30');
    await answers(BATCH1);
    await serverLog('log4', '21:22:30');
    await snapAdmin('adm4', kpi('k-answered', '21'));
    await clock('21:26:50');
    const t2 = await tour('s3', 'change');
    if (t2.code !== 0) throw new Error('tour change failed\n' + t2.raw.slice(-3000));
    await serverLog('log5', '21:27:10');
    await snapAdmin('adm5', kpi('k-answered', '22')); // 1 person counted twice
    await stopServer();
    ST.apply(4, WORK);
    expect('test4', await gradle(':shared:jvmTest'), false, '21:33:00');
    ST.apply(5, WORK);
    expect('test5', await gradle(':shared:jvmTest'), true, '21:38:30');

    /* ---- the same again with the fix: the app's answer and change, the others' answers */
    await startServer('srv3', '21:39:40');
    await jma('jma3', '21:40:30');
    await serverLog('log6', '21:40:31');
    await openAdmin();
    await clock('21:41:20');
    if ((await tour('s5', 'answer')).code !== 0) throw new Error('tour answer (s5) failed');
    await clock('21:41:50');
    await answers(BATCH1);
    await clock('21:42:30');
    if ((await tour('s5', 'change')).code !== 0) throw new Error('tour change (s5) failed');
    await serverLog('log7', '21:42:40');
    await snapAdmin('adm6', kpi('k-answered', '21'));

    /* ---- 4 reminders to those who have not answered (the server's clock moved on) */
    await clock('22:10:35');
    await serverLog('log8', '22:10:35', /再通知 1 回目/);
    await snapAdmin('adm7', () => /1 回送信/.test(document.getElementById('remind').textContent));
    await clock('22:14:00');
    await answers(BATCH2);
    await serverLog('log9', '22:14:00');
    await clock('22:40:35');
    await serverLog('log10', '22:40:35', /再通知 2 回目/);
    await snapAdmin('adm8', () => /2 回送信/.test(document.getElementById('remind').textContent));

    /* ---- 5 all tests (the server stopped first) */
    await stopServer();
    expect('testAll', await gradle(':shared:jvmTest', ':server:test'), true, '22:46:10');
  } finally {
    await browser.close();
    await stopServer();
    ST.apply(5, WORK);
  }

  // the app's screens: the PNGs and the tappable parts (stage 3 tours: answer + change)
  const shots = JSON.parse(fs.readFileSync(path.join(SCREENS, 's3', 'screens.json'), 'utf8'));
  const assets = path.join(VID, 'assets', 'app');
  fs.mkdirSync(assets, { recursive: true });
  const pages = {};
  for (const [key, s] of Object.entries(shots)) {
    fs.copyFileSync(path.join(SCREENS, 's3', key + '.png'), path.join(assets, key + '.png'));
    const regions = {};
    const seen = {};
    for (const g of s.regions) {
      const name = seen[g.label] ? `${g.label}#${++seen[g.label]}` : g.label;
      seen[g.label] = seen[g.label] || 1;
      regions[name] = { r: g.r, label: g.label };
    }
    pages[key] = { title: '安否確認', url: '', w: s.w, h: s.h, img: `assets/app/${key}.png`, regions, edges: s.edges };
  }
  const head = '/* Auto-generated by tools/snapshots/app-safety-check/capture.js from the real runs (project/ at each stage) — do not edit by hand */\n';
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'app-snapshot.js'), `${head}window.APP_SNAPSHOT = ${JSON.stringify({ capturedAt: new Date().toISOString().slice(0, 10), source: 'Compose Multiplatform（デスクトップのテスト実行）で描いた画面（ScreenTour）', data: {}, css: {}, pages })};\n`);
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify({ url: BASE + '/admin', capturedAt: new Date().toISOString(), title: TITLES.adm2, favicon: null, titles: TITLES, pages: PAGES, css: {} })};\n`);
  fs.writeFileSync(path.join(WORK, '..', 'capture-raw.json'), JSON.stringify(RAW));
  log('done', Object.keys(PAGES).length, 'admin pages', Object.keys(pages).length, 'app screens', Object.keys(RUNS).length, 'runs');
}

main().catch(async (e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(WORK, '..', 'capture-partial.json'), JSON.stringify({ RUNS: Object.keys(RUNS), srv: srv && srv.buf.slice(-5000) }, null, 1)); } catch (x) { /* ignore */ }
  try { if (browser) await browser.close(); } catch (x) { /* ignore */ }
  try { await stopServer(); ST.apply(5, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
