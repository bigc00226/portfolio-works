/*
 * app-farm-diary — everything the video shows from the real project (movie-work/app-farm-diary/norashigoto, Flutter):
 *   - flutter test runs at each stage of the code: the spray check with its two mistakes (the per-ingredient total that
 *     counted only the same product; the days before harvest counted on both ends), fixed; the widget test of the
 *     record form; the "today" test (the date taken in UTC → the day before until 9:00), fixed; the final run
 *   - two real web builds (flutter build web): with the UTC mistake and fixed — the app's screens are screenshots of
 *     them in headless Chrome at the phone's size (tools/mobile/capture-image.js): every tap and key press is real
 *     (touch events at the widgets' positions, found in Flutter's semantics tree; the dilution by the form's quick-pick chips —
 *     key presses into a Flutter text field with semantics on did not reliably reach the app); saving is done offline for
 *     real (Chrome's network switched off — the record goes into the app's SQLite: drift + sqlite3.wasm), then the page
 *     is reloaded and the record is still there
 *   - flutter analyze, git (a sandbox repository dated on the video's day, author dev / dev@example.invalid)
 * Not run here: Android (no emulator, no Android build) — `flutter run` on the emulator and its hot restart are drawn by
 * the video; the screens are the same Dart code built for the web.
 * The code as it was before each fix is the final code with the fix taken out (V).
 *   node tools/snapshots/app-farm-diary/capture.mjs     (then: npm run webp -- app-farm-diary)
 *   SKIP_BUILD=1 reuses movie-work/app-farm-diary/web-bug and web-fixed from an earlier run (same code).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const MOVIE = path.resolve(import.meta.dirname, '../../..');
const MI = require(path.join(MOVIE, 'tools/mobile/capture-image.js'));
const WORK = 'C:/Users/Administrator/Documents/movie-work/app-farm-diary';
const PROJ = path.join(WORK, 'norashigoto');
const VIDEO = path.join(MOVIE, 'public/videos/app-farm-diary');
const PORT_BUG = 4770, PORT_FIX = 4771;
const SHOTS = process.env.SHOTS || '';
const log = MI.log, wait = MI.wait;
const T = (hhmm) => `2026-11-08T${hhmm}:00+09:00`;

/* ------------------------------------------------------------------ the project's files and their earlier versions */
const F = {
  check: 'lib/domain/spray_check.dart', day: 'lib/domain/day.dart', test: 'test/spray_check_test.dart',
  formTest: 'test/record_form_test.dart', dayTest: 'test/day_test.dart',
};
const read = (rel) => fs.readFileSync(path.join(PROJ, rel), 'utf8');
const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(PROJ, rel)), { recursive: true }); fs.writeFileSync(path.join(PROJ, rel), text); };
const BACKUP = path.join(WORK, 'harness/final');
for (const rel of Object.values(F)) { const b = path.join(BACKUP, rel); if (!fs.existsSync(b)) { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(path.join(PROJ, rel), b); } }
const FINAL = Object.fromEntries(Object.entries(F).map(([k, rel]) => [k, fs.readFileSync(path.join(BACKUP, rel), 'utf8')]));
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('variant: not found: ' + a); return s.replace(a, () => b); }, text);

const ING_FIX = ['  // 有効成分ごとの総使用回数：同じ成分を含むほかの農薬の回数も合わせる\n  for (final ing in p.ingredients) {\n    final total = history.where((s) => pesticideById(s.pesticideId).ingredients.contains(ing)).length + 1;\n',
  '  // 有効成分ごとの総使用回数\n  for (final ing in p.ingredients) {\n    final total = history.where((s) => s.pesticideId == p.id).length + 1;\n'];
const DAYS_FIX = ['  // 収穫前日数：散布した日から n 日たてば収穫できる（収穫7日前まで → 1日に散布して 8日から）\n  if (harvestPlan != null) {\n    final days = harvestPlan.difference(day);\n',
  '  // 収穫前日数：散布した日と収穫予定日の両方を数える\n  if (harvestPlan != null) {\n    final days = harvestPlan.difference(day) + 1;\n'];
