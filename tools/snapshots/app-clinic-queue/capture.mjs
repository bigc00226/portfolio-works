/*
 * app-clinic-queue — everything the video shows from the real project (movie-work/app-clinic-queue/yondara):
 *   - test runs (npm test = node:test): the wait estimate that gave NaN with no history (2 failures), fixed; again with
 *     the requeue test after the 不在 fix; the final run
 *   - npm run seed / npm run server (node --watch restarts it on save) — the real output, the push dry-run line
 *   - the app's screens (react-native-web render of the real Expo code, tools/mobile/capture.js) against that server
 *   - the staff console (/staff) and the waiting-room board (/board) in Chrome: the real pages, every action a real click
 *   - git: the commit at the end (a sandbox repository dated on the video's day); the Expo QR (qrcode-terminal)
 * Not run here: losing the phone's connection is the NetInfo stub's switch (window.__setOnline) — the app's own code then
 * closes and reopens its WebSocket; the push delivery (the server's dry run is real, the notification on the phone is
 * drawn by the video). The server's clock follows the video's time through its dev-only endpoint (DEV_CLOCK=1).
 * The code as it was before each fix is the final code with the fix taken out (V).
 *   node tools/snapshots/app-clinic-queue/capture.mjs     (then: npm run webp -- app-clinic-queue)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const MOVIE = path.resolve(import.meta.dirname, '../../..');
const MC = require(path.join(MOVIE, 'tools/mobile/capture.js'));
const WORK = 'C:/Users/Administrator/Documents/movie-work/app-clinic-queue';
const PROJ = path.join(WORK, 'yondara');
const { build } = await import(pathToFileURL(path.join(WORK, 'harness/build.mjs')).href);
const { serve } = await import(pathToFileURL(path.join(WORK, 'harness/serve.mjs')).href);
const qrcode = require(path.join(WORK, 'node_modules/qrcode-terminal'));
const VIDEO = path.join(MOVIE, 'public/videos/app-clinic-queue');
const SHOTS = process.env.SHOTS || '';
const API_PORT = 4620, WEB_PORT = 4621;   // shown as 3000 (the code's default)
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = MC.log;
const T = (hhmm) => `2026-11-11T${hhmm}:00+09:00`;

/* ------------------------------------------------------------------ the project's files and their earlier versions */
const F = {
  est: 'packages/queue/src/estimate.ts', estTest: 'packages/queue/src/estimate.test.ts', order: 'packages/queue/src/order.ts', orderTest: 'packages/queue/src/order.test.ts',
  server: 'server/src/index.ts', useQueue: 'app/src/useQueue.ts',
};
const read = (rel) => fs.readFileSync(path.join(PROJ, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(PROJ, rel), text);
const BACKUP = path.join(WORK, 'harness/final');
for (const rel of Object.values(F)) { const b = path.join(BACKUP, rel); if (!fs.existsSync(b)) { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(path.join(PROJ, rel), b); } }
const FINAL = Object.fromEntries(Object.entries(F).map(([k, rel]) => [k, fs.readFileSync(path.join(BACKUP, rel), 'utf8')]));
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('variant: not found: ' + a); return s.replace(a, b); }, text);

const EST_DEFAULT = '  // 履歴がない（午後の診察の始めなど）ときは診療科の標準時間\n  if (recent.length === 0) return DEFAULT_MINUTES[dept];\n';
const AVG_DOC = '/** 直近 5件の診察時間の平均（分） */';
const estStart = FINAL.est.slice(0, FINAL.est.indexOf(AVG_DOC)) + AVG_DOC + "\nexport function avgMinutes(history: number[], dept: Dept): number {\n  throw new Error('TODO: avgMinutes');\n}\n\n" +
  "/** 待ち時間の目安（分・切り上げ）＝ 前の人数 × 平均の診察時間 */\nexport function estimateWait(ahead: number, history: number[], dept: Dept): number {\n  throw new Error('TODO: estimateWait');\n}\n";
