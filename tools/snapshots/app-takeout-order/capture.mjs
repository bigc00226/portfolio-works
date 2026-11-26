/*
 * app-takeout-order — everything the video shows from the real project (movie-work/app-takeout-order/mochikaeri):
 *   - test runs (npm test = node:test): with the per-item tax (1 failure), fixed, and with the new slot test
 *   - npm run seed / npm run server (node --watch; it restarts by itself when slots.ts is saved) — the real output
 *   - the app's screens (react-native-web render of the real Expo code, tools/mobile/capture.js) against that server
 *   - the store board (/board) in Chrome, receiving the order and the status changes over the real WebSocket
 *   - git: the commit at the end (a sandbox repository, dated on the video's day)
 *   - the Expo QR code: drawn by qrcode-terminal (the library Expo CLI uses) for the dev-client URL
 * Writes public/videos/app-takeout-order/js/{app-snapshot.js, board-snapshot.js, outputs.js, files.js} + assets/app/.
 *   node tools/snapshots/app-takeout-order/capture.mjs     (then: npm run webp -- app-takeout-order)
 * The code as it was before each fix is the final code with the fix taken out (VARIANTS); the files are put back at the end.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const MOVIE = path.resolve(import.meta.dirname, '../../..');
const MC = require(path.join(MOVIE, 'tools/mobile/capture.js'));
const WORK = 'C:/Users/Administrator/Documents/movie-work/app-takeout-order';
const PROJ = path.join(WORK, 'mochikaeri');
const { build } = await import(pathToFileURL(path.join(WORK, 'harness/build.mjs')).href);
const { serve } = await import(pathToFileURL(path.join(WORK, 'harness/serve.mjs')).href);
const qrcode = require(path.join(WORK, 'node_modules/qrcode-terminal'));
const VIDEO = path.join(MOVIE, 'public/videos/app-takeout-order');
const SHOTS = process.env.SHOTS || '';
const API_PORT = 3711, WEB_PORT = 3712;   // (3000 is taken on this machine by the portfolio's dev server: shown as 3000)
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = MC.log;

/* ------------------------------------------------------------------ the project's files and their earlier versions */
const F = {
  cart: 'packages/shared/src/cart.ts', cartTest: 'packages/shared/src/cart.test.ts',
  slots: 'packages/shared/src/slots.ts', slotsTest: 'packages/shared/src/slots.test.ts',
  hook: 'app/src/hooks/useOrderStatus.ts',
};
const read = (rel) => fs.readFileSync(path.join(PROJ, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(PROJ, rel), text);
const FINAL = Object.fromEntries(Object.entries(F).map(([k, rel]) => [k, read(rel)]));
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('variant: not found: ' + a); return s.replace(a, b); }, text);

const CALC_FIXED = [
  '  // 消費税は税率ごとの合計から1回だけ計算し、端数は切り捨て（インボイス制度のルール）',
  '    tax: includedTax(amount, rate),',
];
const CALC_BUG = [
  '  // 消費税（内税）は1点ずつ計算して合計',
  '    tax: priced.filter((l) => l.taxRate === rate).reduce((s, l) => s + includedTax(l.unit, rate) * l.qty, 0),',
];
const calcStart = FINAL.cart.indexOf('export function calcCart(');
const V = {
  // 16:00 — calcCart not written yet
  cartStart: FINAL.cart.slice(0, calcStart) + "export function calcCart(lines: CartLine[]): CartTotal {\n  throw new Error('TODO: calcCart');\n}\n",
  cartBug: swap(FINAL.cart, [[CALC_FIXED[0], CALC_BUG[0]], [CALC_FIXED[1], CALC_BUG[1]]]),
  slotsBug: swap(FINAL.slots, [['  // カートの品数がまるごと入る枠だけ選べる\n', '  // 残りがある枠は選べる\n'], ['available: remaining >= cartCount', 'available: remaining > 0']]),
  slotsTestStart: FINAL.slotsTest.replace(/test\('カートの品数が残りより多い枠は選べない'[\s\S]*?\n\}\);\n\n/, ''),
  hookBug: swap(FINAL.hook, [['?order=${order.id}', '?order=${order.orderNo}']]),
};
if (V.slotsTestStart === FINAL.slotsTest) throw new Error('slots test variant');
// whatever happens, the project ends with its final files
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
const OUT = { tests: {}, server: [], seed: '', git: {}, alerts: [], qr: '', bundle: {} };
const ENV = { ...process.env, TZ: 'Asia/Tokyo', PUSH: 'off', PORT: String(API_PORT), FORCE_COLOR: '0', NO_COLOR: '1' };
function sh(cmd, env = {}) {
  try { return execSync(cmd + ' 2>&1', { cwd: PROJ, env: { ...ENV, ...env }, encoding: 'utf8' }); } catch (e) { return e.stdout + (e.stderr || ''); }
}
function git(args, date) {
  const env = date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {};
  return sh('git ' + args, env);
}

