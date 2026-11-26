/*
 * app-gym-member — everything the video shows from the real project (movie-work/app-gym-member/fitdemo):
 *   - test runs (npm test = node:test): the QR check that let a 5-minute-old QR through (1 failure), fixed, then with the
 *     crowd test, then with the idempotent-upsert test
 *   - npm run seed / npm run server (node --watch restarts it on save) — the real output
 *   - the app's screens (react-native-web render of the real Expo code, tools/mobile/capture.js) against that server:
 *     the member QR (made in the app every 30 s), check-in state, crowding, records + progress graph, the offline queue
 *   - the front-desk page (/desk) in Chrome: the real check-in (token verified by the server), the used QR, check-outs
 *   - git: the commit at the end (a sandbox repository, dated on the video's day); the Expo QR (qrcode-terminal)
 * Device-only parts are not run here: the desk's camera (BarcodeDetector) is replaced by an empty camera so the page shows
 * its camera state, and the token goes in through the page's own fallback field; airplane mode is the NetInfo stub's
 * switch (window.__setOnline). The code as it was before each fix is the final code with the fix taken out (V).
 *   node tools/snapshots/app-gym-member/capture.mjs     (then: npm run webp -- app-gym-member)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const require = createRequire(import.meta.url);
const MOVIE = path.resolve(import.meta.dirname, '../../..');
const MC = require(path.join(MOVIE, 'tools/mobile/capture.js'));
const WORK = 'C:/Users/Administrator/Documents/movie-work/app-gym-member';
const PROJ = path.join(WORK, 'fitdemo');
const { build } = await import(pathToFileURL(path.join(WORK, 'harness/build.mjs')).href);
const { serve } = await import(pathToFileURL(path.join(WORK, 'harness/serve.mjs')).href);
const { makeQr } = await import(pathToFileURL(path.join(PROJ, 'packages/shared/src/qr.ts')).href);
const qrcode = require(path.join(WORK, 'node_modules/qrcode-terminal'));
const VIDEO = path.join(MOVIE, 'public/videos/app-gym-member');
const SHOTS = process.env.SHOTS || '';
const API_PORT = 3731, WEB_PORT = 3732;   // (3000 is taken on this machine by the portfolio's dev server: shown as 3000)
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = MC.log;

/* ------------------------------------------------------------------ the project's files and their earlier versions */
const F = {
  qr: 'packages/shared/src/qr.ts', qrTest: 'packages/shared/src/qr.test.ts', crowd: 'packages/shared/src/crowd.ts', crowdTest: 'packages/shared/src/crowd.test.ts',
  gym: 'server/src/gym.ts', gymTest: 'server/src/gym.test.ts', sync: 'app/src/sync.ts',
};
const read = (rel) => fs.readFileSync(path.join(PROJ, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(PROJ, rel), text);
const FINAL = Object.fromEntries(Object.entries(F).map(([k, rel]) => [k, read(rel)]));
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('variant: not found: ' + a); return s.replace(a, b); }, text);
const cut = (text, from, to) => { const i = text.indexOf(from), j = text.indexOf(to, i); if (i < 0 || j < 0) throw new Error('cut: ' + from); return [text.slice(0, i), text.slice(j)]; };