const ORDER_FIXED = FINAL.order.slice(FINAL.order.indexOf('  // 同じ診療科で待っている人を'), FINAL.order.lastIndexOf('}'));
const ORDER_BUG = '  // 3人あと：受付番号の 3つ先のうしろへ\n  return t.pos + ABSENT_BACK + 0.5;\n';
const HELLO = FINAL.server.slice(FINAL.server.indexOf('  // つながり直したアプリ'), FINAL.server.indexOf('});\n\n/** 変更をすべての画面へ'));
const USEQ_PAIR = [
  "      // つながったら（つながり直しも）受け取った最後の seq を伝えて、そのあとの変更を受け取る\n      sock.onopen = () => sock.send(JSON.stringify({ type: 'hello', since: seq.current }));\n" +
  "      sock.onmessage = (e) => {\n        const msg = JSON.parse(e.data);\n        if (msg.type === 'sync') setMissed(msg.missed);\n        apply(msg.queue);\n      };\n",
  '      sock.onmessage = (e) => apply(JSON.parse(e.data).queue);\n',
];
const V = {
  estStart,
  estBug: swap(FINAL.est, [[EST_DEFAULT, '']]),
  orderBug: swap(FINAL.order, [[ORDER_FIXED, ORDER_BUG]]),
  serverBug: swap(FINAL.server, [[HELLO, ''], ['dueForNotice, eventsSince, HttpError', 'dueForNotice, HttpError']]),
  useQueueBug: swap(FINAL.useQueue, [USEQ_PAIR]),
};

/* ------------------------------------------------------------------ helpers: commands with their real output */
const OUT = { tests: {}, server: [], seed: [], git: {}, qr: '', results: {} };
const EPOCH = Date.now();
const ENV = { ...process.env, TZ: 'Asia/Tokyo', PORT: String(API_PORT), FORCE_COLOR: '0', NO_COLOR: '1', FAKE_EPOCH: String(EPOCH), DEV_CLOCK: '1' };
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
let lastAt = Date.now(), lastStep = 'boot';
const step = (sname) => { lastStep = sname; lastAt = Date.now(); log('step', sname); };
setInterval(() => { if (Date.now() - lastAt > 150000) { console.error('WATCHDOG: no progress since ' + lastStep); process.exit(1); } }, 5000).unref();
const onDialog = (p) => p.on('dialog', async (d) => { log('DIALOG', d.message()); await d.dismiss(); });
function startServer(at) {
  server = spawn('cmd.exe', ['/c', 'npm run server'], { cwd: PROJ, env: { ...ENV, FAKE_NOW: at } });
  const onData = (d) => String(d).split(/\r?\n/).forEach((line) => { if (line.trim()) OUT.server.push({ phase, line }); });
  server.stdout.on('data', onData);
  server.stderr.on('data', onData);
}
async function until(re, ms = 30000) {
  const from = OUT.server.length, t0 = Date.now();
  while (Date.now() - t0 < ms) { if (OUT.server.slice(from).some((l) => re.test(l.line))) return; await wait(100); }
  throw new Error('server: no line ' + re);
}
const API = `http://localhost:${API_PORT}`;
const WEB = `http://localhost:${WEB_PORT}`;
let app = null, staff = null, board = null, now = '';
/** the video's time: the server (dev endpoint) and every open page */
async function clockTo(hhmm) {
  step('clock ' + hhmm);
  now = T(hhmm);
  await fetch(API + '/dev/clock', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ now }) });
  for (const p of [app, staff, board]) if (p && !p.isClosed()) await p.evaluate((t) => window.__setNow && window.__setNow(t), now);
}