let phase = 'boot';
function startServer(now) {
  server = spawn('cmd.exe', ['/c', 'npm run server'], { cwd: PROJ, env: { ...ENV, FAKE_NOW: now } });
  const t0 = Date.now();
  const onData = (d) => String(d).split(/\r?\n/).forEach((line) => { if (line.trim() !== '' || OUT.server.length) OUT.server.push({ t: Date.now() - t0, phase, line }); });
  server.stdout.on('data', onData);
  server.stderr.on('data', onData);
}
async function until(re, ms = 20000) {
  const t0 = Date.now();
  const from = OUT.server.length;
  while (Date.now() - t0 < ms) { if (OUT.server.slice(from).some((l) => re.test(l.line))) return; await wait(100); }
  throw new Error('server: no line ' + re);
}
const serverSaw = async (re, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 20000)) { if (OUT.server.some((l) => re.test(l.line))) return; await wait(100); } throw new Error('server: never ' + re); };

/* ------------------------------------------------------------------ 0. the repository as it was at 16:00 */
log('project at 16:00 (git)');
write(F.cart, V.cartStart);
fs.rmSync(path.join(PROJ, F.cartTest), { force: true });
write(F.slots, V.slotsBug);
write(F.slotsTest, V.slotsTestStart);
write(F.hook, V.hookBug);
fs.rmSync(path.join(PROJ, '.git'), { recursive: true, force: true });
fs.rmSync(path.join(PROJ, 'server/data'), { recursive: true, force: true });
sh('git init -q -b main');
sh('git config user.name "mochikaeri" && git config user.email "dev@mochikaeri.invalid" && git config core.autocrlf false');
git('add -A');
git('commit -q -m "メニュー・受け取り枠・注文 API・店舗ボード・アプリの画面"', '2026-11-01T18:40:00+09:00');
const START = { cart: V.cartStart, slots: V.slotsBug, slotsTest: V.slotsTestStart, hook: V.hookBug };

/* ------------------------------------------------------------------ 1. calcCart + tests */
phase = 'test1';
write(F.cart, V.cartBug);
write(F.cartTest, FINAL.cartTest);
OUT.tests.t1 = sh('npm test');
log('T1', /ℹ fail 1/.test(OUT.tests.t1) ? 'fails as expected' : 'UNEXPECTED:\n' + OUT.tests.t1);
write(F.cart, FINAL.cart);
OUT.tests.t2 = sh('npm test');
log('T2', /ℹ fail 0/.test(OUT.tests.t2) ? 'passes' : 'UNEXPECTED:\n' + OUT.tests.t2);

/* ------------------------------------------------------------------ 2. seed, server, the web renders */
phase = 'seed';
OUT.seed = sh('npm run seed', { FAKE_NOW: '2026-11-02T16:22:00+09:00' });
log('seed', OUT.seed.trim().split('\n').pop());
phase = 'server';
startServer('2026-11-02T16:34:00+09:00');
await until(/本日の注文/);
const API = `http://localhost:${API_PORT}`;
// (the hook on disk is the 16:00 one: ?order=${order.orderNo}; the second bundle is the fixed code)
const bApp = await build({ name: 'app-bug', entry: 'web-app.tsx', api: API });
const bOrder = await build({ name: 'order-fixed', entry: 'web-order.tsx', api: API, patch: { 'useOrderStatus.ts': [['?order=${order.orderNo}', '?order=${order.id}']] } });
OUT.bundle = { app: bApp.bytes, order: bOrder.bytes };
const web = await serve(path.join(WORK, 'harness/web'), WEB_PORT);
const WEB = `http://localhost:${WEB_PORT}`;

const appCap = await MC.start({ id: 'app-takeout-order', global: 'APP_SNAPSHOT', file: 'app-snapshot.js', assets: 'assets/app', shots: SHOTS });
const boardCap = await MC.start({ id: 'app-takeout-order', global: 'BOARD_SNAPSHOT', file: 'board-snapshot.js', assets: 'assets/board', shots: SHOTS });
const BOARD_VIEW = { width: 1444, height: 947 };   // Chrome beside the emulator (1920 − 476), content area as the other videos
const BOARD_URL = 'http://localhost:3000/board';

