/*
 * app-condo-vote — everything the video shows from the real project (movie-work/app-condo-vote/kumiai-note):
 *   - dart test (packages/condo_core) at each stage of the code: the tally of the general meeting with its two mistakes
 *     (a special resolution checked by the voting rights only; the voting rights rounded per unit to 1/10000, so they
 *     add up to 9,999 and exactly 3/4 is rejected) → fixed; the co-owned unit counted twice (one ballot per person
 *     instead of per owner, and the second co-owner accepted) → test → fixed
 *   - the server (dart run bin/server.dart: shelf + SQLite) with its real log, twice: with the co-owner mistake and fixed;
 *     its clock is set to the video's time (DEV_NOW); it also serves the app's web build
 *   - the app: one web build (flutter build web) of the final app code; three pages in headless Chrome — two phones of the
 *     co-owners of 302 (412 × 859, Android UA) and the board's PC page (1060 × 860) — every tap real
 *     (tools/mobile/capture-image.js), screenshots per state
 *   - flutter analyze, git (a sandbox repository dated on the video's day, author dev / dev@example.invalid)
 * Not run here: Android (no emulator) — `flutter run` on the two emulators is drawn by the video.
 * The code as it was before each fix is the final code with the fix taken out (V).
 *   node tools/snapshots/app-condo-vote/capture.mjs   (then: npm run webp -- app-condo-vote)
 *   REUSE_BUILD=1 reuses app/build/web (built from the same final app code); SHOTS_ONLY=1 only the app part
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const MOVIE = path.resolve(import.meta.dirname, '../../..');
const MI = require(path.join(MOVIE, 'tools/mobile/capture-image.js'));
const WORK = 'C:/Users/Administrator/Documents/movie-work/app-condo-vote';
const PROJ = path.join(WORK, 'kumiai-note');
const VIDEO = path.join(MOVIE, 'public/videos/app-condo-vote');
const PORT = 4781;   // shown as 8080 (the code's default)
const SHOTS = process.env.SHOTS || '';
const SHOTS_ONLY = !!process.env.SHOTS_ONLY;
const log = MI.log, wait = MI.wait;
const T = (hhmm) => `2026-11-15T${hhmm}:00+09:00`;

/* ------------------------------------------------------------------ the project's files and their earlier versions */
const CORE = 'packages/condo_core/';
const F = {
  tally: CORE + 'lib/src/tally.dart', building: CORE + 'lib/src/building.dart', ballots: CORE + 'lib/src/ballots.dart',
  tallyTest: CORE + 'test/tally_test.dart', ballotsTest: CORE + 'test/ballots_test.dart',
};
const read = (rel) => fs.readFileSync(path.join(PROJ, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(PROJ, rel), text);
const BACKUP = path.join(WORK, 'harness/final');
for (const rel of Object.values(F)) { const b = path.join(BACKUP, rel); if (!fs.existsSync(b)) { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(path.join(PROJ, rel), b); } }
const FINAL = Object.fromEntries(Object.entries(F).map(([k, rel]) => [k, fs.readFileSync(path.join(BACKUP, rel), 'utf8')]));
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('variant: not found: ' + a.slice(0, 80)); return s.replace(a, () => b); }, text);
const between = (text, from, to) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)) + to.length);