const TODAY_FIX = ['  /// 今日（端末の時計）：作業日は畑の暦日。UTC にすると朝 9 時前が前の日になる\n  static Day today() => Day.of(clock.now());\n',
  '  /// 今日（端末の時計。時刻は UTC でそろえる）\n  static Day today() => Day.of(clock.now().toUtc());\n'];
const BODY_FROM = '  final items = <CheckItem>[];\n', BODY_TO = '  return items;\n';
const checkBug = swap(FINAL.check, [[ING_FIX[0], ING_FIX[1]], [DAYS_FIX[0], DAYS_FIX[1]]]);
const checkStart = checkBug.slice(0, checkBug.indexOf(BODY_FROM)) + "  throw UnimplementedError('TODO: 使用基準のチェック');\n" + checkBug.slice(checkBug.indexOf(BODY_TO) + BODY_TO.length);
const V = { checkStart, checkBug, checkIng: swap(FINAL.check, [[DAYS_FIX[0], DAYS_FIX[1]]]), dayBug: swap(FINAL.day, [TODAY_FIX]) };

/* ------------------------------------------------------------------ commands with their real output */
const OUT = { tests: {}, git: {}, analyze: '', results: {} };
const ENV = { ...process.env, NO_COLOR: '1', TERM: 'dumb' };
const BASH = 'C:/Program Files/Git/bin/bash.exe';   // Git Bash (the toolchains' env.sh is a bash script)
function sh(cmd, o = {}) {
  const full = `source /c/Users/Administrator/Documents/movie-work/toolchains/env.sh && cd "${PROJ.replace(/\\/g, '/')}" && ${cmd} 2>&1`;
  try { return execFileSync(BASH, ['-c', full], { env: { ...ENV, ...(o.env || {}) }, encoding: 'utf8', maxBuffer: 64 << 20, timeout: o.timeout || 900000 }); } catch (e) { return (e.stdout || '') + (e.stderr || ''); }
}
const git = (args, date) => sh('git ' + args, { env: date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {} });
const test = (name) => { const t0 = Date.now(); const o = sh('flutter test'); OUT.tests[name] = o; log(name, ((Date.now() - t0) / 1000).toFixed(0) + ' s', (o.match(/(All tests passed!|Some tests failed\.)/) || ['?'])[0]); return o; };

let restored = false;
function restore() { if (restored) return; restored = true; for (const [k, rel] of Object.entries(F)) write(rel, FINAL[k]); }
process.on('exit', restore);
process.on('uncaughtException', (e) => { console.error(e); restore(); process.exit(1); });
process.on('unhandledRejection', (e) => { console.error(e); restore(); process.exit(1); });
let lastAt = Date.now(), lastStep = 'boot';
const step = (s) => { lastStep = s; lastAt = Date.now(); log('step', s); };
setInterval(() => { if (Date.now() - lastAt > 900000) { console.error('WATCHDOG: no progress since ' + lastStep); process.exit(1); } }, 10000).unref();

