/*
 * app-warehouse-handy — everything the video shows from the real project (movie-work/app-warehouse-handy/handy-demo):
 *   - ./gradlew :core:test at each stage of the GS1 parser: the lot that read up to 20 characters and swallowed the
 *     FNC1 and the next AIs, and the expiry DD=00 that crashed (LocalDate of day 0) → fixed; the JAN (GTIN-13) check
 *     digit with the weights from the wrong end (found on the picking screen) → test → fixed
 *   - the app's screens: Jetpack Compose rendered by Paparazzi (layoutlib on the JVM, no emulator):
 *     ./gradlew :app:recordPaparazziDebug, twice — with the check-digit mistake and fixed. The tap regions come from
 *     the layout (Modifier.tapRegion → onGloballyPositioned, written by the test). Taps between the states and the
 *     scanner are reconstructed by the video
 *   - git (a sandbox repository dated on the video's day, author dev / dev@example.invalid)
 * The code as it was before each fix is the final code with the fix taken out (V).
 *   node tools/snapshots/app-warehouse-handy/capture.mjs   (then: npm run webp -- app-warehouse-handy)
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const MOVIE = path.resolve(import.meta.dirname, '../../..');
const sharp = require(path.join(MOVIE, 'node_modules/sharp'));
const WORK = 'C:/Users/Administrator/Documents/movie-work/app-warehouse-handy';
const PROJ = path.join(WORK, 'handy-demo');
const VIDEO = path.join(MOVIE, 'public/videos/app-warehouse-handy');
const log = (...a) => console.log(`[${new Date().toTimeString().slice(0, 8)}]`, ...a);
const T = (hhmm) => `2026-11-10T${hhmm}:00+09:00`;

/* ------------------------------------------------------------------ the project's files and their earlier versions */
const CORE = 'core/src/main/kotlin/dev/example/handy/core/';
const F = { gs1: CORE + 'Gs1.kt', gs1Test: 'core/src/test/kotlin/dev/example/handy/core/Gs1Test.kt', receiving: CORE + 'Receiving.kt', stock: CORE + 'Stock.kt' };
const read = (rel) => fs.readFileSync(path.join(PROJ, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(PROJ, rel), text);
const BACKUP = path.join(WORK, 'harness/final');
for (const rel of Object.values(F)) { const b = path.join(BACKUP, rel); if (!fs.existsSync(b)) { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(path.join(PROJ, rel), b); } }
const FINAL = Object.fromEntries(Object.entries(F).map(([k, rel]) => [k, fs.readFileSync(path.join(BACKUP, rel), 'utf8')]));
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('variant: not found: ' + a.slice(0, 80)); return s.replace(a, () => b); }, text);
const between = (text, from, to) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)) + to.length);

// elements(): the evening before = a TODO; typed in the video = variable-length AIs read up to their maximum length
const BODY = between(FINAL.gs1, '        val out = linkedMapOf<String, String>()\n', '        return out\n');
const BODY_TODO = '        TODO("AI ごとに分ける")\n';
const END_FIX = between(FINAL.gs1, '            val end = if (ai.fixed != null) {\n', '            }\n            if (end > data.length)').replace(/            if \(end > data\.length\)$/, '');
const END_BUG = '            val end = if (ai.fixed != null) i + ai.fixed else minOf(i + ai.max, data.length)\n';
// date(): DD=00 not handled (LocalDate of day 0 throws)
const DATE_FIX = '        val month = YearMonth.of(century + yy, mm)\n        return if (dd == 0) month.atEndOfMonth() else month.atDay(dd)\n';
const DATE_BUG = '        return LocalDate.of(century + yy, mm, dd)\n';
// checkDigitOk(): the weights from the left (right only for an odd number of data digits: GTIN-14 / 8 / 12, not JAN-13)
const CD_FIX = '        val sum = data.reversed().mapIndexed { i, d -> if (i % 2 == 0) d * 3 else d }.sum()\n';
const CD_BUG = '        val sum = data.mapIndexed { i, d -> if (i % 2 == 0) d * 3 else d }.sum()\n';
const JAN_TEST = between(FINAL.gs1Test, '\n    @Test\n    fun `バラの JAN', '    }\n');
// inspect() and move(): the evening before = TODOs, typed in the video (as they are now)
const INSPECT = between(FINAL.receiving, '    val unplanned = ', '    return ReceivingResult(lines, unplanned)\n');
const MOVE = between(FINAL.stock, '    require(qty > 0)', '    } + if (dst == null) listOf(StockRow(to, gtin, lot, qty)) else emptyList()\n');
const V = {
  receivingTodo: swap(FINAL.receiving, [[INSPECT, '    TODO("予定と突き合わせる")\n']]),
  stockTodo: swap(FINAL.stock, [[MOVE, '    TODO("在庫を動かす")\n']]),
  gs1Start: swap(FINAL.gs1, [[BODY, BODY_TODO], [DATE_FIX, DATE_BUG], [CD_FIX, CD_BUG]]),
  gs1Typed: swap(FINAL.gs1, [[END_FIX, END_BUG], [DATE_FIX, DATE_BUG], [CD_FIX, CD_BUG]]),
  gs1Fixed2: swap(FINAL.gs1, [[CD_FIX, CD_BUG]]),
  gs1TestStart: swap(FINAL.gs1Test, [[JAN_TEST, '']]),
};

