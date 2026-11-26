/*
 * app-site-report — everything the video shows from the real project (movie-work/app-site-report/genba-nippo):
 *   - test runs (npm test = node:test): the typed pipeline, then the tests for the orientation, the hash and the GPS
 *   - npm run server (node --watch) and npm run reprocess — the real output; the photos are processed for real
 *     (jpeg-js decode → EXIF orientation → resize → the 小黒板 rendered by resvg (WebAssembly) → jpeg-js encode →
 *     piexifjs EXIF → SHA-256)
 *   - the app's screens (react-native-web render of the real Expo code, tools/mobile/capture.js) against that server;
 *     the photo picker returns the drawn site photos (harness/photos, with their EXIF) — a stub of the device's gallery
 *   - the office page (/reports/2026-11-08) and the report PDF in Chrome's PDF viewer
 *   - git: the commit at the end (a sandbox repository, dated on the video's day; author dev <dev@example.invalid>)
 * Writes public/videos/app-site-report/js/{app-snapshot.js, web-snapshot.js, outputs.js, files.js} + assets/.
 *   node tools/snapshots/app-site-report/capture.mjs     (then: npm run webp -- app-site-report)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const MOVIE = path.resolve(import.meta.dirname, '../../..');
const MC = require(path.join(MOVIE, 'tools/mobile/capture.js'));
const sharp = require(path.join(MOVIE, 'node_modules/sharp'));
const WORK = 'C:/Users/Administrator/Documents/movie-work/app-site-report';
const PROJ = path.join(WORK, 'genba-nippo');
const { build } = await import(pathToFileURL(path.join(WORK, 'harness/build.mjs')).href);
const { serve } = await import(pathToFileURL(path.join(WORK, 'harness/serve.mjs')).href);
const qrcode = require(path.join(WORK, 'node_modules/qrcode-terminal'));
const VIDEO = path.join(MOVIE, 'public/videos/app-site-report');
const SHOTS = process.env.SHOTS || '';
const API_PORT = 4613, WEB_PORT = 4614;   // (shown as 3000, the code's default)
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = MC.log;

/* ------------------------------------------------------------------ the project's files and their earlier versions */
const F = { pipe: 'server/src/photo/pipeline.ts', test: 'server/src/pipeline.test.ts' };
const read = (rel) => fs.readFileSync(path.join(PROJ, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(PROJ, rel), text);
const FINAL = Object.fromEntries(Object.entries(F).map(([k, rel]) => [k, read(rel)]));
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('variant: not found: ' + a); return s.replace(a, b); }, text);

const GPS_OK = "  // 撮影日時・機種は引き継ぐ（位置情報は提出用の写真に残さない）\n  const jpeg = writeExif(encoded, { takenAt: exif.takenAt, make: exif.make, model: exif.model });";
const GPS_BUG = "  // 撮影日時・機種・位置情報は元の写真から引き継ぐ\n  const jpeg = writeExif(encoded, { takenAt: exif.takenAt, make: exif.make, model: exif.model, gps: exif.gps });";
const HASH_OK = "  // 改ざん検知：保存するバイト列（EXIF を書いたあと）のハッシュ\n  const sha256 = createHash('sha256').update(jpeg).digest('hex');";
const HASH_BUG = "  // 改ざん検知：写真のハッシュ（SHA-256）\n  const sha256 = createHash('sha256').update(encoded).digest('hex');";
const ROT_OK = 'let img = rotate(decode(original), exif.orientation);';
const ROT_BUG = 'let img = decode(original);';
const pipeFix2 = swap(FINAL.pipe, [[GPS_OK, GPS_BUG]]);
const pipeFix1 = swap(pipeFix2, [[HASH_OK, HASH_BUG]]);
const pipeBug = swap(pipeFix1, [[ROT_OK, ROT_BUG]]);
const PL = pipeBug.split('\n');
const p0 = PL.findIndex((l) => l.startsWith('export async function processPhoto('));
let p1 = p0;
while (PL[p1] !== '}') p1++;
const BODY = PL.slice(p0 + 1, p1);
const pipeStart = [...PL.slice(0, p0 + 1), "  throw new Error('TODO: processPhoto');", ...PL.slice(p1)].join('\n');
const IMPORT_HASH = "import { createHash } from 'node:crypto';\n";
const cut = (text, name) => text.replace(new RegExp(`\\ntest\\('${name}[\\s\\S]*$`), '');
const testHash = cut(FINAL.test, '提出用の写真に位置情報');
const testOrient = cut(testHash, '改ざん検知のハッシュ').replace(IMPORT_HASH, '');
const testStart = cut(testOrient, '縦に撮った写真');
if (testStart === testOrient || testOrient === testHash || testHash === FINAL.test || !testHash.includes(IMPORT_HASH)) throw new Error('test variants');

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
const OUT = { tests: {}, server: [], re: {}, git: {}, qr: '' };
const ENV = { ...process.env, TZ: 'Asia/Tokyo', PORT: String(API_PORT), FORCE_COLOR: '0', NO_COLOR: '1' };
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
async function until(re, ms = 90000) {
  const t0 = Date.now(), from = OUT.server.length;
  while (Date.now() - t0 < ms) { if (OUT.server.slice(from).some((l) => re.test(l.line))) return; await wait(100); }
  throw new Error('server: no line ' + re);
}
// the office page's photos as they were at each capture (reprocess overwrites the files): served again at the end
const PHOTO_CACHE = new Map();
async function keepPhotos(page) {
  const urls = await page.evaluate(() => [...document.images].map((i) => i.src));
  for (const u of urls) if (u.includes('/photos/') && !PHOTO_CACHE.has(u)) PHOTO_CACHE.set(u, Buffer.from(await (await fetch(u)).arrayBuffer()));
}
const expect = (name, text, re) => log(name, re.test(text) ? 'as expected' : 'UNEXPECTED:\n' + text);