/* ------------------------------------------------------------------ 3. the app: menu → item → cart */
phase = 'app';
const app = await appCap.page({ width: 412, height: 859, now: '2026-11-02T16:24:00+09:00' });
await app.goto(`${WEB}/app-bug/index.html`, { waitUntil: 'networkidle0' });
await wait(900);
const C = (key, o) => appCap.capture(app, key, o);
const T = (what, o) => appCap.tap(app, what, o);
await C('menu');
await T('唐揚げ弁当');
await C('item-karaage');
await T('大盛り');
await C('item-karaage-large');
await T('唐揚げ1個');
await C('item-karaage-topping');
await T('css:[aria-label="増やす"]');
await C('item-karaage-2');
await T('カートに入れる');
await C('menu-cart1');
await appCap.scroll(app, 560, '唐揚げ（3個）');
await T('唐揚げ（3個）');
await C('item-k3');
await T('css:[aria-label="増やす"]');
await C('item-k3-2');
await T('カートに入れる');
await C('menu-cart2');
await T('豚汁');
await C('item-tonjiru');
await T('カートに入れる');
await C('menu-cart3');
await T('カートを見る');
await C('cart');

/* ------------------------------------------------------------------ 4. pickup slots (bug) → 409 → fix → reload */
const board = await boardCap.page({ ...BOARD_VIEW, now: '2026-11-02T16:36:00+09:00' });
await board.goto(`${API}/board`, { waitUntil: 'networkidle0' });
await wait(1200);
phase = 'pickup';
await appCap.setNow(app, '2026-11-02T16:34:00+09:00');
await T('受け取り時間を選ぶ', { after: 1200 });
await C('pickup-bug', { inputs: [['input[placeholder="受け取りのときにお呼びします"]', 'name'], ['input[placeholder="090-1234-5678"]', 'phone']] });
await T('17:00');
await C('pickup-bug-1700', { inputs: [['input[placeholder="受け取りのときにお呼びします"]', 'name'], ['input[placeholder="090-1234-5678"]', 'phone']] });
await T('注文を確定する', { after: 1500 });
OUT.alerts = await app.evaluate(() => window.__alerts);
log('alert', JSON.stringify(OUT.alerts));
await C('pickup-bug-after', { inputs: [['input[placeholder="受け取りのときにお呼びします"]', 'name'], ['input[placeholder="090-1234-5678"]', 'phone']] });
// the test first (it fails on the code as it was), then the fix
write(F.slotsTest, FINAL.slotsTest);
OUT.tests.t3a = sh('npm test');
log('T3a', /ℹ fail 1/.test(OUT.tests.t3a) ? 'fails as expected' : 'UNEXPECTED:\n' + OUT.tests.t3a);
phase = 'fix-slots';
write(F.slots, FINAL.slots);
await until(/本日の注文/, 30000);
await wait(2600);   // the board reconnects (it retries every 2 s)
OUT.tests.t3 = sh('npm test');
log('T3', /ℹ fail 0/.test(OUT.tests.t3) ? 'passes' : 'UNEXPECTED:\n' + OUT.tests.t3);
phase = 'pickup-fixed';
await T('css:[aria-label="空き状況を更新"]', { after: 1000 });
await C('pickup-fixed', { inputs: [['input[placeholder="受け取りのときにお呼びします"]', 'name'], ['input[placeholder="090-1234-5678"]', 'phone']] });
await T('17:45');
await C('pickup-1745', { inputs: [['input[placeholder="受け取りのときにお呼びします"]', 'name'], ['input[placeholder="090-1234-5678"]', 'phone']] });
await boardCap.capture(board, 'board', { url: BOARD_URL });

/* ------------------------------------------------------------------ 5. the order → the board, in real time */
phase = 'order';
await T('注文を確定する', { after: 1600 });
await C('order-received');
await wait(400);
await boardCap.capture(board, 'board-new', { url: BOARD_URL });
await serverSaw(/接続 order=/);

/* ------------------------------------------------------------------ 6. status: cooking (app stale) → fix → ready → done */
// the video cuts to 17:10: the board's "NEW" mark goes away by itself after 60 s (board.js) — wait for it, as time passes
phase = 'later';
await wait(61500);
await boardCap.capture(board, 'board-new-later', { url: BOARD_URL });
phase = 'cooking';
await boardCap.tap(board, 'css:article[data-id="42"] button', { after: 900 });
await boardCap.capture(board, 'board-cooking', { url: BOARD_URL });
await wait(800);
await C('order-stale');
// the order the app holds (POST /api/orders' answer): read back from the board's list (same object, without push token)
const order42 = await board.evaluate(async () => (await (await fetch('/api/orders')).json()).find((o) => o.id === 42));
await app.close();   // (the buggy app's connection closes; Fast Refresh reconnects with the fixed hook)
phase = 'fix-hook';
const app2 = await appCap.page({ width: 412, height: 859, now: '2026-11-02T17:12:00+09:00' });
await app2.evaluateOnNewDocument((o) => { window.__ORDER = o; }, { id: order42.id, orderNo: order42.orderNo, pickup: order42.pickup, status: 'received', count: order42.count, total: order42.total, tax: order42.tax, lines: order42.lines });
await app2.goto(`${WEB}/order-fixed/index.html`, { waitUntil: 'networkidle0' });
await wait(1200);
await appCap.capture(app2, 'order-cooking');
phase = 'ready';
await boardCap.tap(board, 'css:article[data-id="42"] button', { after: 900 });
await boardCap.capture(board, 'board-ready', { url: BOARD_URL });
await wait(600);
await appCap.capture(app2, 'order-ready');
phase = 'done';
await boardCap.tap(board, 'css:article[data-id="42"] button', { after: 900 });
await boardCap.capture(board, 'board-done', { url: BOARD_URL });
await wait(600);
await appCap.capture(app2, 'order-done');
appCap.data.order = order42;
boardCap.data.order = order42;