const qrA = cut(FINAL.qr, '// 時計のずれは前後 1ステップ（30秒）まで', '\n/** 比べるのにかかる時間');
const SYNC_PAIRS = [
  ["import * as Crypto from 'expo-crypto';\n", ''],
  ['  // id は端末で決める：送り直しても、サーバーで同じ記録だとわかる\n  q.push({ id: Crypto.randomUUID(), ...set,', '  // 送るまで端末にためておく\n  q.push({ ...set,'],
];
const V = {
  // 19:00 — verifyQr not written yet
  qrStart: qrA[0] + "/** 受付（サーバー）：署名と期限を確かめる */\nexport function verifyQr(token: string, secretOf: (memberId: string) => string | undefined, now: Date): QrCheck {\n  throw new Error('TODO: verifyQr');\n}\n" + qrA[1],
  qrBug: swap(FINAL.qr, [['// 時計のずれは前後 1ステップ（30秒）まで\nconst MAX_SKEW = 1;', '// 時計のずれは 30秒まで\nconst MAX_SKEW = 30_000;']]),
  crowdBug: swap(FINAL.crowd, [['  const limit = STAY_LIMIT_HOURS * 3600_000;\n  // チェックアウトした人・3時間たった人は数えない\n  return visits.filter((v) => v.checkinAt <= t && (v.checkoutAt ? v.checkoutAt > t : t.getTime() - v.checkinAt.getTime() < limit)).length;',
    '  // チェックインした人を数える\n  return visits.filter((v) => v.checkinAt <= t).length;']]),
  crowdTestStart: FINAL.crowdTest.replace(/\n\ntest\('チェックアウトした人[\s\S]*?\n\}\);\n/, '\n'),
  gymBug: swap(FINAL.gym, [
    ["VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING')", "VALUES (?, ?, ?, ?, ?, ?)')"],
    ["      // 同じ id がもう一度届いても 1件のまま（再送・同時送信で二重にしない）\n      if (!r.id) throw new HttpError(400, '記録の id がありません');\n      saved += Number(insert.run(r.id,", '      saved += Number(insert.run(crypto.randomUUID(),'],
  ]),
  gymTestStart: FINAL.gymTest.replace(/\n\ntest\('同じ id の記録を[\s\S]*?\n\}\);\n/, '\n'),
  syncBug: swap(FINAL.sync, SYNC_PAIRS),
};
for (const k of ['crowdTestStart', 'gymTestStart']) if (V[k] === FINAL[k.replace('Start', '')]) throw new Error('variant ' + k);

/* ------------------------------------------------------------------ helpers: commands with their real output */
const OUT = { tests: {}, server: [], seed: [], git: {}, qr: '', tokens: {}, results: {} };
const EPOCH = Date.now();
const SERVER_NOW = '2026-11-04T19:17:00+09:00';
const serverNow = () => new Date(Date.parse(SERVER_NOW) + (Date.now() - EPOCH));
const ENV = { ...process.env, TZ: 'Asia/Tokyo', PORT: String(API_PORT), FORCE_COLOR: '0', NO_COLOR: '1', FAKE_EPOCH: String(EPOCH) };
function sh(cmd, env = {}) {
  try { return execSync(cmd + ' 2>&1', { cwd: PROJ, env: { ...ENV, ...env }, encoding: 'utf8' }); } catch (e) { return e.stdout + (e.stderr || ''); }
}
const git = (args, date) => sh('git ' + args, date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {});

let server = null;
let restored = false;
function stopServer() { if (server) { try { execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } server = null; } }
function restore() {
  if (restored) return;
  restored = true;
  for (const [k, rel] of Object.entries(F)) write(rel, FINAL[k]);
  stopServer();
}
process.on('exit', restore);
process.on('uncaughtException', (e) => { console.error(e); restore(); process.exit(1); });
process.on('unhandledRejection', (e) => { console.error(e); restore(); process.exit(1); });

let phase = 'boot';
function startServer() {
  server = spawn('cmd.exe', ['/c', 'npm run server'], { cwd: PROJ, env: { ...ENV, FAKE_NOW: SERVER_NOW } });
  const onData = (d) => String(d).split(/\r?\n/).forEach((line) => { if (line.trim()) OUT.server.push({ phase, line }); });
  server.stdout.on('data', onData);
  server.stderr.on('data', onData);
}
async function until(re, ms = 30000) {
  const from = OUT.server.length, t0 = Date.now();
  while (Date.now() - t0 < ms) { if (OUT.server.slice(from).some((l) => re.test(l.line))) return; await wait(100); }
  throw new Error('server: no line ' + re);
}

/* ------------------------------------------------------------------ 0. the repository as it was at 19:00 */
log('project at 19:00 (git)');
write(F.qr, V.qrStart);
fs.rmSync(path.join(PROJ, F.qrTest), { force: true });
write(F.crowd, V.crowdBug);
write(F.crowdTest, V.crowdTestStart);
write(F.gym, V.gymBug);
write(F.gymTest, V.gymTestStart);
write(F.sync, V.syncBug);
fs.rmSync(path.join(PROJ, '.git'), { recursive: true, force: true });
fs.rmSync(path.join(PROJ, 'server/data'), { recursive: true, force: true });
sh('git init -q -b main');
sh('git config user.name "fitdemo" && git config user.email "dev@fitdemo.invalid" && git config core.autocrlf false');
git('add -A');
git('commit -q -m "会員証・混雑・記録の画面、受付端末、API"', '2026-11-03T22:10:00+09:00');
const START = { qr: V.qrStart, crowd: V.crowdBug, crowdTest: V.crowdTestStart, gym: V.gymBug, gymTest: V.gymTestStart, sync: V.syncBug };

/* ------------------------------------------------------------------ 1. verifyQr + tests */
write(F.qr, V.qrBug);
write(F.qrTest, FINAL.qrTest);
OUT.tests.t1 = sh('npm test');
log('T1', /ℹ fail 1/.test(OUT.tests.t1) ? 'fails as expected' : 'UNEXPECTED:\n' + OUT.tests.t1);
write(F.qr, FINAL.qr);
OUT.tests.t2 = sh('npm test');
log('T2', /ℹ fail 0/.test(OUT.tests.t2) ? 'passes' : 'UNEXPECTED:\n' + OUT.tests.t2);

/* ------------------------------------------------------------------ 2. seed, server, renders */
OUT.seed.push(sh('npm run seed', { FAKE_NOW: '2026-11-04T19:13:00+09:00' }));
const memberRow = () => { const db = new DatabaseSync(path.join(PROJ, 'server/data/fitdemo.db')); const m = db.prepare("SELECT id, name, plan, secret FROM members WHERE id = 'M0128'").get(); db.close(); return { ...m }; };
const ME = memberRow();
phase = 'server';
startServer();
await until(/館内/);
const API = `http://localhost:${API_PORT}`;
const bApp = await build({ name: 'app-bug', entry: 'web-app.tsx', api: API });
const bFix = await build({ name: 'app-fixed', entry: 'web-app.tsx', api: API, patch: { 'sync.ts': SYNC_PAIRS.map(([a, b]) => [b, a]) } });
OUT.bundle = { app: bApp.bytes, fixed: bFix.bytes };
const web = await serve(path.join(WORK, 'harness/web'), WEB_PORT);
const WEB = `http://localhost:${WEB_PORT}`;

const appCap = await MC.start({ id: 'app-gym-member', global: 'APP_SNAPSHOT', file: 'app-snapshot.js', assets: 'assets/app', shots: SHOTS });
const deskCap = await MC.start({ id: 'app-gym-member', global: 'DESK_SNAPSHOT', file: 'desk-snapshot.js', assets: 'assets/desk', shots: SHOTS });
const DESK_URL = 'http://localhost:3000/desk';
const fakeCamera = () => {
  window.BarcodeDetector = class { async detect() { return []; } static async getSupportedFormats() { return ['qr_code']; } };
  navigator.mediaDevices.getUserMedia = async () => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const g = c.getContext('2d'); g.fillStyle = '#0b1117'; g.fillRect(0, 0, 640, 480); return c.captureStream(2); };
};

/* ------------------------------------------------------------------ 3. desk + app: the member QR, check-in, the used QR */
phase = 'desk';
const desk = await deskCap.page({ width: 1444, height: 947, now: serverNow().toISOString() });
await desk.evaluateOnNewDocument(fakeCamera);
await desk.goto(`${API}/desk`, { waitUntil: 'domcontentloaded' });
await wait(1800);
const D = (key) => deskCap.capture(desk, key, { url: DESK_URL });
await D('desk');

const openApp = async (bundle) => {
  const p = await appCap.page({ width: 412, height: 859, now: serverNow().toISOString() });
  await p.evaluateOnNewDocument((m) => { window.__MEMBER = m; }, ME);
  await p.goto(`${WEB}/${bundle}/index.html`, { waitUntil: 'networkidle0' });
  await wait(1200);
  return p;
};
let app = await openApp('app-bug');
const C = (key) => appCap.capture(app, key);
const T = (what, o) => appCap.tap(app, what, o);
const appNow = () => app.evaluate(() => Date.now());
// a QR in the middle of its 30 s, then the next one (the app makes a new one every 30 s)
const toSecond = async (s) => { for (;;) { const t = await appNow(); if (Math.floor(t / 1000) % 30 === s) return t; await wait(200); } };
let t = await toSecond(8);
await C('home-q1');
OUT.tokens.q1 = makeQr(ME.id, ME.secret, new Date(t));
t = await toSecond(1);
await C('home-q2');
OUT.tokens.q2 = makeQr(ME.id, ME.secret, new Date(t));
phase = 'checkin';
await desk.type('#token', OUT.tokens.q2);
await desk.keyboard.press('Enter');
await wait(1500);
await D('desk-ok');
OUT.results.ok = await desk.evaluate(() => document.querySelector('#result').innerText);
await wait(10500);   // the app asks for its visit every 10 s
await C('home-in');
phase = 'used';
await desk.type('#token', OUT.tokens.q2);
await desk.keyboard.press('Enter');
await wait(1500);
await D('desk-used');

/* ------------------------------------------------------------------ 4. crowding: a check-out does not bring the count down → fix */
phase = 'checkout-bug';
const firstOut = await desk.evaluate(() => document.querySelector('.inside li:not(:has([data-id="M0128"])) button').dataset.id);
await deskCap.tap(desk, `css:button[data-id="${firstOut}"]`, { after: 1500 });
await D('desk-out-bug');
await T('css:[aria-label="混雑"]', { after: 1500 });
await C('crowd-bug');
phase = 'fix-crowd';
write(F.crowd, FINAL.crowd);
await until(/館内/);
await wait(3000);   // the desk reconnects (EventSource) and reads again
write(F.crowdTest, FINAL.crowdTest);
OUT.tests.t3 = sh('npm test');
log('T3', /ℹ fail 0/.test(OUT.tests.t3) ? 'passes' : 'UNEXPECTED:\n' + OUT.tests.t3);
await D('desk-fixed');
await T('css:[aria-label="会員証"]', { after: 900 });
await C('home-fixed');
await T('css:[aria-label="混雑"]', { after: 1500 });
await C('crowd-fixed');
phase = 'checkout-fixed';
const secondOut = await desk.evaluate(() => document.querySelector('.inside li:not(:has([data-id="M0128"])) button').dataset.id);
await deskCap.tap(desk, `css:button[data-id="${secondOut}"]`, { after: 1500 });
await D('desk-out-fixed');

/* ------------------------------------------------------------------ 5. records: one set online, the graph */
phase = 'records';
await appCap.setNow(app, '2026-11-04T19:42:00+09:00');
await T('css:[aria-label="記録"]', { after: 1500 });
await C('train');
await T('記録する', { after: 1500 });
await C('train-1');

/* ------------------------------------------------------------------ 6. offline: three sets queued → back online → sent twice */
const offlineSets = async (prefix, times) => {
  await app.evaluate(() => window.__setOnline(false));
  await wait(800);
  await C(prefix + '-off');
  await T('css:[aria-label="kgを増やす"]', { after: 300 });
  await T('css:[aria-label="回を減らす"]', { after: 300 });
  await T('css:[aria-label="回を減らす"]', { after: 500 });
  await C(prefix + '-off-form');
  for (let i = 0; i < 3; i++) {
    await appCap.setNow(app, times[i]);
    await T('記録する', { after: 700 });
    await C(`${prefix}-off-${i + 1}`);
  }
  await appCap.setNow(app, times[3]);
  await app.evaluate(() => window.__setOnline(true));
  await wait(2500);
};
phase = 'offline';
await offlineSets('train', ['2026-11-04T20:06:00+09:00', '2026-11-04T20:09:00+09:00', '2026-11-04T20:12:00+09:00', '2026-11-04T20:15:00+09:00']);
await C('train-dup');
OUT.results.dupRows = await app.evaluate(() => document.body.innerText.match(/kg × \d+回/g)?.length || 0);

/* ------------------------------------------------------------------ 7. the fix: an id made on the device + an idempotent upsert */
phase = 'fix-records';
write(F.gym, FINAL.gym);
await until(/館内/);
write(F.sync, FINAL.sync);
write(F.gymTest, FINAL.gymTest);
OUT.tests.t4 = sh('npm test');
log('T4', /ℹ fail 0/.test(OUT.tests.t4) ? 'passes' : 'UNEXPECTED:\n' + OUT.tests.t4);
// the dev data again (the server is stopped for it: Ctrl+C), then the server again
phase = 'reseed';
stopServer();
OUT.seed.push(sh('npm run seed', { FAKE_NOW: serverNow().toISOString() }));
phase = 'server2';
startServer();
await until(/館内/);
await app.close();
phase = 'retry';
app = await openApp('app-fixed');
await appCap.setNow(app, '2026-11-04T20:31:00+09:00');
await C('home-r');
await T('css:[aria-label="記録"]', { after: 1500 });
await C('train-r');
await offlineSets('train-r', ['2026-11-04T20:33:00+09:00', '2026-11-04T20:36:00+09:00', '2026-11-04T20:39:00+09:00', '2026-11-04T20:42:00+09:00']);
await C('train-r-synced');
OUT.results.fixedRows = await app.evaluate(() => document.body.innerText.match(/kg × \d+回/g)?.length || 0);
log('rows', JSON.stringify(OUT.results));

/* ------------------------------------------------------------------ 8. the final tests, the commit, the Expo QR */
phase = 'final';
OUT.tests.t5 = sh('npm test');
OUT.git.status = git('status --short');
git('add -A');
OUT.git.commit = git('commit -m "QR の期限・混雑の数え方・記録の二重登録を修正（端末で id・サーバーで upsert）"', '2026-11-04T20:52:00+09:00');
OUT.git.log = git('log --oneline');
log('git', OUT.git.commit.trim());
const DEV_URL = 'exp+fitdemo-member://expo-development-client/?url=http%3A%2F%2F192.168.1.23%3A8081';
qrcode.generate(DEV_URL, { small: true }, (q) => { OUT.qr = q; });
OUT.devUrl = DEV_URL;
OUT.member = { id: ME.id, plan: ME.plan };

stopServer();
await appCap.finish();
await deskCap.finish();
web.close();

const SHOW = ['docs/spec.md', 'package.json', '.gitignore', 'packages/shared/package.json', 'packages/shared/src/index.ts', 'packages/shared/src/records.ts', 'packages/shared/src/records.test.ts',
  'server/package.json', 'server/src/index.ts', 'server/src/db.ts', 'server/src/seed.ts', 'server/src/clock.ts', 'server/public/desk.html', 'server/public/desk.js', 'server/public/desk.css',
  'app/package.json', 'app/app.json', 'app/index.ts', 'app/App.tsx', 'app/.env', 'app/tsconfig.json', 'app/src/api.ts', 'app/src/member.ts', 'app/src/theme.ts', 'app/src/ui.tsx',
  'app/src/hooks/useOnline.ts', 'app/src/hooks/useNow.ts', 'app/src/components/QrCode.tsx', 'app/src/components/ProgressChart.tsx', 'app/src/components/HourBars.tsx',
  'app/src/screens/HomeScreen.tsx', 'app/src/screens/CrowdScreen.tsx', 'app/src/screens/TrainingScreen.tsx'];
const files = Object.fromEntries(SHOW.map((rel) => [rel, read(rel)]));
Object.assign(files, { [F.qr]: START.qr, [F.crowd]: START.crowd, [F.crowdTest]: START.crowdTest, [F.gym]: START.gym, [F.gymTest]: START.gymTest, [F.sync]: START.sync });
const after = { qrBug: V.qrBug, qr: FINAL.qr, qrTest: FINAL.qrTest, crowd: FINAL.crowd, crowdTest: FINAL.crowdTest, gym: FINAL.gym, gymTest: FINAL.gymTest, sync: FINAL.sync };
fs.writeFileSync(path.join(VIDEO, 'js/files.js'), `/* the project's files (movie-work/app-gym-member/fitdemo) as the video shows them — generated by tools/snapshots/app-gym-member/capture.mjs */\nwindow.FILES = ${JSON.stringify({ F, files, after }, null, 1)};\n`);
// the working folder → the path the video shows (C:\dev\fitdemo); the capture's port → 3000 (the code's default)
const shown = (t) => t.split(PROJ.replace(/\\/g, '/')).join('C:/dev/fitdemo').split(':' + API_PORT).join(':3000');
fs.writeFileSync(path.join(VIDEO, 'js/outputs.js'), `/* real output of the project's commands (npm test, npm run seed / server, git) and the Expo QR code — generated by tools/snapshots/app-gym-member/capture.mjs (paths shown as C:\\dev\\fitdemo, port ${API_PORT} as 3000) */\nwindow.OUTPUTS = ${shown(JSON.stringify(OUT, null, 1))};\n`);
log('outputs written; files restored to the final version');
process.exit(0);
