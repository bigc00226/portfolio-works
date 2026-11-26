/*
 * app-point-card — everything the video shows from the real project (movie-work/app-point-card/hidamari-point):
 *   - test runs (npm test = node:test, PGlite in memory): the lots used oldest-earned first (1 failure) → fixed;
 *     the concurrent-redemption test (1 failure) → fixed; the settlement test
 *   - npm run seed / npm run server (node --watch: it restarts by itself when a file is saved) — the real output
 *   - npm run race: two stores redeem the same member's points at the same moment (real concurrent HTTP requests)
 *   - the app's screens (react-native-web render of the real Expo code, tools/mobile/capture.js) against that server
 *   - the store register (/register) and the settlement page (/admin/settlement) in Chrome
 *   - git: the commit at the end (a sandbox repository, dated on the video's day; author dev <dev@example.invalid>)
 *   - the Expo QR code: drawn by qrcode-terminal (the library Expo CLI uses) for the dev-client URL
 * Writes public/videos/app-point-card/js/{app-snapshot.js, web-snapshot.js, outputs.js, files.js} + assets/.
 *   node tools/snapshots/app-point-card/capture.mjs     (then: npm run webp -- app-point-card)
 * The code as it was before each fix is the final code with the fix taken out (variants); the files are put back at the end.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const MOVIE = path.resolve(import.meta.dirname, '../../..');
const MC = require(path.join(MOVIE, 'tools/mobile/capture.js'));
const WORK = 'C:/Users/Administrator/Documents/movie-work/app-point-card';
const PROJ = path.join(WORK, 'hidamari-point');
const { build } = await import(pathToFileURL(path.join(WORK, 'harness/build.mjs')).href);
const { serve } = await import(pathToFileURL(path.join(WORK, 'harness/serve.mjs')).href);
const qrcode = require(path.join(WORK, 'node_modules/qrcode-terminal'));
const VIDEO = path.join(MOVIE, 'public/videos/app-point-card');
const SHOTS = process.env.SHOTS || '';
const API_PORT = 4611, WEB_PORT = 4612;   // (shown as 3000, the code's default)
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = MC.log;

/* ------------------------------------------------------------------ the project's files and their earlier versions */
const F = { ledger: 'server/src/ledger.ts', ledgerTest: 'server/src/ledger.test.ts', settle: 'server/src/settlement.ts', settleTest: 'server/src/settlement.test.ts' };
const read = (rel) => fs.readFileSync(path.join(PROJ, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(PROJ, rel), text);
const FINAL = Object.fromEntries(Object.entries(F).map(([k, rel]) => [k, read(rel)]));
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('variant: not found: ' + a); return s.replace(a, b); }, text);

const TX = `  return db.transaction(async (tx) => {
    // 同じ会員の利用は 1 件ずつ（別の店で同時に使われても二重に使わない）
    await tx.query('SELECT id FROM members WHERE id = $1 FOR UPDATE', [memberId]);
    return use(tx, memberId, storeId, points, at);
  });`;