/* ------------------------------------------------------------------ 7. the final tests, the commit */
phase = 'final';
write(F.hook, FINAL.hook);
OUT.tests.t4 = sh('npm test');
OUT.git.status = git('status --short');
git('add -A');
OUT.git.commit = git('commit -m "カートの計算（内消費税は税率ごとに1回）・受け取り枠の判定・注文状況の購読"', '2026-11-02T17:52:00+09:00');
OUT.git.log = git('log --oneline');
log('git', OUT.git.commit.trim());

/* ------------------------------------------------------------------ 8. Expo: the dev-client QR code (as Expo CLI draws it) */
const DEV_URL = 'exp+mochikaeri://expo-development-client/?url=http%3A%2F%2F192.168.1.23%3A8081';
qrcode.generate(DEV_URL, { small: true }, (q) => { OUT.qr = q; });
OUT.devUrl = DEV_URL;

/* ------------------------------------------------------------------ finish */
try { execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ }
server = null;
await appCap.finish();
await boardCap.finish();
web.close();

// the code the video shows (VS Code): the files at 16:00 + the versions after each change
const SHOW = ['docs/spec.md', 'package.json', '.gitignore', 'packages/shared/package.json', 'packages/shared/src/index.ts', 'packages/shared/src/menu.ts',
  'server/package.json', 'server/src/index.ts', 'server/src/orders.ts', 'server/src/db.ts', 'server/src/seed.ts', 'server/src/clock.ts', 'server/src/push.ts', 'server/src/orders.test.ts',
  'server/public/board.html', 'server/public/board.js', 'server/public/board.css',
  'app/package.json', 'app/app.json', 'app/index.ts', 'app/App.tsx', 'app/.env', 'app/tsconfig.json', 'app/src/api.ts', 'app/src/cart.tsx', 'app/src/nav.ts', 'app/src/push.ts', 'app/src/theme.ts', 'app/src/ui.tsx', 'app/src/images.ts',
  'app/src/screens/MenuScreen.tsx', 'app/src/screens/ItemScreen.tsx', 'app/src/screens/CartScreen.tsx', 'app/src/screens/PickupScreen.tsx', 'app/src/screens/OrderScreen.tsx'];
const files = Object.fromEntries(SHOW.map((rel) => [rel, read(rel)]));
Object.assign(files, { [F.cart]: START.cart, [F.slots]: START.slots, [F.slotsTest]: START.slotsTest, [F.hook]: START.hook });
const after = { cartBug: V.cartBug, cart: FINAL.cart, cartTest: FINAL.cartTest, slots: FINAL.slots, slotsTest: FINAL.slotsTest, hook: FINAL.hook };
fs.writeFileSync(path.join(VIDEO, 'js/files.js'), `/* the project's files (movie-work/app-takeout-order/mochikaeri) as the video shows them — generated by tools/snapshots/app-takeout-order/capture.mjs */\nwindow.FILES = ${JSON.stringify({ F, files, after }, null, 1)};\n`);
// the working folder → the path the video shows (C:\dev\mochikaeri); the capture's port → 3000 (the code's default)
const shown = (t) => t.split(PROJ.replace(/\\/g, '/')).join('C:/dev/mochikaeri').split(':' + API_PORT).join(':3000');
fs.writeFileSync(path.join(VIDEO, 'js/outputs.js'), `/* real output of the project's commands (npm test, npm run seed / server, git) and the Expo QR code — generated by tools/snapshots/app-takeout-order/capture.mjs (paths shown as C:\\dev\\mochikaeri, port ${API_PORT} as 3000) */\nwindow.OUTPUTS = ${shown(JSON.stringify(OUT, null, 1))};\n`);
log('outputs written; files restored to the final version');
process.exit(0);
