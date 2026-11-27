/*
 * app-taxi-dispatch — everything the video shows from the real project (movie-work/app-taxi-dispatch/mihon-taxi):
 *   - dart test / flutter test at each stage of the code: the fare with the night surcharge judged by the pickup time
 *     only (2 failures) → fixed; the race test of the dispatcher (an expired acceptance and the next car's acceptance at
 *     the same moment → both "assigned") → fixed; the driver app's offer countdown still ticking after its BLoC is
 *     closed (flutter test: a Timer still pending) → fixed; the final runs
 *   - the dispatch server (dart run, shelf + WebSocket) with its real log; the vehicles and their movement are a
 *     simulator (the server's own code), its clock is set to the video's time and fast-forwarded during the drives
 *   - both apps: one web build of the same Flutter project (lib/main_web.dart picks the passenger or the driver app),
 *     two phone-sized pages in headless Chrome, every tap real (tools/mobile/capture-image.js), screenshots per state
 *   - git (a sandbox repository dated on the video's day, author dev / dev@example.invalid)
 * Not run here: Android (no emulator, no Android build) — `flutter run` on the two emulators is drawn by the video.
 * The code as it was before each fix is the final code with the fix taken out (V).
 *   node tools/snapshots/app-taxi-dispatch/capture.mjs   (then: npm run webp -- app-taxi-dispatch)
 *   REUSE_BUILD=1 reuses movie-work/app-taxi-dispatch/web (built from the same final app code); SHOTS_ONLY=1 only the app part
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const MOVIE = path.resolve(import.meta.dirname, '../../..');
const MI = require(path.join(MOVIE, 'tools/mobile/capture-image.js'));
const WORK = 'C:/Users/Administrator/Documents/movie-work/app-taxi-dispatch';
const PROJ = path.join(WORK, 'mihon-taxi');
const VIDEO = path.join(MOVIE, 'public/videos/app-taxi-dispatch');
const API_PORT = 4775, WEB_PORT = 4776;   // shown as 8080 (the code's default)
const SHOTS = process.env.SHOTS || '';
const SHOTS_ONLY = !!process.env.SHOTS_ONLY;
const log = MI.log, wait = MI.wait;
const T = (hhmm) => `2026-11-11T${hhmm}:00+09:00`;

/* ------------------------------------------------------------------ the project's files and their earlier versions */
const F = {
  fare: 'packages/taxi_core/lib/src/fare.dart', fareTest: 'packages/taxi_core/test/fare_test.dart',
  disp: 'server/lib/dispatcher.dart', dispTest: 'server/test/dispatcher_test.dart',
  offer: 'app/lib/driver/offer_bloc.dart', offerTest: 'app/test/offer_test.dart',
};
const read = (rel) => fs.readFileSync(path.join(PROJ, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(PROJ, rel), text);
const BACKUP = path.join(WORK, 'harness/final');
for (const rel of Object.values(F)) { const b = path.join(BACKUP, rel); if (!fs.existsSync(b)) { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(path.join(PROJ, rel), b); } }
const FINAL = Object.fromEntries(Object.entries(F).map(([k, rel]) => [k, fs.readFileSync(path.join(BACKUP, rel), 'utf8')]));
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('variant: not found: ' + a.slice(0, 80)); return s.replace(a, () => b); }, text);
const between = (text, from, to) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)) + to.length);

// fare: the evening before = a TODO; typed in the video = judged by the pickup time only; fixed = per section of the drive
const FARE_FIX = between(FINAL.fare, '/// 走行の記録から運賃：', '  return Fare(yenFor(day + night * nightRate), day, night);\n}\n');
const FARE_BUG = '/// 走行の記録から運賃：乗った時刻が深夜なら 2 割増し\nFare fareOf(List<TrackPoint> track) {\n' +
  '  final meters = track.last.meters - track.first.meters;\n  final night = isNight(track.first.at);\n' +
  '  return Fare(yenFor(night ? meters * nightRate : meters.toDouble()), night ? 0 : meters, night ? meters : 0);\n}\n';
const FARE_TODO = "/// 走行の記録から運賃\nFare fareOf(List<TrackPoint> track) {\n  throw UnimplementedError('TODO: 運賃');\n}\n";
// dispatcher: accepted without checking which car the offer is for, and assigned only after the await (the save)
const ACCEPT_FIX = between(FINAL.disp, '  /// ドライバーの「受ける」', "    log('[dispatch] $rideId ${carId}号車で確定');\n    return true;\n  }\n");
const ACCEPT_BUG = "  /// ドライバーの「受ける」\n  Future<bool> accept(String rideId, int carId) async {\n    final r = rides[rideId];\n" +
  "    if (r == null || r.status != 'offering') return false;\n    await store.save(r);\n    r.status = 'assigned';\n    r.carId = carId;\n    r.timer?.cancel();\n" +
  "    log('[dispatch] $rideId ${carId}号車で確定');\n    return true;\n  }\n";