const SHOTS_ONLY = !!process.env.SHOTS_ONLY;   // only the screenshots again (the builds, tests, git and outputs stay)
if (!SHOTS_ONLY) {
/* ------------------------------------------------------------------ 0. the repository as it was (the evening before) */
step('start state + git');
write(F.check, V.checkStart);
write(F.day, V.dayBug);
for (const k of ['test', 'formTest', 'dayTest']) fs.rmSync(path.join(PROJ, F[k]), { force: true });
fs.rmSync(path.join(PROJ, '.git'), { recursive: true, force: true });
sh('git init -q -b main && git config user.name "dev" && git config user.email "dev@example.invalid" && git config core.autocrlf false');
git('add -A');
git('commit -q -m "圃場・作付け・作業の記録（Drift）と画面、農薬のマスター"', '2026-11-07T21:10:00+09:00');

/* ------------------------------------------------------------------ 1. the spray check: two mistakes found by the tests */
step('tests 1');
write(F.check, V.checkBug);
write(F.test, FINAL.test);
test('t1');
write(F.check, FINAL.check);
test('t2');
write(F.formTest, FINAL.formTest);
test('t3');

/* ------------------------------------------------------------------ 2. the web builds (the UTC mistake still in, and fixed) */
function build(dir) {
  step('flutter build web → ' + dir);
  const t0 = Date.now();
  const o = sh('flutter build web --release --no-web-resources-cdn', { timeout: 1500000 });
  log('build', ((Date.now() - t0) / 1000).toFixed(0) + ' s', (o.match(/✓ Built.*|Error.*/) || [o.slice(-300)])[0]);
  if (!fs.existsSync(path.join(PROJ, 'build/web/main.dart.js'))) throw new Error('build failed:\n' + o);
  fs.rmSync(path.join(WORK, dir), { recursive: true, force: true });
  fs.cpSync(path.join(PROJ, 'build/web'), path.join(WORK, dir), { recursive: true });
  return o;
}
if (!process.env.SKIP_BUILD) { OUT.build1 = build('web-bug'); }

/* ------------------------------------------------------------------ 3. the today test, the fix, the fixed build */
step('tests 4-5');
write(F.dayTest, FINAL.dayTest);
test('t4');
write(F.day, FINAL.day);
test('t5');
if (!process.env.SKIP_BUILD && !process.env.REUSE_FIXED) { OUT.build2 = build('web-fixed'); }   // REUSE_FIXED=1: web-fixed was built from this same final code
}

/* ------------------------------------------------------------------ 4. the app: screenshots of the real web builds */
const webBug = await MI.serve(path.join(WORK, 'web-bug'), PORT_BUG);
const webFix = await MI.serve(path.join(WORK, 'web-fixed'), PORT_FIX);
const cap = await MI.start({ id: 'app-farm-diary', global: 'APP_SNAPSHOT', file: 'app-snapshot.js', assets: 'assets/app', dpr: 2, shots: SHOTS });
const S = (page, key, o = {}) => { step('shot ' + key); return cap.shot(page, key, o); };


// the build with the UTC mistake, at 8:04 in the morning (23:04 UTC of the 7th)
let app = await cap.page({ width: 412, height: 859, now: T('08:04') });
step('open bug build');
await cap.open(app, `http://localhost:${PORT_BUG}/`);
OUT.results.labelsHome = await cap.labels(app);
await S(app, 'home');
await cap.tap(app, /^東の畑 1/);
await S(app, 'field');
await cap.tap(app, '作業を記録');
await S(app, 'form-bug');
OUT.results.dayBug = (await cap.labels(app)).find((n) => n.id === 'day');
await app.close();

// the fixed build (the same browser: the app's database stays, as on the phone)
app = await cap.page({ width: 412, height: 859, now: T('08:19') });
step('open fixed build');
await cap.open(app, `http://localhost:${PORT_FIX}/`);
await S(app, 'home2');
await cap.tap(app, /^東の畑 1/);
await S(app, 'field2');
await cap.tap(app, '作業を記録');
await S(app, 'form');
OUT.results.day = (await cap.labels(app)).find((n) => n.id === 'day');
await cap.setNow(app, T('08:22'));
await cap.tap(app, /^サンプル乳剤A/);
await S(app, 'form-a');
// the dilution, key by key (each state is the app's own render)
await cap.tap(app, '1000倍', { after: 900 });   // the quick-pick chip fills the field
await S(app, 'form-a-n');
OUT.results.ngA = (await cap.labels(app)).map((n) => n.label).filter((l) => /回目|まで|倍（/.test(l));
if (!OUT.results.ngA.some((l) => l.includes('1000倍（'))) throw new Error('A: 1000 did not reach the app ' + JSON.stringify(OUT.results.ngA));
await cap.setNow(app, T('08:26'));
await cap.tap(app, /^サンプルフロアブルC/);
await S(app, 'form-c');
await cap.tap(app, '2000倍', { after: 900 });
await S(app, 'form-c-n');
OUT.results.okC = (await cap.labels(app)).map((n) => n.label).filter((l) => /満たして|回目|倍（|まで/.test(l));
if (!OUT.results.okC.some((l) => l.includes('2000倍（'))) throw new Error('C: 2000 did not reach the app ' + JSON.stringify(OUT.results.okC));
// offline for real, then save
step('offline + save');
await cap.setNow(app, T('08:29'));
await app.setOfflineMode(true);
await cap.tap(app, '保存', { after: 900 });
await S(app, 'saved');
OUT.results.saved = (await cap.labels(app)).map((n) => n.label).slice(0, 8);
await cap.tap(app, /^戻る/, { after: 900 });   // the app bar's back arrow (←)
await S(app, 'home-offline');
await app.setOfflineMode(false);
// the app opened again: the record is still there (the app's SQLite in the browser's storage)
step('reload');
await cap.setNow(app, T('08:33'));
await app.reload({ waitUntil: 'networkidle0' });
await wait(1500);
await cap.enableSemantics(app);
await wait(1200);
await S(app, 'home-again');
OUT.results.homeAgain = (await cap.labels(app)).map((n) => n.label).filter((l) => /東の畑 1/.test(l));
log('home again', JSON.stringify(OUT.results.homeAgain));
if (!OUT.results.homeAgain.some((l) => /11\/8/.test(l))) throw new Error('the record is not there after reopening');
await cap.tap(app, '収穫');
await S(app, 'harvest');
OUT.results.console = app._console.slice(0, 20);
await cap.finish();
webBug.close();
webFix.close();