/* ------------------------------------------------------------------ commands with their real output */
const OUT = { tests: {}, paparazzi: {}, git: {} };
const ENV = { ...process.env, NO_COLOR: '1', TERM: 'dumb' };
const BASH = 'C:/Program Files/Git/bin/bash.exe';
function sh(cmd, o = {}) {
  const full = `source /c/Users/Administrator/Documents/movie-work/toolchains/env.sh && cd "${PROJ.replace(/\\/g, '/')}" && ${cmd} 2>&1`;
  try { return execFileSync(BASH, ['-c', full], { env: { ...ENV, ...(o.env || {}) }, encoding: 'utf8', maxBuffer: 64 << 20, timeout: o.timeout || 1800000 }); } catch (e) { return (e.stdout || '') + (e.stderr || ''); }
}
const git = (args, date) => sh('git ' + args, { env: date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {} });
const gradle = (args) => sh('./gradlew --console=plain ' + args);
const test = (name, filter = '') => { const t0 = Date.now(); const o = gradle(':core:test' + (filter ? ` --tests "${filter}"` : '')); OUT.tests[name] = o; log(name, ((Date.now() - t0) / 1000).toFixed(0) + ' s', (o.match(/BUILD (SUCCESSFUL|FAILED)/) || ['?'])[0]); return o; };
const SNAP = path.join(PROJ, 'app/src/test/snapshots/images');
function record(name) {
  const t0 = Date.now();
  fs.rmSync(SNAP, { recursive: true, force: true });
  fs.rmSync(path.join(PROJ, 'app/build/regions'), { recursive: true, force: true });
  const o = gradle(':app:recordPaparazziDebug');
  OUT.paparazzi[name] = o;
  log('paparazzi', name, ((Date.now() - t0) / 1000).toFixed(0) + ' s', (o.match(/BUILD (SUCCESSFUL|FAILED)/) || ['?'])[0]);
  const dir = path.join(WORK, 'shots-' + name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(SNAP)) fs.copyFileSync(path.join(SNAP, f), path.join(dir, f.replace(/^dev\.example\.handy_ScreensTest_[a-z]+_/, '')));
  for (const f of fs.readdirSync(path.join(PROJ, 'app/build/regions'))) fs.copyFileSync(path.join(PROJ, 'app/build/regions', f), path.join(dir, f));
  return dir;
}

let restored = false;
function restore() { if (restored) return; restored = true; for (const [k, rel] of Object.entries(F)) write(rel, FINAL[k]); }
process.on('exit', restore);
process.on('uncaughtException', (e) => { console.error(e); restore(); process.exit(1); });

/* ------------------------------------------------------------------ 0. the repository as it was (the evening before) */
log('start state + git');
write(F.gs1, V.gs1Start);
write(F.gs1Test, V.gs1TestStart);
write(F.receiving, V.receivingTodo);
write(F.stock, V.stockTodo);
fs.rmSync(path.join(PROJ, '.git'), { recursive: true, force: true });
fs.rmSync(SNAP, { recursive: true, force: true });   // no golden images yet
fs.writeFileSync(path.join(PROJ, '.gitignore'), '.gradle/\nbuild/\n*/build/\nlocal.properties\n.kotlin/\n');
sh('git init -q -b main && git config user.name "dev" && git config user.email "dev@example.invalid" && git config core.autocrlf false');
git('add -A');
git('commit -q -m "ハンディ：入荷検品・ロケーション移動・ピッキングの画面（Compose）、Room、GS1 の AI の表"', '2026-11-09T20:10:00+09:00');

/* ------------------------------------------------------------------ 1. the parser: two mistakes found by the tests */
write(F.gs1, V.gs1Typed);
test('t1', '*Gs1Test');
write(F.gs1, V.gs1Fixed2);
test('t2', '*Gs1Test');

/* ------------------------------------------------------------------ 1b. the receiving check, the location move (typed as they are) */
write(F.receiving, FINAL.receiving);
test('tr', '*ReceivingTest');
write(F.stock, FINAL.stock);
test('tw');

/* ------------------------------------------------------------------ 2. the screens (check digit still from the left) */
const run1 = record('run1');

/* ------------------------------------------------------------------ 3. the JAN test, the fix, the screens again */
write(F.gs1Test, FINAL.gs1Test);
test('t3');
write(F.gs1, FINAL.gs1);
test('t4');
const run2 = record('run2');

/* ------------------------------------------------------------------ 4. the commit; Gradle stopped */
OUT.git.status = git('status --short');
git('add -A');
OUT.git.commit = git('commit -m "GS1：FNC1 で区切る・期限の DD=00 は月末・JAN のチェックデジット"', T('19:02'));
OUT.git.log = git('log --oneline');
log('git', OUT.git.commit.trim());
OUT.stop = gradle('--stop');