// the offer BLoC without close(): its countdown timer outlives it
const CLOSE_FIX = between(FINAL.offer, '\n  /// 画面を閉じたら', '    return super.close();\n  }\n');
const RACE_TEST = between(FINAL.dispTest, "\n  test('期限切れの承諾と", '  });\n');
const CLOSE_TEST = between(FINAL.offerTest, "\n  testWidgets('オファーの途中で", '  });\n');
const V = {
  fareTodo: swap(FINAL.fare, [[FARE_FIX, FARE_TODO]]),
  fareBug: swap(FINAL.fare, [[FARE_FIX, FARE_BUG]]),
  dispBug: swap(FINAL.disp, [[ACCEPT_FIX, ACCEPT_BUG]]),
  dispTestStart: swap(FINAL.dispTest, [[RACE_TEST, '']]),
  offerBug: swap(FINAL.offer, [[CLOSE_FIX, '']]),
  offerTestStart: swap(FINAL.offerTest, [[CLOSE_TEST, '']]),
};

/* ------------------------------------------------------------------ commands with their real output */
const OUT = { tests: {}, git: {}, server: [], results: {} };
const ENV = { ...process.env, NO_COLOR: '1', TERM: 'dumb' };
const BASH = 'C:/Program Files/Git/bin/bash.exe';
function sh(cmd, o = {}) {
  const full = `source /c/Users/Administrator/Documents/movie-work/toolchains/env.sh && cd "${path.join(PROJ, o.dir || '').replace(/\\/g, '/')}" && ${cmd} 2>&1`;
  try { return execFileSync(BASH, ['-c', full], { env: { ...ENV, ...(o.env || {}) }, encoding: 'utf8', maxBuffer: 64 << 20, timeout: o.timeout || 900000 }); } catch (e) { return (e.stdout || '') + (e.stderr || ''); }
}
const git = (args, date) => sh('git ' + args, { env: date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {} });
const test = (name, cmd, dir) => { const t0 = Date.now(); const o = sh(cmd, { dir }); OUT.tests[name] = o; log(name, ((Date.now() - t0) / 1000).toFixed(0) + ' s', (o.match(/(All tests passed!|Some tests failed\.)/) || ['?'])[0]); return o; };