/* ------------------------------------------------------------------ 0. the repository as it was (the evening before) */
log('project at the start (git)');
write(F.est, V.estStart);
fs.rmSync(path.join(PROJ, F.estTest), { force: true });
write(F.order, V.orderBug);
fs.rmSync(path.join(PROJ, F.orderTest), { force: true });
write(F.server, V.serverBug);
write(F.useQueue, V.useQueueBug);
fs.rmSync(path.join(PROJ, '.git'), { recursive: true, force: true });
fs.rmSync(path.join(PROJ, 'server/data'), { recursive: true, force: true });
sh('git init -q -b main');
sh('git config user.name "dev" && git config user.email "dev@example.invalid" && git config core.autocrlf false');
git('add -A');
git('commit -q -m "受付・待合室の表示・スタッフの画面、API、アプリ（受付と順番）"', '2026-11-10T22:30:00+09:00');
const START = { est: V.estStart, order: V.orderBug, server: V.serverBug, useQueue: V.useQueueBug };

/* ------------------------------------------------------------------ 1. the wait estimate + tests: NaN with no history → fixed */
write(F.est, V.estBug);
write(F.estTest, FINAL.estTest);
OUT.tests.t1 = sh('npm test');
log('T1', /ℹ fail 2/.test(OUT.tests.t1) ? 'fails as expected (2)' : 'UNEXPECTED:\n' + OUT.tests.t1);
write(F.est, FINAL.est);
OUT.tests.t2 = sh('npm test');
log('T2', /ℹ fail 0/.test(OUT.tests.t2) ? 'passes' : 'UNEXPECTED:\n' + OUT.tests.t2);

/* ------------------------------------------------------------------ 2. seed, server, the staff console, the board, the app */
phase = 'seed';
OUT.seed.push(sh('npm run seed', { FAKE_NOW: T('15:14') }));
phase = 'server';
startServer(T('15:15'));
await until(/今日の受付/);
const bBug = await build({ name: 'app-bug', entry: 'web-app.tsx', api: API });
const bFix = await build({ name: 'app-fixed', entry: 'web-app.tsx', api: API, patch: { 'useQueue.ts': [[USEQ_PAIR[1], USEQ_PAIR[0]]] } });
OUT.bundle = { bug: bBug.bytes, fixed: bFix.bytes };
const web = await serve(path.join(WORK, 'harness/web'), WEB_PORT);
const appCap = await MC.start({ id: 'app-clinic-queue', global: 'APP_SNAPSHOT', file: 'app-snapshot.js', assets: 'assets/app', shots: SHOTS });
const webCap = await MC.start({ id: 'app-clinic-queue', global: 'WEB_SNAPSHOT', file: 'web-snapshot.js', assets: 'assets/web', shots: SHOTS });

phase = 'pages';
await clockTo('15:16');
staff = await webCap.page({ width: 1444, height: 947, now: T('15:16') });
onDialog(staff);
await staff.goto(`${API}/staff`, { waitUntil: 'domcontentloaded' });
await wait(1800);
const S = (key) => { step('staff ' + key); return webCap.capture(staff, key, { url: 'http://localhost:3000/staff' }); };
await S('staff-0');
board = await webCap.page({ width: 1444, height: 947, now: T('15:17') });
onDialog(board);
await board.goto(`${API}/board`, { waitUntil: 'domcontentloaded' });
await wait(1800);
const B = async (key) => { step('board ' + key); await board.bringToFront(); await wait(400); return webCap.capture(board, key, { url: 'http://localhost:3000/board' }); };
await B('board-0');

async function openApp(bundle, at) {
  const p = await appCap.page({ width: 412, height: 859, now: at });
  onDialog(p);
  await p.evaluateOnNewDocument(() => { window.__PATIENT = 'P-0428'; });
  await p.goto(`${WEB}/${bundle}/index.html`, { waitUntil: 'networkidle0' });
  await wait(1500);
  return p;
}
const A = (key) => { step('app ' + key); return appCap.capture(app, key); };
const act = async (id, action, after = 1400) => { step('act ' + id + ' ' + action); await staff.bringToFront(); await webCap.tap(staff, `css:tr[data-id="${id}"] button[data-act="${action}"]`, { after }); };
const ahead = () => app.evaluate(() => { const e = document.querySelector('[data-testid="ahead"]'); return e ? e.innerText.replace(/\s+/g, ' ') : document.body.innerText.slice(0, 80).replace(/\s+/g, ' '); });