/* ------------------------------------------------------------------ 5. the video's files: screens, code, outputs */
const ASSETS = path.join(VIDEO, 'assets/app');
fs.rmSync(ASSETS, { recursive: true, force: true });
fs.mkdirSync(ASSETS, { recursive: true });
const pages = {};
async function page(key, dir, file) {
  const png = path.join(dir, file + '.png');
  fs.copyFileSync(png, path.join(ASSETS, key + '.png'));
  const meta = await sharp(png).metadata();
  const k = meta.width / 393;
  const px = async (y) => { const b = await sharp(png).extract({ left: 3, top: y, width: 1, height: 1 }).removeAlpha().raw().toBuffer(); return '#' + [...b].map((v) => v.toString(16).padStart(2, '0')).join(''); };
  const raw = JSON.parse(fs.readFileSync(path.join(dir, file + '.json'), 'utf8'));
  // the layout bounds are device px (Pixel 5: 440 dpi = 2.75 px per dp); Paparazzi saves the PNG smaller (k)
  const regions = Object.fromEntries(Object.entries(raw).map(([n, r]) => [n, { r: r.map((v) => Math.round((v / 2.75) * 10) / 10), label: n }]));
  pages[key] = { title: 'HANDY DEMO', url: '', w: 393, h: Math.round(meta.height / k), img: `assets/app/${key}.png`, regions, edges: { top: await px(1), bottom: await px(meta.height - 2) } };
}
for (const f of fs.readdirSync(run2).filter((f) => f.endsWith('.png'))) await page(f.replace(/\.png$/, ''), run2, f.replace(/\.png$/, ''));
await page('picking-2-bug', run1, 'picking-2');
fs.writeFileSync(path.join(VIDEO, 'js/app-snapshot.js'), `/* real app screens (Jetpack Compose rendered by Paparazzi / layoutlib: tools/snapshots/app-warehouse-handy/capture.mjs, captured ${new Date().toISOString().slice(0, 10)}) — generated, do not edit */\nwindow.APP_SNAPSHOT = ${JSON.stringify({ source: 'Paparazzi (layoutlib) renders of the app\'s composables', css: {}, data: {}, pages })};\n`);

const SHOW = ['docs/spec.md', '.gitignore', 'settings.gradle.kts', 'build.gradle.kts', 'gradle.properties',
  'core/build.gradle.kts', CORE + 'Picking.kt', CORE + 'Samples.kt',
  'core/src/test/kotlin/dev/example/handy/core/WarehouseTest.kt', 'core/src/test/kotlin/dev/example/handy/core/ReceivingTest.kt',
  'app/build.gradle.kts', 'app/src/main/AndroidManifest.xml', 'app/src/main/java/dev/example/handy/MainActivity.kt',
  'app/src/main/java/dev/example/handy/data/HandyDb.kt', 'app/src/main/java/dev/example/handy/ui/Common.kt', 'app/src/main/java/dev/example/handy/ui/HomeScreen.kt',
  'app/src/main/java/dev/example/handy/ui/PickingScreen.kt', 'app/src/main/java/dev/example/handy/ui/ReceivingScreen.kt', 'app/src/main/java/dev/example/handy/ui/Theme.kt',
  'app/src/test/java/dev/example/handy/ScreensTest.kt'];
const files = Object.fromEntries(SHOW.map((rel) => [rel, read(rel)]));
Object.assign(files, { [F.gs1]: V.gs1Start, [F.gs1Test]: V.gs1TestStart, [F.receiving]: V.receivingTodo, [F.stock]: V.stockTodo });
const after = { gs1Typed: V.gs1Typed, gs1Fixed2: V.gs1Fixed2, gs1: FINAL.gs1, gs1Test: FINAL.gs1Test, receiving: FINAL.receiving, stock: FINAL.stock };
fs.writeFileSync(path.join(VIDEO, 'js/files.js'), `/* the project's files (movie-work/app-warehouse-handy/handy-demo) as the video shows them — generated by tools/snapshots/app-warehouse-handy/capture.mjs */\nwindow.FILES = ${JSON.stringify({ F, files, after }, null, 1)};\n`);
const P1 = PROJ.replace(/\\/g, '/');
const shown = (t) => t.split(P1).join('C:/dev/handy-demo').split(P1.replace(/\//g, '\\')).join('C:\\dev\\handy-demo').split(P1.replace(/\//g, '\\\\')).join('C:\\\\dev\\\\handy-demo');
fs.writeFileSync(path.join(VIDEO, 'js/outputs.js'), `/* real output of the project's commands (gradlew :core:test, :app:recordPaparazziDebug, git) — generated by tools/snapshots/app-warehouse-handy/capture.mjs (paths shown as C:\\dev\\handy-demo) */\nwindow.OUTPUTS = ${shown(JSON.stringify(OUT, null, 1))};\n`);
log('written: app-snapshot.js (' + Object.keys(pages).length + ' screens), files.js, outputs.js');
process.exit(0);
