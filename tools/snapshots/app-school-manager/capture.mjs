/*
 * app-school-manager — everything the video shows from the real project (movie-work/app-school-manager/kayoi):
 *   - test runs (npm test = node:test): the month length taken from the wrong month (2 failures), fixed; again with the
 *     seats test after the 振替 fix; the final run
 *   - npm run seed / npm run server (node --watch restarts it on save) — the real output
 *   - the app's screens (react-native-web render of the real Expo code, tools/mobile/capture.js) against that server
 *   - the school's console (/) in Chrome: the real page; its buttons and selects are real clicks; the CSV is the server's
 *   - git: the commit at the end (a sandbox repository dated on the video's day); the Expo QR (qrcode-terminal)
 * The server's clock follows the video's time through its dev-only endpoint (DEV_CLOCK=1). The code as it was before
 * each fix is the final code with the fix taken out (V). Pages are brought to the front before a click (a background tab
 * renders nothing, and puppeteer's click waits for it).
 *   node tools/snapshots/app-school-manager/capture.mjs     (then: npm run webp -- app-school-manager)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const MOVIE = path.resolve(import.meta.dirname, '../../..');
const MC = require(path.join(MOVIE, 'tools/mobile/capture.js'));
const WORK = 'C:/Users/Administrator/Documents/movie-work/app-school-manager';
const PROJ = path.join(WORK, 'kayoi');
const { build } = await import(pathToFileURL(path.join(WORK, 'harness/build.mjs')).href);
const { serve } = await import(pathToFileURL(path.join(WORK, 'harness/serve.mjs')).href);
const qrcode = require(path.join(WORK, 'node_modules/qrcode-terminal'));
const VIDEO = path.join(MOVIE, 'public/videos/app-school-manager');
const SHOTS = process.env.SHOTS || '';
const API_PORT = 4624, WEB_PORT = 4625;   // shown as 3000 (the code's default)
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = MC.log;
const T = (hhmm) => '2026-11-14T' + hhmm + ':00+09:00';

/* ------------------------------------------------------------------ the project's files and their earlier versions */
const F = { fee: 'packages/rules/src/fee.ts', feeTest: 'packages/rules/src/fee.test.ts', makeup: 'packages/rules/src/makeup.ts', makeupTest: 'packages/rules/src/makeup.test.ts' };
const read = (rel) => fs.readFileSync(path.join(PROJ, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(PROJ, rel), text);
const BACKUP = path.join(WORK, 'harness/final');
for (const rel of Object.values(F)) { const b = path.join(BACKUP, rel); if (!fs.existsSync(b)) { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(path.join(PROJ, rel), b); } }
const FINAL = Object.fromEntries(Object.entries(F).map(([k, rel]) => [k, fs.readFileSync(path.join(BACKUP, rel), 'utf8')]));
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('variant: not found: ' + a); return s.replace(a, b); }, text);

const DAYS_FIX = '  // Date の月は 0 から：次の月（month）の 0日 ＝ この月の最後の日\n  return new Date(year, month, 0).getDate();\n';
const DAYS_BUG = '  // Date の月は 0 から：1 を引いて合わせる\n  return new Date(year, month - 1, 0).getDate();\n';
const PRORATE_BODY = "  const [y, m, d] = joined.split('-').map(Number);\n  const days = daysInMonth(y, m);\n  return Math.floor((fee * (days - d + 1)) / days);\n";
const SEATS_FIX = '  return Math.max(0, c.capacity - c.enrolled + c.absent - c.makeups);\n';
const SEATS_BUG = '  return Math.max(0, c.capacity - c.enrolled + c.absent);\n';
const SEATS_TEST = FINAL.makeupTest.slice(FINAL.makeupTest.indexOf("\ntest('空き"));
const V = {
  feeStart: swap(FINAL.fee, [[DAYS_FIX, "  throw new Error('TODO: daysInMonth');\n"], [PRORATE_BODY, "  throw new Error('TODO: prorate');\n"]]),
  feeBug: swap(FINAL.fee, [[DAYS_FIX, DAYS_BUG]]),
  makeupBug: swap(FINAL.makeup, [[SEATS_FIX, SEATS_BUG]]),
  makeupTestStart: FINAL.makeupTest.replace(SEATS_TEST, ''),
};