phase = 'app';
await clockTo('15:19');
app = await openApp('app-bug', T('15:19'));
await A('reception');
phase = 'issue';
await clockTo('15:20');
await appCap.tap(app, '受付する', { after: 1800 });
await A('ticket-a');
OUT.results.a = await ahead();
await S('staff-1');
await B('board-1');

/* ------------------------------------------------------------------ 3. calls; 不在 goes to the wrong place → fixed */
phase = 'finish5';
await clockTo('15:24');
await act(5, 'finish');
await S('staff-2');
phase = 'call6';
await act(6, 'call');
await S('staff-3');
await B('board-call6');
await A('ticket-b');
phase = 'start6';
await clockTo('15:25');
await act(6, 'start');
await S('staff-4');
await A('ticket-c');
OUT.results.c = await ahead();
phase = 'call8';
await clockTo('15:33');
await act(6, 'finish', 900);
await act(8, 'call');
await S('staff-5');
await B('board-call8');
phase = 'absent-bug';
await clockTo('15:35');
await act(8, 'absent');
await S('staff-absent-bug');
await B('board-absent-bug');
await A('ticket-d');
OUT.results.d = await ahead();

phase = 'fix-order';
write(F.order, FINAL.order);
await until(/今日の受付/);
await clockTo('15:38');
await wait(3000);   // the pages and the app reconnect
write(F.orderTest, FINAL.orderTest);
OUT.tests.t3 = sh('npm test');
log('T3', /ℹ fail 0/.test(OUT.tests.t3) ? 'passes' : 'UNEXPECTED:\n' + OUT.tests.t3);
phase = 'absent-fixed';
await clockTo('15:41');
await act(8, 'call');
await S('staff-6');
await clockTo('15:42');
await act(8, 'absent');
await S('staff-absent-fixed');
await B('board-absent-fixed');
await A('ticket-e');
OUT.results.e = await ahead();

/* ------------------------------------------------------------------ 4. the phone loses its connection while 13 is called */
phase = 'call9';
await clockTo('15:43');
await act(9, 'call');
await S('staff-call9');
await act(9, 'start');
await S('staff-start9');
await A('ticket-f');
OUT.results.f = await ahead();
phase = 'offline';
await clockTo('15:46');
await app.evaluate(() => window.__setOnline(false));
await wait(1500);
await A('ticket-off');
phase = 'while-off';
await clockTo('15:51');
await act(9, 'finish', 900);
await act(11, 'call');
await S('staff-call11');
await act(11, 'start');
await S('staff-7');
await clockTo('15:58');
await act(11, 'finish', 900);
await act(13, 'call');
await S('staff-call13');
await B('board-call13');
phase = 'online-bug';
await clockTo('15:59');
await app.evaluate(() => window.__setOnline(true));
await wait(3500);
await A('ticket-stale');
OUT.results.stale = await ahead();

/* ------------------------------------------------------------------ 5. the fix: hello + since on (re)connect */
phase = 'fix-sync';
write(F.server, FINAL.server);
await until(/今日の受付/);
await clockTo('16:03');
write(F.useQueue, FINAL.useQueue);
await wait(2500);
await app.close();
app = null;
phase = 'reload';
app = await openApp('app-fixed', T('16:04'));
await A('called');
OUT.results.called = await app.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 80));
phase = 'start13';
await clockTo('16:05');
await act(13, 'start');
await S('staff-start13');
await A('exam');
phase = 'offline2';
await clockTo('16:06');
await app.evaluate(() => window.__setOnline(false));
await wait(1500);
await A('exam-off');
phase = 'finish13';
await clockTo('16:12');
await act(13, 'finish');
await S('staff-finish13');
await B('board-finish13');
phase = 'online-fixed';
await clockTo('16:13');
await app.evaluate(() => window.__setOnline(true));
await wait(3000);
await A('billing');
OUT.results.billing = await app.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 160));
log('results', JSON.stringify(OUT.results));