/* ------------------------------------------------------------------ 0. the repository as it was at 18:30 */
log('project at 18:30 (git)');
write(F.pipe, pipeStart);
write(F.test, testStart);
fs.rmSync(path.join(PROJ, '.git'), { recursive: true, force: true });
fs.rmSync(path.join(PROJ, 'server/data'), { recursive: true, force: true });
sh('git init -q -b main');
sh('git config user.name "dev" && git config user.email "dev@example.invalid" && git config core.autocrlf false');
git('add -A');
git('commit -q -m "日報アプリ：画面・API・写真の部品（デコード・縮小・小黒板・EXIF）"', '2026-11-07T18:10:00+09:00');

/* ------------------------------------------------------------------ 1. processPhoto (typed) → the tests there are */
phase = 'test1';
write(F.pipe, pipeBug);
OUT.tests.t1 = sh('npm test');
expect('T1 passes (3)', OUT.tests.t1, /ℹ pass 3/);

/* ------------------------------------------------------------------ 2. the server, the app */
phase = 'server';
startServer('2026-11-08T19:02:00+09:00');
await until(/現場日報 API/);
const API = `http://localhost:${API_PORT}`;
const bApp = await build({ name: 'app', entry: 'web-app.tsx', api: API });
const camDir = path.join(WORK, 'harness/web/cam');
fs.mkdirSync(camDir, { recursive: true });
for (const f of fs.readdirSync(path.join(WORK, 'harness/photos'))) fs.copyFileSync(path.join(WORK, 'harness/photos', f), path.join(camDir, f));
const web = await serve(path.join(WORK, 'harness/web'), WEB_PORT);
log('app bundle', bApp.bytes);
const NAMES = { p1: 'IMG_20261108_094218.jpg', p2: 'IMG_20261108_101503.jpg', p3: 'IMG_20261108_132840.jpg', p4: 'IMG_20261108_085112.jpg' };
const TAKEN = { p1: '2026:11:08 09:42:18', p2: '2026:11:08 10:15:03', p3: '2026:11:08 13:28:40', p4: '2026:11:08 08:51:12' };
const PICK = ['p4', 'p1', 'p2', 'p3'].map((id) => ({ fileName: NAMES[id], uri: `http://localhost:${WEB_PORT}/cam/${id}-preview.jpg`, base64: fs.readFileSync(path.join(WORK, 'harness/photos', id + '.jpg')).toString('base64'), exif: { DateTimeOriginal: TAKEN[id] } }));

const appCap = await MC.start({ id: 'app-site-report', global: 'APP_SNAPSHOT', file: 'app-snapshot.js', assets: 'assets/app', shots: SHOTS });
const webCap = await MC.start({ id: 'app-site-report', global: 'WEB_SNAPSHOT', file: 'web-snapshot.js', assets: 'assets/web', shots: SHOTS });
const VIEW = { width: 1444, height: 947 };
const OFFICE_URL = 'http://localhost:3000/reports/2026-11-08';