if (SHOTS_ONLY) { log('screenshots done (SHOTS_ONLY)'); process.exit(0); }
/* ------------------------------------------------------------------ 5. analyze, the final tests, the commit */
step('final');
OUT.analyze = sh('flutter analyze');
test('t6');
OUT.git.status = git('status --short');
git('add -A');
OUT.git.commit = git('commit -m "防除の使用基準チェック（成分ごとの総使用回数・収穫前日数）と作業日の日付を修正"', T('08:42'));
OUT.git.log = git('log --oneline');
log('git', OUT.git.commit.trim());
log('results', JSON.stringify(OUT.results, null, 1).slice(0, 3000));

/* ------------------------------------------------------------------ files.js / outputs.js */
const SHOW = ['docs/spec.md', 'pubspec.yaml', 'analysis_options.yaml', '.gitignore', 'README.md', 'lib/main.dart', 'lib/providers.dart', 'lib/data/db.dart', 'lib/data/seed.dart',
  'lib/domain/day.dart', 'lib/domain/pesticides.dart', 'lib/domain/spray_check.dart', 'lib/screens/home_screen.dart', 'lib/screens/field_screen.dart',
  'lib/screens/record_screen.dart', 'lib/screens/harvest_screen.dart', 'web/index.html', 'web/manifest.json'];
const files = Object.fromEntries(SHOW.map((rel) => [rel, read(rel)]));
Object.assign(files, { [F.check]: V.checkStart, [F.day]: V.dayBug });
const after = { checkBug: V.checkBug, checkIng: V.checkIng, check: FINAL.check, test: FINAL.test, formTest: FINAL.formTest, dayTest: FINAL.dayTest, day: FINAL.day };
fs.writeFileSync(path.join(VIDEO, 'js/files.js'), `/* the project's files (movie-work/app-farm-diary/norashigoto) as the video shows them — generated by tools/snapshots/app-farm-diary/capture.mjs */\nwindow.FILES = ${JSON.stringify({ F, files, after }, null, 1)};\n`);
// the working folder → the path the video shows (C:\dev\norashigoto)
const P1 = PROJ.replace(/\\/g, '/');
const shown = (t) => t.split(P1).join('C:/dev/norashigoto').split(P1.replace(/\//g, '\\')).join('C:\\dev\\norashigoto').split(P1.replace(/\//g, '\\\\')).join('C:\\\\dev\\\\norashigoto');
delete OUT.build1; delete OUT.build2;
fs.writeFileSync(path.join(VIDEO, 'js/outputs.js'), `/* real output of the project's commands (flutter test / analyze, git) — generated by tools/snapshots/app-farm-diary/capture.mjs (paths shown as C:\\dev\\norashigoto) */\nwindow.OUTPUTS = ${shown(JSON.stringify(OUT, null, 1))};\n`);
log('outputs written; files restored to the final version');
process.exit(0);