/* ------------------------------------------------------------------ helpers: commands with their real output */
const OUT = { tests: {}, server: [], seed: [], git: {}, qr: '', csv: '', results: {} };
const EPOCH = Date.now();
const ENV = { ...process.env, TZ: 'Asia/Tokyo', PORT: String(API_PORT), FORCE_COLOR: '0', NO_COLOR: '1', FAKE_EPOCH: String(EPOCH), DEV_CLOCK: '1' };
function sh(cmd, env = {}) {
  try { return execSync(cmd + ' 2>&1', { cwd: PROJ, env: { ...ENV, ...env }, encoding: 'utf8' }); } catch (e) { return e.stdout + (e.stderr || ''); }
}
const git = (args, date) => sh('git ' + args, date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {});

let server = null;
let restored = false;
function stopServer() { if (server) { try { execSync('taskkill /pid ' + server.pid + ' /T /F', { stdio: 'ignore' }); } catch (e) { /* gone */ } server = null; } }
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
const step = (s) => { lastStep = s; lastAt = Date.now(); log('step', s); };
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
const API = 'http://localhost:' + API_PORT;
const WEB = 'http://localhost:' + WEB_PORT;
let app = null, con = null;
async function clockTo(hhmm) {
  step('clock ' + hhmm);
  const now = T(hhmm);
  await fetch(API + '/dev/clock', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ now }) });
  for (const p of [app, con]) if (p && !p.isClosed()) await p.evaluate((t) => window.__setNow && window.__setNow(t), now);
}

/* ------------------------------------------------------------------ 0. the repository as it was (the evening before) */
log('project at the start (git)');
write(F.fee, V.feeStart);
fs.rmSync(path.join(PROJ, F.feeTest), { force: true });
write(F.makeup, V.makeupBug);
write(F.makeupTest, V.makeupTestStart);
fs.rmSync(path.join(PROJ, '.git'), { recursive: true, force: true });
fs.rmSync(path.join(PROJ, 'server/data'), { recursive: true, force: true });
sh('git init -q -b main');
sh('git config user.name "dev" && git config user.email "dev@example.invalid" && git config core.autocrlf false');
git('add -A');
git('commit -q -m "アプリ（予定・振替・連絡帳・月謝）、受付の画面、API"', '2026-11-13T22:10:00+09:00');
const START = { fee: V.feeStart, makeup: V.makeupBug, makeupTest: V.makeupTestStart };

/* ------------------------------------------------------------------ 1. the fee rules + tests: the month length of the wrong month → fixed */
write(F.fee, V.feeBug);
write(F.feeTest, FINAL.feeTest);
OUT.tests.t1 = sh('npm test');
log('T1', /ℹ fail 2/.test(OUT.tests.t1) ? 'fails as expected (2)' : 'UNEXPECTED:\n' + OUT.tests.t1);
write(F.fee, FINAL.fee);
OUT.tests.t2 = sh('npm test');
log('T2', /ℹ fail 0/.test(OUT.tests.t2) ? 'passes' : 'UNEXPECTED:\n' + OUT.tests.t2);

/* ------------------------------------------------------------------ 2. seed, server, the console, the app */
phase = 'seed';
OUT.seed.push(sh('npm run seed', { FAKE_NOW: T('17:47') }));
phase = 'server';
startServer(T('17:48'));
await until(/^\[server\] 11\/14/);
const b = await build({ name: 'app', entry: 'web-app.tsx', api: API });
OUT.bundle = b.bytes;
const web = await serve(path.join(WORK, 'harness/web'), WEB_PORT);
const appCap = await MC.start({ id: 'app-school-manager', global: 'APP_SNAPSHOT', file: 'app-snapshot.js', assets: 'assets/app', shots: SHOTS });
const conCap = await MC.start({ id: 'app-school-manager', global: 'CONSOLE_SNAPSHOT', file: 'console-snapshot.js', assets: 'assets/console', shots: SHOTS });