let server = null, restored = false;
function stopServer() {
  if (server) { try { execFileSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' }); } catch (e) { /* gone */ } server = null; }
  // `dart run` runs the server in a child process of its own: whatever still listens on this capture's port is it
  try {
    const pids = new Set(execFileSync('netstat', ['-ano'], { encoding: 'utf8' }).split(/\r?\n/).filter((l) => l.includes(':' + API_PORT + ' ') && /LISTENING/.test(l)).map((l) => l.trim().split(/\s+/).pop()));
    for (const pid of pids) execFileSync('taskkill', ['/pid', pid, '/F'], { stdio: 'ignore' });
  } catch (e) { /* none */ }
}
function restore() { if (restored) return; restored = true; for (const [k, rel] of Object.entries(F)) write(rel, FINAL[k]); stopServer(); }
process.on('exit', restore);
process.on('uncaughtException', (e) => { console.error(e); restore(); process.exit(1); });
process.on('unhandledRejection', (e) => { console.error(e); restore(); process.exit(1); });
let lastAt = Date.now(), lastStep = 'boot';
const step = (s) => { lastStep = s; lastAt = Date.now(); log('step', s); };
setInterval(() => { if (Date.now() - lastAt > 900000) { console.error('WATCHDOG: no progress since ' + lastStep); process.exit(1); } }, 10000).unref();

if (!SHOTS_ONLY) {
  /* ---------------------------------------------------------------- 0. the repository as it was (the evening before) */
  step('start state + git');
  write(F.fare, V.fareTodo);
  fs.rmSync(path.join(PROJ, F.fareTest), { force: true });
  write(F.disp, V.dispBug);
  write(F.dispTest, V.dispTestStart);
  write(F.offer, V.offerBug);
  write(F.offerTest, V.offerTestStart);
  fs.rmSync(path.join(PROJ, '.git'), { recursive: true, force: true });
  sh('git init -q -b main && git config user.name "dev" && git config user.email "dev@example.invalid" && git config core.autocrlf false');
  git('add -A');
  git('commit -q -m "配車サーバー（shelf・WebSocket・シミュレーター）、乗客アプリとドライバーアプリ"', '2026-11-10T22:40:00+09:00');

  /* ---------------------------------------------------------------- 1. the fare: the night surcharge by the pickup time only */
  step('fare');
  write(F.fare, V.fareBug);
  write(F.fareTest, FINAL.fareTest);
  test('t1', 'dart test', 'packages/taxi_core');
  write(F.fare, FINAL.fare);
  test('t2', 'dart test', 'packages/taxi_core');

  /* ---------------------------------------------------------------- 2. the dispatcher: two acceptances at once */
  step('dispatcher');
  write(F.dispTest, FINAL.dispTest);
  test('t3', 'dart test', 'server');
  write(F.disp, FINAL.disp);
  test('t4', 'dart test', 'server');

  /* ---------------------------------------------------------------- 3. the driver app: the countdown after close() */
  step('offer');
  write(F.offerTest, FINAL.offerTest);
  test('t5', 'flutter test', 'app');
  write(F.offer, FINAL.offer);
  test('t6', 'flutter test', 'app');

  /* ---------------------------------------------------------------- 4. one web build of both apps (final code) */
  if (!process.env.REUSE_BUILD) {
    step('flutter build web');
    const t0 = Date.now();
    const o = sh('flutter build web -t lib/main_web.dart --release --no-web-resources-cdn', { dir: 'app', timeout: 1500000 });
    log('build', ((Date.now() - t0) / 1000).toFixed(0) + ' s', (o.match(/√ Built.*/) || [o.slice(-300)])[0]);
    if (!fs.existsSync(path.join(PROJ, 'app/build/web/main.dart.js'))) throw new Error('build failed:\n' + o);
    fs.rmSync(path.join(WORK, 'web'), { recursive: true, force: true });
    fs.cpSync(path.join(PROJ, 'app/build/web'), path.join(WORK, 'web'), { recursive: true });
  }
}

/* ------------------------------------------------------------------ 5. the server and both apps */
let phase = 'start';
fs.rmSync(path.join(PROJ, 'server/data'), { recursive: true, force: true });
function startServer(at) {
  server = spawn(BASH, ['-c', 'source /c/Users/Administrator/Documents/movie-work/toolchains/env.sh && dart run bin/server.dart'],
    { cwd: path.join(PROJ, 'server'), env: { ...ENV, PORT: String(API_PORT), DEV_CLOCK: '1', SIM_START: at, SIM_SPEED: '1' } });
  const onData = (d) => String(d).split(/\r?\n/).forEach((line) => { if (line.trim()) { OUT.server.push({ phase, line }); log('  ' + line); } });
  server.stdout.on('data', onData);
  server.stderr.on('data', onData);
}
async function until(re, ms = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (OUT.server.some((l) => re.test(l.line))) return; await wait(150); }
  throw new Error('server: no line ' + re);
}
const clock = (o) => fetch(`http://localhost:${API_PORT}/dev/clock`, { method: 'POST', body: JSON.stringify(o) }).then((r) => r.text());

step('server');
phase = 'server';
startServer('2026-11-11T21:49:20+09:00');   // the ride then runs from about 21:53 to 22:02 (across 22:00)
await until(/\[server\]/, 180000);
const web = await MI.serve(path.join(WORK, 'web'), WEB_PORT);
const cap = await MI.start({ id: 'app-taxi-dispatch', global: 'APP_SNAPSHOT', file: 'app-snapshot.js', assets: 'assets/app', dpr: 2, shots: SHOTS });
const S = async (page, key) => { step('shot ' + key); await page.bringToFront(); return cap.shot(page, key); };
const tap = async (page, what, o = {}) => { await page.bringToFront(); return cap.tap(page, what, o); };
const SRV = `server=ws://localhost:${API_PORT}`;
const labels = async (page) => (await cap.labels(page)).map((n) => n.label);

phase = 'driver-open';
const drv = await cap.page({ width: 412, height: 859, now: T('21:49') });
await cap.open(drv, `http://localhost:${WEB_PORT}/?app=driver&car=3&${SRV}`);
await S(drv, 'd-idle');
phase = 'passenger-open';
const pas = await cap.page({ width: 412, height: 859, now: T('21:50') });
await cap.open(pas, `http://localhost:${WEB_PORT}/?${SRV}`);
await S(pas, 'p-home');
await tap(pas, 'みほん駅', { nth: 0 });
await S(pas, 'p-from');
await tap(pas, 'ひがし団地', { nth: 1 });
await S(pas, 'p-est');
OUT.results.estimate = (await labels(pas)).filter((l) => /目安/.test(l));

// the request: 2号車 (nearest, a simulated car that does not answer) → 15 s → 3号車 (the driver app)
phase = 'request';
await tap(pas, 'タクシーを呼ぶ', { after: 800 });
await until(/2号車にオファー/);
await S(pas, 'p-search1');
await until(/3号車にオファー/, 30000);
phase = 'offer';
await wait(300);
await S(drv, 'd-offer-a');
await S(pas, 'p-search2');
await wait(1800);
await S(drv, 'd-offer-b');
OUT.results.countdown = (await labels(drv)).filter((l) => /^\d+$/.test(l));
phase = 'accept';
await tap(drv, '受ける', { after: 900 });
await until(/3号車で確定/);
await S(drv, 'd-pickup');
await S(pas, 'p-assigned');
// to the pickup (1,000 m = 2 minutes at 30 km/h): fast-forwarded
phase = 'to-pickup';
OUT.results.clock1 = await clock({ speed: 8 });
await until(/みほん駅に到着/, 60000);
await clock({ speed: 1 });
await wait(800);
await S(drv, 'd-at-pickup');
await S(pas, 'p-car-arrived');
phase = 'board';
await tap(drv, 'お客様が乗車', { after: 700 });
await until(/乗車（みほん駅/);
OUT.results.clock2 = await clock({ speed: 16 });
await wait(9000);
await S(pas, 'p-riding');
await S(drv, 'd-riding');
phase = 'arrive';
await until(/到着 \d+ m/, 120000);
await clock({ speed: 1 });
await wait(800);
await S(pas, 'p-arrived');
await S(drv, 'd-arrived');
OUT.results.receipt = (await labels(pas)).filter((l) => /運賃|距離|乗車/.test(l));
log('results', JSON.stringify(OUT.results));
stopServer();
await cap.finish();
web.close();
if (SHOTS_ONLY) { log('screenshots done (SHOTS_ONLY)'); process.exit(0); }

/* ------------------------------------------------------------------ 6. the final tests, the commit */
step('final');
test('t7', 'dart test', 'server');
OUT.git.status = git('status --short');
git('add -A');
OUT.git.commit = git('commit -m "運賃の深夜割増を区間ごとに・承諾の確定を 1 台だけに・オファーのタイマーを止める"', T('22:09'));
OUT.git.log = git('log --oneline');
log('git', OUT.git.commit.trim());

/* ------------------------------------------------------------------ files.js / outputs.js */
const SHOW = ['docs/spec.md', '.gitignore', 'packages/taxi_core/pubspec.yaml', 'packages/taxi_core/lib/taxi_core.dart', 'packages/taxi_core/lib/src/town.dart',
  'server/pubspec.yaml', 'server/bin/server.dart', 'server/lib/sim.dart', 'server/lib/store.dart',
  'app/pubspec.yaml', 'app/lib/main.dart', 'app/lib/main_driver.dart', 'app/lib/main_web.dart', 'app/lib/common/link.dart', 'app/lib/common/town_map.dart',
  'app/lib/passenger/passenger_cubit.dart', 'app/lib/passenger/passenger_app.dart', 'app/lib/driver/driver_app.dart'];
const files = Object.fromEntries(SHOW.map((rel) => [rel, read(rel)]));
Object.assign(files, { [F.fare]: V.fareTodo, [F.disp]: V.dispBug, [F.dispTest]: V.dispTestStart, [F.offer]: V.offerBug, [F.offerTest]: V.offerTestStart });
const after = { fareBug: V.fareBug, fare: FINAL.fare, fareTest: FINAL.fareTest, disp: FINAL.disp, dispTest: FINAL.dispTest, offer: FINAL.offer, offerTest: FINAL.offerTest };
fs.mkdirSync(path.join(VIDEO, 'js'), { recursive: true });
fs.writeFileSync(path.join(VIDEO, 'js/files.js'), `/* the project's files (movie-work/app-taxi-dispatch/mihon-taxi) as the video shows them — generated by tools/snapshots/app-taxi-dispatch/capture.mjs */\nwindow.FILES = ${JSON.stringify({ F, files, after }, null, 1)};\n`);
const P1 = PROJ.replace(/\\/g, '/');
const shown = (t) => t.split(P1).join('C:/dev/mihon-taxi').split(P1.replace(/\//g, '\\')).join('C:\\dev\\mihon-taxi').split(P1.replace(/\//g, '\\\\')).join('C:\\\\dev\\\\mihon-taxi').split(':' + API_PORT).join(':8080');
fs.writeFileSync(path.join(VIDEO, 'js/outputs.js'), `/* real output of the project's commands (dart test, flutter test, dart run bin/server.dart, git) — generated by tools/snapshots/app-taxi-dispatch/capture.mjs (paths shown as C:\\dev\\mihon-taxi, port ${API_PORT} as 8080) */\nwindow.OUTPUTS = ${shown(JSON.stringify(OUT, null, 1))};\n`);
log('outputs written; files restored to the final version');
process.exit(0);