/* ------------------------------------------------------------------ 6. the final tests, the commit, the Expo QR */
phase = 'final';
OUT.tests.t4 = sh('npm test');
OUT.git.status = git('status --short');
git('add -A');
OUT.git.commit = git('commit -m "待ち時間の目安（履歴なし）・不在の戻し位置・つながり直しの追いつきを修正"', T('16:16'));
OUT.git.log = git('log --oneline');
log('git', OUT.git.commit.trim());
const DEV_URL = 'exp+yondara://expo-development-client/?url=http%3A%2F%2F192.168.1.23%3A8081';
qrcode.generate(DEV_URL, { small: true }, (q) => { OUT.qr = q; });
OUT.devUrl = DEV_URL;

stopServer();
await appCap.finish();
await webCap.finish();
web.close();

const SHOW = ['docs/spec.md', 'package.json', '.gitignore', 'packages/queue/package.json', 'packages/queue/src/index.ts', 'packages/queue/src/status.ts', 'packages/queue/src/status.test.ts', 'packages/queue/src/line.ts',
  'server/package.json', 'server/.env', 'server/src/clinic.ts', 'server/src/clinic.test.ts', 'server/src/db.ts', 'server/src/seed.ts', 'server/src/clock.ts', 'server/src/push.ts',
  'server/public/board.html', 'server/public/board.js', 'server/public/board.css', 'server/public/staff.html', 'server/public/staff.js', 'server/public/staff.css', 'server/public/common.js',
  'app/package.json', 'app/app.json', 'app/index.ts', 'app/App.tsx', 'app/.env', 'app/tsconfig.json', 'app/src/api.ts', 'app/src/patient.ts', 'app/src/theme.ts', 'app/src/ui.tsx',
  'app/src/screens/ReceptionScreen.tsx', 'app/src/screens/TicketScreen.tsx'];
const files = Object.fromEntries(SHOW.map((rel) => [rel, read(rel)]));
Object.assign(files, { [F.est]: START.est, [F.order]: START.order, [F.server]: START.server, [F.useQueue]: START.useQueue });
const after = { estBug: V.estBug, est: FINAL.est, estTest: FINAL.estTest, order: FINAL.order, orderTest: FINAL.orderTest, server: FINAL.server, useQueue: FINAL.useQueue };
fs.writeFileSync(path.join(VIDEO, 'js/files.js'), `/* the project's files (movie-work/app-clinic-queue/yondara) as the video shows them — generated by tools/snapshots/app-clinic-queue/capture.mjs */\nwindow.FILES = ${JSON.stringify({ F, files, after }, null, 1)};\n`);
// the working folder → the path the video shows (C:\dev\yondara); the capture's port → 3000 (the code's default)
const shown = (t) => t.split(PROJ.replace(/\\/g, '/')).join('C:/dev/yondara').split(PROJ).join('C:\\dev\\yondara').split(':' + API_PORT).join(':3000');
fs.writeFileSync(path.join(VIDEO, 'js/outputs.js'), `/* real output of the project's commands (npm test, npm run seed / server, git) and the Expo QR code — generated by tools/snapshots/app-clinic-queue/capture.mjs (paths shown as C:\\dev\\yondara, port ${API_PORT} as 3000) */\nwindow.OUTPUTS = ${shown(JSON.stringify(OUT, null, 1))};\n`);
log('outputs written; files restored to the final version');
process.exit(0);