const C = (key) => { step('console ' + key); return conCap.capture(con, key, { url: 'http://localhost:3000/' }); };
const A = (key) => { step('app ' + key); return appCap.capture(app, key); };
const tapA = async (what, after = 1300) => { step('tap ' + what); await app.bringToFront(); await appCap.tap(app, what, { after }); };
const tapC = async (what, after = 1300) => { step('console tap ' + what); await con.bringToFront(); await conCap.tap(con, what, { after }); };
const reloadConsole = () => tapC('css:#reload', 1500);
async function openApp(at) {
  const p = await appCap.page({ width: 412, height: 859, now: at });
  onDialog(p);
  await p.evaluateOnNewDocument(() => { window.__GUARDIAN = 'G-001'; });
  await p.goto(WEB + '/app/index.html', { waitUntil: 'networkidle0' });
  await wait(1500);
  return p;
}
const text = (sel) => app.evaluate((s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }, sel);

phase = 'console';
await clockTo('17:50');
con = await conCap.page({ width: 1444, height: 947, now: T('17:50') });
onDialog(con);
await con.goto(API + '/', { waitUntil: 'domcontentloaded' });
await wait(1800);
await C('console-0');

phase = 'app';
await clockTo('17:52');
app = await openApp(T('17:52'));
await A('home-0');

/* ------------------------------------------------------------------ 3. absence → credit → 振替 into a class that is already full */
phase = 'absence';
await clockTo('17:54');
await tapA('css:[data-testid="lesson-C-0101-2026-11-21"] [role="button"]', 900);
await A('home-ask');
await tapA('欠席にする', 1500);
await A('home-absent');
OUT.results.absent = await text('body');
phase = 'makeup';
await clockTo('17:56');
await tapA('css:[data-testid="credit-4"] [role="button"]', 1500);
await A('makeup-0');
OUT.results.options = await text('body');
await tapA('css:[data-testid="opt-J-TUE-2026-11-17"]', 900);
await A('makeup-pick');
await tapA('予約する', 1500);
await A('home-booked');
phase = 'over';
await clockTo('17:58');
await reloadConsole();
await C('console-over');
OUT.results.over = await con.evaluate(() => document.querySelector('tr.over') ? document.querySelector('tr.over').innerText.replace(/\s+/g, ' ') : 'NO OVER ROW');

/* ------------------------------------------------------------------ 4. the fix: subtract the 振替 already booked; again from fresh data */
phase = 'fix-seats';
write(F.makeup, FINAL.makeup);
await until(/^\[server\] 11\/14/);
await clockTo('18:04');
write(F.makeupTest, FINAL.makeupTest);
OUT.tests.t3 = sh('npm test');
log('T3', /ℹ fail 0/.test(OUT.tests.t3) ? 'passes' : 'UNEXPECTED:\n' + OUT.tests.t3);
phase = 'reseed';
stopServer();
OUT.seed.push(sh('npm run seed', { FAKE_NOW: T('18:06') }));
phase = 'server2';
startServer(T('18:07'));
await until(/^\[server\] 11\/14/);
await app.close();
app = null;
phase = 'retry';
await clockTo('18:08');
app = await openApp(T('18:08'));
await A('home-r0');
await tapA('css:[data-testid="lesson-C-0101-2026-11-21"] [role="button"]', 900);
await tapA('欠席にする', 1500);
await A('home-r-absent');
await clockTo('18:09');
await tapA('css:[data-testid="credit-4"] [role="button"]', 1500);
await A('makeup-r0');
OUT.results.options2 = await text('body');
await tapA('css:[data-testid="opt-J-SAT11-2026-11-21"]', 900);
await A('makeup-r-pick');
await tapA('予約する', 1500);
await A('home-r-booked');
await reloadConsole();
await C('console-fixed');

/* ------------------------------------------------------------------ 5. りく's credit: only lessons until its expiry (11/30) */
phase = 'expiry';
await clockTo('18:12');
await tapA('css:[data-testid="credit-1"] [role="button"]', 1500);
await A('makeup-riku');
OUT.results.riku = await text('body');
await tapA('css:[aria-label="戻る"]', 900);