const NO_TX = '  return use(db, memberId, storeId, points, at);';
const L = FINAL.ledger.split('\n');
const u0 = L.findIndex((l) => l.startsWith('async function use('));
let u1 = u0;
while (L[u1] !== '}') u1++;
const USE_BODY = L.slice(u0 + 1, u1);
const ledgerFix1 = swap(FINAL.ledger, [[TX, NO_TX]]);
const V = {
  ledgerStart: [...ledgerFix1.split('\n').slice(0, u0 + 1 - 4), "  throw new Error('TODO: use');", ...ledgerFix1.split('\n').slice(u1 - 4)].join('\n'),
  ledgerBug1: swap(ledgerFix1, [['ORDER BY expires_at, id', 'ORDER BY earned_at, id']]),
  ledgerFix1,
  testStart: FINAL.ledgerTest.replace(/\ntest\('使うときは期限の近いポイントから[\s\S]*$/, ''),
  testFifo: FINAL.ledgerTest.replace(/\ntest\('2 つの店で同時に使っても[\s\S]*$/, ''),
  settleBug: swap(FINAL.settle, [['    // 加盟店の負担は通常分だけ（2 倍デーの上乗せ分は商店会の負担）\n    const storePays = r.issued - r.bonus;', '    const storePays = r.issued;']]),
};
// (the use() body: 4 lines fewer in the variant without the transaction — check the cut)
if (!V.ledgerStart.includes("async function use(q: Q, memberId: string, storeId: string, points: number, at: Date) {\n  throw new Error('TODO: use');\n}")) throw new Error('ledgerStart variant');
if (V.testStart === FINAL.ledgerTest || V.testFifo === FINAL.ledgerTest) throw new Error('test variants');

let server = null;
let restored = false;
function restore() {
  if (restored) return;
  restored = true;
  for (const [k, rel] of Object.entries(F)) write(rel, FINAL[k]);
  if (server) { try { execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } }
}
process.on('exit', restore);
process.on('uncaughtException', (e) => { console.error(e); restore(); process.exit(1); });
process.on('unhandledRejection', (e) => { console.error(e); restore(); process.exit(1); });

/* ------------------------------------------------------------------ helpers: commands with their real output */
const OUT = { tests: {}, server: [], seed: '', seed2: '', race: {}, git: {}, qr: '' };
const ENV = { ...process.env, TZ: 'Asia/Tokyo', PORT: String(API_PORT), API_URL: `http://localhost:${API_PORT}`, FORCE_COLOR: '0', NO_COLOR: '1' };
function sh(cmd, env = {}) {
  try { return execSync(cmd + ' 2>&1', { cwd: PROJ, env: { ...ENV, ...env }, encoding: 'utf8' }); } catch (e) { return e.stdout + (e.stderr || ''); }
}
const git = (args, date) => sh('git ' + args, date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {});
let phase = 'boot';
function startServer(now) {
  server = spawn('cmd.exe', ['/c', 'npm run server'], { cwd: PROJ, env: { ...ENV, FAKE_NOW: now } });
  const onData = (d) => String(d).split(/\r?\n/).forEach((line) => { if (line.trim() !== '') OUT.server.push({ phase, line }); });
  server.stdout.on('data', onData);
  server.stderr.on('data', onData);
}
function stopServer() { try { execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } server = null; }
async function until(re, ms = 60000) {
  const t0 = Date.now(), from = OUT.server.length;
  while (Date.now() - t0 < ms) { if (OUT.server.slice(from).some((l) => re.test(l.line))) return; await wait(100); }
  throw new Error('server: no line ' + re);
}
const expect = (name, text, re) => log(name, re.test(text) ? 'as expected' : 'UNEXPECTED:\n' + text);

/* ------------------------------------------------------------------ 0. the repository as it was at 15:00 */
log('project at 15:00 (git)');
write(F.ledger, V.ledgerStart);
write(F.ledgerTest, V.testStart);
write(F.settle, V.settleBug);
fs.rmSync(path.join(PROJ, F.settleTest), { force: true });
fs.rmSync(path.join(PROJ, '.git'), { recursive: true, force: true });
fs.rmSync(path.join(PROJ, 'server/data'), { recursive: true, force: true });
sh('git init -q -b main');
sh('git config user.name "dev" && git config user.email "dev@example.invalid" && git config core.autocrlf false');
git('add -A');
git('commit -q -m "台帳（付与・失効）・精算・レジとアプリの画面"', '2026-11-05T19:40:00+09:00');

/* ------------------------------------------------------------------ 1. use(): oldest-earned first (bug) → expires first */
phase = 'test1';
write(F.ledger, V.ledgerBug1);
write(F.ledgerTest, V.testFifo);
OUT.tests.t1 = sh('npm test');
expect('T1 fails', OUT.tests.t1, /ℹ fail 1/);
write(F.ledger, V.ledgerFix1);
OUT.tests.t2 = sh('npm test');
expect('T2 passes', OUT.tests.t2, /ℹ fail 0/);

/* ------------------------------------------------------------------ 2. seed, server, the app */
phase = 'seed';
OUT.seed = sh('npm run seed', { FAKE_NOW: '2026-11-06T15:21:00+09:00' });
log('seed', OUT.seed.trim().split('\n').pop());
phase = 'server';
startServer('2026-11-06T15:24:00+09:00');
await until(/今日は/);
const API = `http://localhost:${API_PORT}`;
const bApp = await build({ name: 'app', entry: 'web-app.tsx', api: API });
const web = await serve(path.join(WORK, 'harness/web'), WEB_PORT);
log('app bundle', bApp.bytes);

const appCap = await MC.start({ id: 'app-point-card', global: 'APP_SNAPSHOT', file: 'app-snapshot.js', assets: 'assets/app', shots: SHOTS });
const webCap = await MC.start({ id: 'app-point-card', global: 'WEB_SNAPSHOT', file: 'web-snapshot.js', assets: 'assets/web', shots: SHOTS });
const VIEW = { width: 1444, height: 947 };   // Chrome beside the emulator (as app-takeout-order)
const REG_URL = 'http://localhost:3000/register?store=S01';
const SET_URL = 'http://localhost:3000/admin/settlement?month=2026-10';

phase = 'app';
const app = await appCap.page({ width: 412, height: 859, now: '2026-11-06T15:27:00+09:00' });
await app.goto(`http://localhost:${WEB_PORT}/app/index.html`, { waitUntil: 'networkidle0' });
await wait(1200);
const C = (key, o) => appCap.capture(app, key, o);
const T = (what, o) => appCap.tap(app, what, o);
await C('home');
await T('ポイントの履歴', { after: 1200 });
await C('history');
await T('css:[aria-label="戻る"]', { after: 500 });
await C('home-back');

/* ------------------------------------------------------------------ 3. the store register: scan → amount → earn */
phase = 'register';
const reg = await webCap.page({ ...VIEW, now: '2026-11-06T15:31:00+09:00' });
await reg.goto(`${API}/register?store=S01`, { waitUntil: 'networkidle0' });
await wait(800);
await webCap.capture(reg, 'reg', { url: REG_URL, inputs: [['#code', 'code']] });
await reg.type('#code', '1024-4420');
await reg.keyboard.press('Enter');
await wait(900);
await webCap.capture(reg, 'reg-member', { url: REG_URL, inputs: [['#amount', 'amount']] });
await reg.type('#amount', '1280', { delay: 60 });
await wait(900);
await webCap.capture(reg, 'reg-amount', { url: REG_URL, inputs: [['#amount', 'amount']] });
await reg.click('#earnBtn');
await wait(1000);
await webCap.capture(reg, 'reg-earned', { url: REG_URL, inputs: [['#amount', 'amount']] });
phase = 'app2';
await appCap.setNow(app, '2026-11-06T15:34:00+09:00');
await T('css:[aria-label="残高を更新"]', { after: 1200 });
await C('home-earned');
await T('ポイントの履歴', { after: 1200 });
await C('history-earned');
await T('css:[aria-label="戻る"]', { after: 500 });

/* ------------------------------------------------------------------ 4. the race: two stores at once (bug) */
// (over HTTP the two requests do not overlap: PGlite runs in the server's process and finishes one request before the
// next — the video says so; the test then calls redeem() twice at the same moment, where they do overlap)
phase = 'race1';
OUT.race.r1 = sh('npm run race');
expect('race1 (no overlap over HTTP: one 409)', OUT.race.r1, / 409 /);
await appCap.setNow(app, '2026-11-06T15:58:00+09:00');
await T('css:[aria-label="残高を更新"]', { after: 1200 });
await C('home-race');
await T('ポイントの履歴', { after: 1200 });
await C('history-race');
await T('css:[aria-label="戻る"]', { after: 500 });
phase = 'test3';
write(F.ledgerTest, FINAL.ledgerTest);
OUT.tests.t3 = sh('npm test');
expect('T3 fails', OUT.tests.t3, /ℹ fail 1/);
phase = 'fix-tx';
write(F.ledger, FINAL.ledger);
await until(/今日は/, 90000);
OUT.tests.t4 = sh('npm test');
expect('T4 passes', OUT.tests.t4, /ℹ fail 0/);

/* ------------------------------------------------------------------ 5. the settlement page (bug) → fix → reload */
phase = 'settle';
const adm = await webCap.page({ ...VIEW, now: '2026-11-06T16:24:00+09:00' });
await adm.goto(`${API}/admin/settlement?month=2026-10`, { waitUntil: 'networkidle0' });
await wait(800);
await webCap.capture(adm, 'settle-bug', { url: SET_URL });
phase = 'fix-settle';
write(F.settle, FINAL.settle);
write(F.settleTest, FINAL.settleTest);
await until(/今日は/, 90000);
OUT.tests.t5 = sh('npm test');
expect('T5 passes', OUT.tests.t5, /ℹ fail 0/);
phase = 'settle2';
await adm.reload({ waitUntil: 'networkidle0' });
await wait(800);
await webCap.capture(adm, 'settle-fixed', { url: SET_URL });

/* ------------------------------------------------------------------ 6. the final tests, the commit */
phase = 'final';
OUT.tests.t6 = sh('npm test');
OUT.git.status = git('status --short');
git('add -A');
OUT.git.commit = git('commit -m "ポイントの利用（期限の近い順・同じ会員は1件ずつ）・精算の負担を修正"', '2026-11-06T16:52:00+09:00');
OUT.git.log = git('log --oneline');
log('git', OUT.git.commit.trim());

/* ------------------------------------------------------------------ 7. Expo: the dev-client QR code (as Expo CLI draws it) */
const DEV_URL = 'exp+hidamari-point://expo-development-client/?url=http%3A%2F%2F192.168.1.23%3A8081';
qrcode.generate(DEV_URL, { small: true }, (q) => { OUT.qr = q; });
OUT.devUrl = DEV_URL;

/* ------------------------------------------------------------------ finish */
stopServer();
await appCap.finish();
await webCap.finish();
web.close();

const SHOW = ['docs/spec.md', 'package.json', '.gitignore', 'packages/shared/package.json', 'packages/shared/src/index.ts', 'packages/shared/src/points.ts', 'packages/shared/src/points.test.ts', 'packages/shared/src/stores.ts',
  'server/package.json', 'server/src/clock.ts', 'server/src/db.ts', 'server/src/index.ts', 'server/src/pages.ts', 'server/src/seed.ts', 'server/src/test-helpers.ts', 'server/scripts/race.ts',
  'server/public/register.html', 'server/public/register.js', 'server/public/register.css', 'server/public/admin.css',
  'app/package.json', 'app/app.json', 'app/index.ts', 'app/App.tsx', 'app/.env', 'app/tsconfig.json', 'app/src/api.ts', 'app/src/member.ts', 'app/src/MemberQr.tsx', 'app/src/nav.ts', 'app/src/theme.ts', 'app/src/ui.tsx',
  'app/src/screens/HomeScreen.tsx', 'app/src/screens/HistoryScreen.tsx', 'app/src/screens/StoresScreen.tsx'];
const files = Object.fromEntries(SHOW.map((rel) => [rel, read(rel)]));
Object.assign(files, { [F.ledger]: V.ledgerStart, [F.ledgerTest]: V.testStart, [F.settle]: V.settleBug });
const after = { ledgerBug1: V.ledgerBug1, ledgerFix1: V.ledgerFix1, ledger: FINAL.ledger, testFifo: V.testFifo, ledgerTest: FINAL.ledgerTest, settle: FINAL.settle, settleTest: FINAL.settleTest, useBody: USE_BODY };
fs.writeFileSync(path.join(VIDEO, 'js/files.js'), `/* the project's files (movie-work/app-point-card/hidamari-point) as the video shows them — generated by tools/snapshots/app-point-card/capture.mjs */\nwindow.FILES = ${JSON.stringify({ F, files, after }, null, 1)};\n`);
// the working folder → the path the video shows (C:\dev\hidamari-point); the capture's port → 3000 (the code's default)
const shown = (t) => t.split(PROJ.replace(/\\/g, '/')).join('C:/dev/hidamari-point').split(PROJ.replace(/\//g, '\\\\')).join('C:\\\\dev\\\\hidamari-point').split(':' + API_PORT).join(':3000');
fs.writeFileSync(path.join(VIDEO, 'js/outputs.js'), `/* real output of the project's commands (npm test, npm run seed / server / race, git) and the Expo QR code — generated by tools/snapshots/app-point-card/capture.mjs (paths shown as C:\\dev\\hidamari-point, port ${API_PORT} as 3000) */\nwindow.OUTPUTS = ${shown(JSON.stringify(OUT, null, 1))};\n`);
log('outputs written; files restored to the final version');
process.exit(0);