phase = 'app';
const app = await appCap.page({ width: 412, height: 859, now: '2026-11-08T19:06:00+09:00' });
await app.evaluateOnNewDocument((p) => { window.__PICK = p; }, PICK);
await app.goto(`http://localhost:${WEB_PORT}/app/index.html`, { waitUntil: 'networkidle0' });
await wait(1200);
const C = (key, o) => appCap.capture(app, key, o);
const T = (what, o) => appCap.tap(app, what, o);
await C('r0');
await T('晴れ');
await C('r-weather');
await T('css:[aria-label="型枠工を増やす"]');
await C('r-workers');
await T('2F 床スラブ配筋');
await C('r-task1');
await T('2F 柱型枠建込み');
await C('r-tasks');
await appCap.scroll(app, 400, '作業内容');
await C('r-scrolled');
await T('＋ 写真を追加', { after: 900 });
await C('r-photos');
const boards = [['鉄筋工', '2F 床スラブ', null], ['型枠工', '2F 柱 C3', null], ['足場', '北面', '施工後'], ['搬入', '搬入口', '施工前']];
// (the picker returned p4, p1, p2, p3: p4 is the delivery in the morning)
const order = [['搬入', '搬入口', '施工前'], ['鉄筋工', '2F 床スラブ', null], ['型枠工', '2F 柱 C3', null], ['足場', '北面', '施工後']];
for (const [i, [tr, pa, st]] of order.entries()) {
  await T('小黒板：未入力', { after: 700 });
  await C(`b${i + 1}`);
  await T(tr);
  await T(pa);
  if (st) await T(st);
  await C(`b${i + 1}-set`);
  await T('この小黒板で保存', { after: 600 });
  await C(`r-b${i + 1}`);
}
void boards;
phase = 'offline';
await appCap.setNow(app, '2026-11-08T19:14:00+09:00');
await app.evaluate(() => window.__setOnline(false));
await wait(500);
await C('r-offline');
await T('端末に保存', { after: 900 });
await C('r-saved');
phase = 'online';
await appCap.setNow(app, '2026-11-08T19:17:00+09:00');
await app.evaluate(() => window.__setOnline(true));
await wait(500);
await C('r-online');
await T('送信', { after: 400 });
await until(/POST \/api\/reports 201/, 120000);
await wait(900);
await C('r-sent');

/* ------------------------------------------------------------------ 3. the office page: p2 sideways */
phase = 'office';
const office = await webCap.page({ ...VIEW, now: '2026-11-08T19:26:00+09:00' });
await office.goto(`${API}/reports/2026-11-08`, { waitUntil: 'networkidle0' });
await wait(900);
await webCap.capture(office, 'office-bug', { url: OFFICE_URL });
await keepPhotos(office);

/* ------------------------------------------------------------------ 4. the orientation: test, fix, reprocess */
phase = 'fix-rotate';
write(F.test, testOrient);
write(F.pipe, pipeFix1);
await until(/現場日報 API/);
OUT.tests.t2 = sh('npm test');
expect('T2 passes (4)', OUT.tests.t2, /ℹ pass 4/);
phase = 're1';
OUT.re.r1 = sh('npm run reprocess -- 2026-11-08');
log('re1', OUT.re.r1.trim().split('\n').pop());
phase = 'office2';
await office.reload({ waitUntil: 'networkidle0' });
await wait(900);
await webCap.capture(office, 'office-rotated', { url: OFFICE_URL });
await keepPhotos(office);

/* ------------------------------------------------------------------ 5. the tamper check: ✗ → fix → ✓ */
phase = 'verify';
await office.goto(`${API}/reports/2026-11-08?verify=1`, { waitUntil: 'networkidle0' });
await wait(900);
await webCap.capture(office, 'office-verify-bug', { url: OFFICE_URL + '?verify=1' });
await keepPhotos(office);
phase = 'fix-hash';
write(F.pipe, pipeFix2);
write(F.test, testHash);
await until(/現場日報 API/);
OUT.tests.t3 = sh('npm test');
expect('T3 passes (5)', OUT.tests.t3, /ℹ pass 5/);
phase = 're2';
OUT.re.r2 = sh('npm run reprocess -- 2026-11-08');
phase = 'verify2';
await office.reload({ waitUntil: 'networkidle0' });
await wait(900);
await webCap.capture(office, 'office-verify-ok', { url: OFFICE_URL + '?verify=1' });
await keepPhotos(office);

/* ------------------------------------------------------------------ 6. the GPS: the test first, then the fix */
phase = 'test-gps';
write(F.test, FINAL.test);
OUT.tests.t4 = sh('npm test');
expect('T4 fails (1)', OUT.tests.t4, /ℹ fail 1/);
phase = 'fix-gps';
write(F.pipe, FINAL.pipe);
await until(/現場日報 API/);
OUT.tests.t5 = sh('npm test');
expect('T5 passes (6)', OUT.tests.t5, /ℹ pass 6/);
phase = 're3';
OUT.re.r3 = sh('npm run reprocess -- 2026-11-08');
phase = 'final-page';
await office.reload({ waitUntil: 'networkidle0' });
await wait(900);
await webCap.capture(office, 'office-final', { url: OFFICE_URL + '?verify=1' });
await keepPhotos(office);