/* ------------------------------------------------------------------ 6. 連絡帳: the console sends, the app reads (per guardian) */
phase = 'note';
await clockTo('18:18');
await con.bringToFront();
await con.select('#template', 'test');
await wait(500);
await C('console-template');
await tapC('css:#send button[type="submit"]', 1600);
await C('console-sent');
await clockTo('18:20');
await tapA('css:[aria-label="連絡帳"]', 1500);
await A('notes-0');
const newest = await app.evaluate(() => document.querySelector('[data-testid^="note-"]').dataset.testid);
await tapA('css:[data-testid="' + newest + '"]', 1500);
await A('notes-open');
await clockTo('18:21');
await reloadConsole();
await C('console-read');

/* ------------------------------------------------------------------ 7. fees: the app's statement, the console, the CSV */
phase = 'fees';
await clockTo('18:26');
await tapA('css:[aria-label="月謝"]', 1500);
await A('fees-0');
OUT.results.fees = await text('body');
await clockTo('18:28');
const csv = await (await fetch(API + '/api/fees.csv?month=2026-11')).text();
OUT.csv = csv.replace(/^\ufeff/, '');
await wait(600);

/* ------------------------------------------------------------------ 8. the final tests, the commit, the Expo QR */
phase = 'final';
OUT.tests.t4 = sh('npm test');
OUT.git.status = git('status --short');
git('add -A');
OUT.git.commit = git('commit -m "月の日数（入会月の日割り）・振替の空き（予約済みの振替）を修正"', T('18:35'));
OUT.git.log = git('log --oneline');
log('git', OUT.git.commit.trim());
const DEV_URL = 'exp+kayoi://expo-development-client/?url=http%3A%2F%2F192.168.1.23%3A8081';
qrcode.generate(DEV_URL, { small: true }, (q) => { OUT.qr = q; });
OUT.devUrl = DEV_URL;
log('results', JSON.stringify(OUT.results).slice(0, 1500));

stopServer();
await appCap.finish();
await conCap.finish();
web.close();

const SHOW = ['docs/spec.md', 'package.json', '.gitignore', 'packages/rules/package.json', 'packages/rules/src/index.ts',
  'server/package.json', 'server/.env', 'server/src/db.ts', 'server/src/school.ts', 'server/src/index.ts', 'server/src/seed.ts', 'server/src/clock.ts',
  'server/public/console.html', 'server/public/console.js', 'server/public/console.css',
  'app/package.json', 'app/app.json', 'app/index.ts', 'app/App.tsx', 'app/.env', 'app/tsconfig.json', 'app/src/api.ts', 'app/src/ui.tsx',
  'app/src/screens/HomeScreen.tsx', 'app/src/screens/MakeupScreen.tsx', 'app/src/screens/NotesScreen.tsx', 'app/src/screens/FeesScreen.tsx'];
const files = Object.fromEntries(SHOW.map((rel) => [rel, read(rel)]));
Object.assign(files, { [F.fee]: START.fee, [F.makeup]: START.makeup, [F.makeupTest]: START.makeupTest });
const after = { feeBug: V.feeBug, fee: FINAL.fee, feeTest: FINAL.feeTest, makeup: FINAL.makeup, makeupTest: FINAL.makeupTest };
fs.writeFileSync(path.join(VIDEO, 'js/files.js'), "/* the project's files (movie-work/app-school-manager/kayoi) as the video shows them — generated by tools/snapshots/app-school-manager/capture.mjs */\nwindow.FILES = " + JSON.stringify({ F, files, after }, null, 1) + ';\n');
const shown = (t) => t.split(PROJ.replace(/\\/g, '/')).join('C:/dev/kayoi').split(':' + API_PORT).join(':3000');
fs.writeFileSync(path.join(VIDEO, 'js/outputs.js'), "/* real output of the project's commands (npm test, npm run seed / server, git), the fee CSV and the Expo QR code — generated by tools/snapshots/app-school-manager/capture.mjs (paths shown as C:\\\\dev\\\\kayoi, port " + API_PORT + ' as 3000) */\nwindow.OUTPUTS = ' + shown(JSON.stringify(OUT, null, 1)) + ';\n');
log('outputs written; files restored to the final version');
process.exit(0);