// tally: the evening before = TODOs; typed in the video = a special resolution by the voting rights only; fixed = both counts
const PASSED_FIX = between(FINAL.tally, '  bool get passed => switch', '  };\n');
const PASSED_TODO = "  bool get passed => throw UnimplementedError('TODO: 可決かどうか');\n";
const SPECIAL_FIX = '      quorum && yes.owners * 4 >= present.owners * 3 && yes.rights * 4 >= present.rights * 3,\n';
const SPECIAL_BUG = '      quorum && yes.rights * 4 >= present.rights * 3,\n';
const BODY_FIX = between(FINAL.tally, '  final total = Count(', '  return AgendaResult(a, total, present, yes);\n');
const BODY_TODO = "  throw UnimplementedError('TODO: 議案ごとの集計');\n";
// building: the voting rights as shares of 10,000, rounded per unit
const RIGHTS_FIX = '  /// 議決権：専有面積そのもの（割合にして四捨五入すると、足しても100％にならない）\n  int rightsOf(Unit u) => basis == VotingBasis.area ? u.area : 1;\n';
const RIGHTS_BUG = '  /// 議決権：専有面積の割合（全体を10000とした数）\n  int rightsOf(Unit u) => basis == VotingBasis.area ? (u.area * 10000 / totalArea).round() : 1;\n';
// ballots: one ballot per person (the co-owners of 302 vote twice), and nobody refused
const COOWNER_FIX = "  // 共有の住戸は、届け出た議決権行使者の1人だけ（区分所有法40条）\n  final u = units.first;\n  if (x.channel == Channel.app && u.shared && x.by != u.voter) {\n    return '${u.no}号室の議決権は、届け出た議決権行使者が行使します（区分所有法40条）';\n  }\n";
const LATEST_FIX = '/// 集計に使う票：区分所有者ごとに、受け付けた最後の1票\n';
const LATEST_BUG = '/// 集計に使う票：1人1票、受け付けた最後の票\n';
const KEY_FIX = '    final prev = latest[x.owner];\n    if (prev == null || !x.at.isBefore(prev.at)) latest[x.owner] = x;\n';
const KEY_BUG = '    final prev = latest[x.by];\n    if (prev == null || !x.at.isBefore(prev.at)) latest[x.by] = x;\n';
const COOWNER_TEST = between(FINAL.ballotsTest, "  test('共有の住戸は", '  });\n\n');
const V = {
  tallyTodo: swap(FINAL.tally, [[PASSED_FIX, PASSED_TODO], [BODY_FIX, BODY_TODO]]),
  tallyBug: swap(FINAL.tally, [[SPECIAL_FIX, SPECIAL_BUG]]),
  buildingBug: swap(FINAL.building, [[RIGHTS_FIX, RIGHTS_BUG]]),
  ballotsBug: swap(FINAL.ballots, [[COOWNER_FIX, ''], [LATEST_FIX, LATEST_BUG], [KEY_FIX, KEY_BUG]]),
  ballotsTestStart: swap(FINAL.ballotsTest, [[COOWNER_TEST, '']]),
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
const test = (name) => { const t0 = Date.now(); const o = sh('dart test', { dir: 'packages/condo_core' }); OUT.tests[name] = o; log(name, ((Date.now() - t0) / 1000).toFixed(0) + ' s', (o.match(/(All tests passed!|Some tests failed\.)/) || ['?'])[0]); return o; };

let server = null, restored = false;
function stopServer() {
  if (server) { try { execFileSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' }); } catch (e) { /* gone */ } server = null; }
  // `dart run` runs the server in a child process of its own: whatever still listens on this capture's port is it
  try {
    const pids = new Set(execFileSync('netstat', ['-ano'], { encoding: 'utf8' }).split(/\r?\n/).filter((l) => l.includes(':' + PORT + ' ') && /LISTENING/.test(l)).map((l) => l.trim().split(/\s+/).pop()));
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
  write(F.tally, V.tallyTodo);
  write(F.building, V.buildingBug);
  write(F.ballots, V.ballotsBug);
  write(F.ballotsTest, V.ballotsTestStart);
  fs.rmSync(path.join(PROJ, F.tallyTest), { force: true });
  fs.rmSync(path.join(PROJ, '.git'), { recursive: true, force: true });
  fs.rmSync(path.join(PROJ, 'server/data/kumiai.db'), { force: true });
  sh('git init -q -b main && git config user.name "dev" && git config user.email "dev@example.invalid" && git config core.autocrlf false');
  git('add -A');
  git('commit -q -m "住戸と議決権・総会の議案、サーバー（shelf・SQLite）、アプリの画面"', '2026-11-14T22:30:00+09:00');

  /* ---------------------------------------------------------------- 1. the tally: two mistakes found by the tests */
  step('tests 1-2');
  write(F.tally, V.tallyBug);
  write(F.tallyTest, FINAL.tallyTest);
  test('t1');
  write(F.tally, FINAL.tally);
  write(F.building, FINAL.building);
  test('t2');

  /* ---------------------------------------------------------------- 2. one web build of the app (final app code) */
  if (!process.env.REUSE_BUILD) {
    step('flutter build web');
    const t0 = Date.now();
    const o = sh('flutter build web --release --no-web-resources-cdn', { dir: 'app', timeout: 1500000 });
    log('build', ((Date.now() - t0) / 1000).toFixed(0) + ' s', (o.match(/√ Built.*/) || [o.slice(-300)])[0]);
    if (!fs.existsSync(path.join(PROJ, 'app/build/web/main.dart.js'))) throw new Error('build failed:\n' + o);
  }
}

/* ------------------------------------------------------------------ 3. the server (twice) and the three pages */
let phase = 'start';
fs.rmSync(path.join(PROJ, 'server/data/kumiai.db'), { force: true });
function startServer(at) {
  server = spawn(BASH, ['-c', 'source /c/Users/Administrator/Documents/movie-work/toolchains/env.sh && dart run bin/server.dart'],
    { cwd: path.join(PROJ, 'server'), env: { ...ENV, PORT: String(PORT), DEV_NOW: at } });
  const onData = (d) => String(d).split(/\r?\n/).forEach((line) => { if (line.trim()) { OUT.server.push({ phase, line }); log('  ' + line); } });
  server.stdout.on('data', onData);
  server.stderr.on('data', onData);
}
async function until(re, ms = 60000, from = 0) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (OUT.server.slice(from).some((l) => re.test(l.line))) return; await wait(150); }
  throw new Error('server: no line ' + re);
}
const URL = (as) => `http://localhost:${PORT}/?as=${as}`;
const labels = async (page) => (await cap.labels(page)).map((n) => n.label);
// a page in the background draws nothing (Flutter waits for animation frames): bring it to the front first
const open = async (page, url) => { await page.bringToFront(); await cap.open(page, url); };

// run 1: the ballots as they were (one per person) — the co-owners of 302 both vote
write(F.ballots, V.ballotsBug);
step('server 1');
phase = 'server1';
startServer('2026-11-15T12:04:10');
await until(/受け付けた票/, 240000);
const cap = await MI.start({ id: 'app-condo-vote', global: 'APP_SNAPSHOT', file: 'app-snapshot.js', assets: 'assets/app', dpr: 2, shots: SHOTS });
const S = async (page, key) => { step('shot ' + key); await page.bringToFront(); return cap.shot(page, key); };
const tap = async (page, what, o = {}) => { await page.bringToFront(); return cap.tap(page, what, o); };

phase = 'a-vote';
const A = await cap.page({ width: 412, height: 859, now: T('12:04') });
await open(A, URL('o12'));
await S(A, 'a-home');
await tap(A, '議決権を行使する');
await S(A, 'a-vote');
for (const [i, n] of [[1, '賛成'], [2, '賛成#2'], [3, '賛成#3']]) { await tap(A, '賛成', { nth: i - 1 }); await S(A, 'a-vote-' + i); void n; }
await tap(A, 'この内容で行使する', { after: 1200 });
await until(/票 302号室（o12）/);
await S(A, 'a-done');
await tap(A, 'ホームへ');
await S(A, 'a-home2');
OUT.results.aHome2 = (await labels(A)).filter((l) => /行使/.test(l));

phase = 'board-a';
const BD = await cap.page({ width: 1060, height: 860, mobile: false, now: T('12:06') });
await open(BD, URL('board'));
await S(BD, 'board-a');

phase = 'b-vote';
const B = await cap.page({ width: 412, height: 859, now: T('12:06') });
await open(B, URL('o13'));
await S(B, 'b-home');
await tap(B, '議決権を行使する');
await S(B, 'b-vote');
for (const i of [1, 2, 3]) { await tap(B, '賛成', { nth: i - 1 }); await S(B, 'b-vote-' + i); }
await tap(B, 'この内容で行使する', { after: 1200 });
await until(/票 302号室（o13）/);
await S(B, 'b-done');
phase = 'board-bug';
await tap(BD, '更新', { after: 1200 });
await S(BD, 'board-bug');
OUT.results.boardBug = (await labels(BD)).filter((l) => /人|可決|否決/.test(l)).slice(0, 30);
stopServer();

// the fix (the test and the code: section 4 below records the test runs), then run 2 on the same database
if (!SHOTS_ONLY) {
  step('tests 3-4');
  write(F.ballotsTest, FINAL.ballotsTest);
  test('t3');
  write(F.ballots, FINAL.ballots);
  test('t4');
}
write(F.ballots, FINAL.ballots);
step('server 2');
phase = 'server2';
const mark = OUT.server.length;
startServer('2026-11-15T12:15:20');
await until(/受け付けた票/, 240000, mark);
await wait(1500);

phase = 'b-again';
await open(B, URL('o13'));
await S(B, 'b2-home');
await tap(B, '議決権を行使する');
await S(B, 'b2-vote');
for (const i of [1, 2, 3]) { await tap(B, '賛成', { nth: i - 1 }); await S(B, 'b2-vote-' + i); }
await tap(B, 'この内容で行使する', { after: 1500 });
await until(/302号室（o13） → 受け付けない/);
await S(B, 'b2-reject');
OUT.results.reject = (await labels(B)).filter((l) => /40条|できません/.test(l));
await tap(B, 'OK');
await S(B, 'b2-after');
phase = 'board-fixed';
await tap(BD, '更新', { after: 1200 });
await S(BD, 'board-fixed');
OUT.results.boardFixed = (await labels(BD)).filter((l) => /人|可決|否決/.test(l)).slice(0, 30);

phase = 'guest-room';
await cap.setNow(A, T('12:19'));
await open(A, URL('o12'));
await S(A, 'a-home3');
await tap(A, /^ゲストルームの予約/);
await S(A, 'a-room');
await tap(A, { id: 'night-22' });
await S(A, 'a-room-22');
await tap(A, '予約する', { after: 1500 });
await until(/ゲストルーム 2026-11-22/);
await S(A, 'a-room-done');
log('results', JSON.stringify(OUT.results));
stopServer();
await cap.finish();
if (SHOTS_ONLY) { log('screenshots done (SHOTS_ONLY)'); process.exit(0); }

/* ------------------------------------------------------------------ 5. analyze, the commit */
step('final');
OUT.analyze = sh('flutter analyze', { dir: 'app' });
OUT.git.status = git('status --short');
git('add -A');
OUT.git.commit = git('commit -m "総会の集計（区分所有者と議決権の両方・面積はそのまま）と共有の住戸の1票"', T('12:24'));
OUT.git.log = git('log --oneline');
log('git', OUT.git.commit.trim());

/* ------------------------------------------------------------------ files.js / outputs.js */
const SHOW = ['docs/spec.md', 'README.md', '.gitignore',
  CORE + 'pubspec.yaml', CORE + 'lib/condo_core.dart', CORE + 'lib/src/meeting.dart', CORE + 'lib/src/booking.dart', CORE + 'test/booking_test.dart',
  'server/pubspec.yaml', 'server/bin/server.dart', 'server/lib/api.dart', 'server/lib/db.dart', 'server/lib/data.dart',
  'server/data/units.csv', 'server/data/meeting.json', 'server/data/ballots_received.csv', 'server/data/bookings.csv',
  'app/pubspec.yaml', 'app/analysis_options.yaml', 'app/lib/main.dart', 'app/lib/api.dart', 'app/lib/providers.dart', 'app/lib/format.dart',
  'app/lib/screens/home_screen.dart', 'app/lib/screens/vote_screen.dart', 'app/lib/screens/guest_room_screen.dart', 'app/lib/board/tally_page.dart'];
const files = Object.fromEntries(SHOW.map((rel) => [rel, read(rel)]));
Object.assign(files, { [F.tally]: V.tallyTodo, [F.building]: V.buildingBug, [F.ballots]: V.ballotsBug, [F.ballotsTest]: V.ballotsTestStart });
const after = { tallyBug: V.tallyBug, tally: FINAL.tally, building: FINAL.building, tallyTest: FINAL.tallyTest, ballots: FINAL.ballots, ballotsTest: FINAL.ballotsTest };
fs.mkdirSync(path.join(VIDEO, 'js'), { recursive: true });
fs.writeFileSync(path.join(VIDEO, 'js/files.js'), `/* the project's files (movie-work/app-condo-vote/kumiai-note) as the video shows them — generated by tools/snapshots/app-condo-vote/capture.mjs */\nwindow.FILES = ${JSON.stringify({ F, files, after }, null, 1)};\n`);
const P1 = PROJ.replace(/\\/g, '/');
const shown = (t) => t.split(P1).join('C:/dev/kumiai-note').split(P1.replace(/\//g, '\\')).join('C:\\dev\\kumiai-note').split(P1.replace(/\//g, '\\\\')).join('C:\\\\dev\\\\kumiai-note').split(':' + PORT).join(':8080');
fs.writeFileSync(path.join(VIDEO, 'js/outputs.js'), `/* real output of the project's commands (dart test, dart run bin/server.dart, flutter analyze, git) — generated by tools/snapshots/app-condo-vote/capture.mjs (paths shown as C:\\dev\\kumiai-note, port ${PORT} as 8080) */\nwindow.OUTPUTS = ${shown(JSON.stringify(OUT, null, 1))};\n`);
log('outputs written; files restored to the final version');
process.exit(0);