/* ------------------------------------------------------------------ 7. the report PDF in Chrome's viewer */
phase = 'pdf';
const pdfDir = path.join(VIDEO, 'assets/pdf');
fs.mkdirSync(pdfDir, { recursive: true });
const pv = await webCap.browser.newPage();
await pv.setViewport(VIEW);
await pv.goto(`${API}/reports/2026-11-08.pdf`).catch(() => {});
await wait(4500);
const png = path.join(pdfDir, 'nippo-2026-11-08.png');
await pv.screenshot({ path: png });
OUT.pdfTitle = await pv.title();
await pv.close();
fs.writeFileSync(path.join(pdfDir, 'nippo-2026-11-08.pdf'), Buffer.from(await (await fetch(`${API}/reports/2026-11-08.pdf`)).arrayBuffer()));
await sharp(png).webp({ quality: 86 }).toFile(png.replace(/\.png$/, '.webp'));
fs.rmSync(png);

/* ------------------------------------------------------------------ 8. the final tests, the commit */
phase = 'final';
OUT.tests.t6 = sh('npm test');
OUT.git.status = git('status --short');
git('add -A');
OUT.git.commit = git('commit -m "写真の加工：向きの補正・提出用は位置情報なし・ハッシュは保存するバイト列で"', '2026-11-08T20:52:00+09:00');
OUT.git.log = git('log --oneline');
log('git', OUT.git.commit.trim());

/* ------------------------------------------------------------------ 9. Expo: the dev-client QR code (as Expo CLI draws it) */
const DEV_URL = 'exp+genba-nippo://expo-development-client/?url=http%3A%2F%2F192.168.1.23%3A8081';
qrcode.generate(DEV_URL, { small: true }, (q) => { OUT.qr = q; });
OUT.devUrl = DEV_URL;

/* ------------------------------------------------------------------ finish */
stopServer();
const http = require('node:http');
const cacheSrv = http.createServer((req, res) => {
  const b = PHOTO_CACHE.get(`http://localhost:${API_PORT}${req.url}`);
  if (!b) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': 'image/jpeg' });
  res.end(b);
});
await new Promise((r) => cacheSrv.listen(API_PORT, r));
log('photos kept', PHOTO_CACHE.size);
await appCap.finish();
await webCap.finish();
cacheSrv.close();
web.close();

const SHOW = ['docs/spec.md', 'package.json', '.gitignore', 'packages/shared/package.json', 'packages/shared/src/index.ts', 'packages/shared/src/report.ts',
  'server/package.json', 'server/src/clock.ts', 'server/src/db.ts', 'server/src/index.ts', 'server/src/pages.ts', 'server/src/pdf.ts', 'server/src/reports.ts', 'server/src/test-helpers.ts',
  'server/src/photo/board.ts', 'server/src/photo/exif.ts', 'server/src/photo/image.ts', 'server/scripts/reprocess.ts', 'server/public/office.css',
  'app/package.json', 'app/app.json', 'app/index.ts', 'app/App.tsx', 'app/.env', 'app/tsconfig.json', 'app/src/api.ts', 'app/src/drafts.ts', 'app/src/photos.ts', 'app/src/state.ts', 'app/src/theme.ts', 'app/src/ui.tsx',
  'app/src/screens/ReportScreen.tsx', 'app/src/screens/BoardScreen.tsx'];
const files = Object.fromEntries(SHOW.map((rel) => [rel, read(rel)]));
Object.assign(files, { [F.pipe]: pipeStart, [F.test]: testStart });
const after = { pipeBug, pipeFix1, pipeFix2, pipe: FINAL.pipe, body: BODY, testOrient, testHash, test: FINAL.test };
fs.writeFileSync(path.join(VIDEO, 'js/files.js'), `/* the project's files (movie-work/app-site-report/genba-nippo) as the video shows them — generated by tools/snapshots/app-site-report/capture.mjs */\nwindow.FILES = ${JSON.stringify({ F, files, after }, null, 1)};\n`);
const shown = (t) => t.split(PROJ.replace(/\\/g, '/')).join('C:/dev/genba-nippo').split(PROJ.replace(/\//g, '\\\\')).join('C:\\\\dev\\\\genba-nippo').split(':' + API_PORT).join(':3000');
fs.writeFileSync(path.join(VIDEO, 'js/outputs.js'), `/* real output of the project's commands (npm test, npm run server / reprocess, git) and the Expo QR code — generated by tools/snapshots/app-site-report/capture.mjs (paths shown as C:\\dev\\genba-nippo, port ${API_PORT} as 3000) */\nwindow.OUTPUTS = ${shown(JSON.stringify(OUT, null, 1))};\n`);
log('outputs written; files restored to the final version');
process.exit(0);
