/*
 * app-baseball-score — everything the video shows from the real project (movie-work/app-baseball-score/scorebook,
 * Capacitor 8 / React 19 / TypeScript / Vite 8):
 *   - test runs (npm test = vitest run): the runners (四死球 = forced runners only); 打数 counting 犠飛 (3 failures) →
 *     fixed; 投球回 "2.1" summed as a decimal (3 failures) → counted in outs; the 失策 RBI test; the final run
 *   - npm run dev (Vite, port 4792): the real output and its hot update when bases.ts is saved
 *   - the app's screens: the web build in headless Chrome at the Pixel 8's size and density (412 × 859, DPR 2.625,
 *     Android UA), every button a real click; the game's inputs saved in IndexedDB (idb) and replayed; a full reload
 *     restores the game; the CSV export (@capacitor/filesystem's web implementation + the web download fallback)
 *     — DOM + CSS with ../app-insurance-visit/shadow-capture.cjs (same snapshot format as tools/mobile/capture.js)
 *   - git: a sandbox repository dated on the video's day (author dev / dev@example.invalid)
 * Not run: Capacitor's native shells (Android / iOS) and the native share sheet.
 *   node tools/snapshots/app-baseball-score/capture.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const MOVIE = path.resolve(import.meta.dirname, '../../..');
const MC = require(path.join(MOVIE, 'tools/mobile/capture.js'));
const SC = require('../app-insurance-visit/shadow-capture.cjs');
const puppeteer = require(path.join(MOVIE, 'node_modules/puppeteer-core'));
const WORK = 'C:/Users/Administrator/Documents/movie-work/app-baseball-score';
const PROJ = path.join(WORK, 'scorebook');
const VIDEO = path.join(MOVIE, 'public/videos/app-baseball-score');
const SHOTS = process.env.SHOTS || '';
const PORT = 4792;
const APP = `http://localhost:${PORT}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = MC.log;
const DAY = '2026-11-14';
const T = (hhmm) => `${DAY}T${hhmm}:00+09:00`;

/* ------------------------------------------------------------------ the project's files and their earlier versions */
const F = {
  bases: 'src/core/bases.ts', basesTest: 'src/core/bases.test.ts',
  batting: 'src/core/batting.ts', battingTest: 'src/core/batting.test.ts',
  pitching: 'src/core/pitching.ts', pitchingTest: 'src/core/pitching.test.ts',
};
const read = (rel) => fs.readFileSync(path.join(PROJ, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(PROJ, rel), text);
const BACKUP = path.join(WORK, 'harness/final');
for (const rel of Object.values(F)) { const b = path.join(BACKUP, rel); if (!fs.existsSync(b)) { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(path.join(PROJ, rel), b); } }
const FINAL = Object.fromEntries(Object.entries(F).map(([k, rel]) => [k, fs.readFileSync(path.join(BACKUP, rel), 'utf8')]));
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('variant: not found: ' + a.slice(0, 80)); return s.replace(a, () => b); }, text);
const cut = (text, from, to) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));

const BB_BODY = cut(FINAL.bases, '      // 押し出される走者だけ進む', '    }\n    case \'SH\':');
const RBI_FIX = "  // 失策で入った得点には打点をつけない\n  const rbi = result === 'E' ? 0 : scored.length;\n";
const RBI_BUG = '  const rbi = scored.length;\n';
const E_TEST = cut(FINAL.basesTest, "\n  it('失策で入った得点", '\n});');
const AB_FIX = '  // 打数 ＝ 打席 − 四球 − 死球 − 犠打 − 犠飛\n  const ab = pa - bb - hbp - sh - sf;\n';
const AB_BUG = '  // 打数 ＝ 打席 − 四球 − 死球 − 犠打\n  const ab = pa - bb - hbp - sh;\n';
const RATES_BODY = cut(FINAL.batting, '  const avg = l.h / l.ab;', '}\n\n/** .333');
const OUTS_OF = cut(FINAL.pitching, '/** 投球回の書き方', '/** アウトの数 → ');
const PT_BODY = cut(FINAL.pitching, '  const outs = lines.reduce', '}\n\nexport const rate2');
const PT_BUG = '  const ip = lines.reduce((s, l) => s + parseFloat(l.ip), 0);\n  const h = lines.reduce((s, l) => s + l.h, 0);\n  const bb = lines.reduce((s, l) => s + l.bb, 0);\n  const er = lines.reduce((s, l) => s + l.er, 0);\n  const era = (er * 9) / ip;\n  const whip = (bb + h) / ip;\n  return { outs: Math.round(ip * 3), h, bb, er, era, whip };\n';
const V = {
  basesStart: swap(FINAL.bases, [[BB_BODY, "      throw new Error('TODO: 四死球（押し出し）');\n"], [RBI_FIX, RBI_BUG]]),
  basesBug: swap(FINAL.bases, [[RBI_FIX, RBI_BUG]]),
  basesTestNoE: swap(FINAL.basesTest, [[E_TEST, '']]),
  battingStart: swap(FINAL.batting, [[AB_FIX, AB_BUG], [RATES_BODY, "  throw new Error('TODO: rates');\n"]]),
  battingBug: swap(FINAL.batting, [[AB_FIX, AB_BUG]]),
  pitchingStart: swap(FINAL.pitching, [[OUTS_OF, ''], [PT_BODY, "  throw new Error('TODO: pitchingTotal');\n"]]),
  pitchingBug: swap(FINAL.pitching, [[OUTS_OF, ''], [PT_BODY, PT_BUG]]),
};

/* ------------------------------------------------------------------ helpers: commands with their real output */
const OUT = { tests: {}, dev: [], git: {}, results: {}, csv: '' };
const ENV = { ...process.env, TZ: 'Asia/Tokyo', FORCE_COLOR: '0', NO_COLOR: '1', CI: '' };
function retime(text, hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const two = (n) => String(n).padStart(2, '0');
  return text
    .replace(/Start at {1,2}\d\d:\d\d:(\d\d)/g, (all, s) => `Start at  ${two(h)}:${two(m)}:${s}`)
    .replace(/\b\d{1,2}:\d\d:(\d\d) (AM|PM)/g, (all, s) => `${h % 12 || 12}:${two(m)}:${s} ${h < 12 ? 'AM' : 'PM'}`);
}
function sh(cmd, env = {}) {
  try { return execSync(cmd + ' 2>&1', { cwd: PROJ, env: { ...ENV, ...env }, encoding: 'utf8', maxBuffer: 64 << 20 }); } catch (e) { return (e.stdout || '') + (e.stderr || ''); }
}
const git = (args, date) => sh('git ' + args, date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {});
let lastAt = Date.now(), lastStep = 'boot';
const step = (s) => { lastStep = s; lastAt = Date.now(); log('step', s); };
setInterval(() => { if (Date.now() - lastAt > 300000) { console.error('WATCHDOG: no progress since ' + lastStep); process.exit(1); } }, 5000).unref();
const test = (key, hhmm, want) => {
  step('npm test ' + key);
  const t = retime(sh('npm test'), hhmm);
  OUT.tests[key] = t;
  if (!want.test(t)) { log(key, 'UNEXPECTED:\n' + t.slice(-3000)); throw new Error('test run ' + key + ' unexpected'); }
  log(key, 'as expected');
};

let server = null, browser = null, restored = false, phase = 'boot', devAt = '19:29';
function stopServer() { if (server) { try { execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } server = null; } }
function restore() {
  if (restored) return;
  restored = true;
  for (const [k, rel] of Object.entries(F)) write(rel, FINAL[k]);
  stopServer();
  if (browser) browser.close().catch(() => {});
}
process.on('exit', restore);
process.on('uncaughtException', (e) => { console.error(e); restore(); process.exit(1); });
process.on('unhandledRejection', (e) => { console.error(e); restore(); process.exit(1); });

/* ------------------------------------------------------------------ 0. the repository as it was (the evening before) */
log('project at the start (git)');
write(F.bases, V.basesStart);
write(F.batting, V.battingStart);
write(F.pitching, V.pitchingStart);
for (const k of ['basesTest', 'battingTest', 'pitchingTest']) fs.rmSync(path.join(PROJ, F[k]), { force: true });
fs.rmSync(path.join(PROJ, '.git'), { recursive: true, force: true });
sh('git init -q -b main');
sh('git config user.name "dev" && git config user.email "dev@example.invalid" && git config core.autocrlf false');
git('add -A');
git('commit -q -m "試合の入力・打撃成績・投手成績の画面、IndexedDB の保存、CSV の書き出し"', '2026-11-13T22:10:00+09:00');
const START = { bases: V.basesStart, batting: V.battingStart, pitching: V.pitchingStart };

/* ------------------------------------------------------------------ 1. runners: 四死球 */
write(F.bases, V.basesBug);
write(F.basesTest, V.basesTestNoE);
test('t1', '18:55', /Tests\s+5 passed \(5\)/);

/* ------------------------------------------------------------------ 2. batting: 犠飛 counted as an at-bat → fixed */
write(F.batting, V.battingBug);
write(F.battingTest, FINAL.battingTest);
test('t2', '19:05', /Tests\s+3 failed \| 6 passed/);
write(F.batting, FINAL.batting);
test('t3', '19:08', /Tests\s+9 passed \(9\)/);

/* ------------------------------------------------------------------ 3. pitching: "2.1" as a decimal → outs */
write(F.pitching, V.pitchingBug);
write(F.pitchingTest, FINAL.pitchingTest);
test('t4', '19:19', /Tests\s+3 failed \| 10 passed/);
write(F.pitching, FINAL.pitching);
test('t5', '19:24', /Tests\s+13 passed \(13\)/);

/* ------------------------------------------------------------------ 4. npm run dev, the app at the phone's size */
phase = 'dev';
step('npm run dev');
server = spawn('cmd.exe', ['/c', 'npm run dev'], { cwd: PROJ, env: ENV });
const onData = (d) => String(d).split(/\r?\n/).forEach((line) => { if (line.trim()) OUT.dev.push({ phase, line: retime(line, devAt) }); });
server.stdout.on('data', onData);
server.stderr.on('data', onData);
async function until(re, ms = 120000) {
  const from = OUT.dev.length, t0 = Date.now();
  while (Date.now() - t0 < ms) { if (OUT.dev.slice(from).some((l) => re.test(l.line))) return; await wait(200); }
  throw new Error('vite: no line ' + re);
}
await until(/Local:/);
browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 600000, args: ['--lang=ja-JP', '--hide-scrollbars'] });
const cdp = await browser.target().createCDPSession();
await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: WORK.replace(/\//g, '\\'), eventsEnabled: true });
const cap = SC.session({ dir: VIDEO, global: 'APP_SNAPSHOT', file: 'app-snapshot.js', shots: SHOTS, source: 'Capacitor / React app (web build) rendered by headless Chrome — tools/snapshots/app-baseball-score/capture.mjs' });
const app = await browser.newPage();
await app.setUserAgent('Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36');
await app.setViewport({ width: 412, height: 859, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
await app.emulateTimezone('Asia/Tokyo');
await app.evaluateOnNewDocument(MC.fakeClock, T('19:30'));
app.on('pageerror', (e) => log('pageerror', e.message.slice(0, 200)));
const A = (key) => { step('app ' + key); return cap.capture(app, key, { url: APP + new URL(app.url()).pathname }); };
async function tap(text, after = 700) {
  step('tap ' + text);
  const h = await app.evaluateHandle((w) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === w && b.offsetParent !== null) || null, text);
  const el = h.asElement();
  if (!el) throw new Error('no button: ' + text);
  await el.click();
  await wait(after);
}
const situation = () => app.evaluate(() => ({ total: document.querySelector('[data-testid="total"]')?.textContent, inning: document.querySelector('[data-testid="inning"]')?.textContent, outs: document.querySelector('[data-testid="outs"]')?.textContent, batter: document.querySelector('[data-testid="batter"]')?.textContent }));
await app.goto(APP + '/', { waitUntil: 'networkidle0' });
await wait(1500);
await A('g0');
const PLAYS = ['単打', '犠打', '三塁打', '犠飛', '三振', '二塁打', 'ゴロ', '犠打', '失策', '四球', 'フライ'];
for (let i = 0; i < PLAYS.length; i++) {
  await tap(PLAYS[i]);
  await A('g' + (i + 1));
}
OUT.results.afterGame = await situation();
await tap('打撃成績', 600);
await A('stats-bug');
OUT.results.rbiBug = await app.evaluate(() => document.querySelector('tr[data-no="1"] .rbi')?.textContent);

/* ------------------------------------------------------------------ 5. the fix: no RBI on an error → Vite's hot update */
phase = 'fix-rbi';
devAt = '19:44';
write(F.bases, FINAL.bases);
await until(/hmr update|page reload/i);
await wait(2500);
await A('stats-fixed');
OUT.results.rbiFixed = await app.evaluate(() => document.querySelector('tr[data-no="1"] .rbi')?.textContent);
write(F.basesTest, FINAL.basesTest);
await wait(1500);
test('t6', '19:45', /Tests\s+14 passed \(14\)/);

/* ------------------------------------------------------------------ 6. a full reload: the game comes back from IndexedDB */
phase = 'reload';
devAt = '19:47';
await app.reload({ waitUntil: 'networkidle0' });
await wait(1500);
await A('restored');
OUT.results.restored = await situation();
await tap('投手成績', 600);
await A('pitching');
OUT.results.pitching = await app.evaluate(() => document.querySelector('.pitching')?.innerText.replace(/\s+/g, ' ').slice(0, 300));
await tap('打撃成績', 600);
await A('stats');
await tap('成績を CSV で共有', 2500);
await A('stats-shared');
OUT.results.note = await app.evaluate(() => document.querySelector('[data-testid="share-note"]')?.textContent);
const csvPath = path.join(WORK, `boxscore-${DAY}.csv`);
for (let i = 0; i < 40 && !fs.existsSync(csvPath); i++) await wait(250);
OUT.csv = sh(`powershell -NoProfile -Command "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Content ..\\boxscore-${DAY}.csv"`).replace(/\r/g, '');
OUT.results.csvBytes = fs.statSync(csvPath).size;
cap.write();
await browser.close();
browser = null;
stopServer();

/* ------------------------------------------------------------------ 7. the final tests, the commit */
phase = 'final';
test('t7', '19:52', /Tests\s+14 passed \(14\)/);
OUT.git.status = git('status --short');
git('add -A');
OUT.git.commit = git('commit -m "犠飛を打数から除く・投球回を 1/3 回で数える・失策の得点に打点をつけない"', T('19:54'));
OUT.git.log = git('log --oneline');
log('git', OUT.git.commit.trim());
log('results', JSON.stringify(OUT.results));

const SHOW = ['docs/spec.md', 'package.json', 'vite.config.ts', 'capacitor.config.ts', 'index.html', '.gitignore', 'tsconfig.json',
  'src/main.tsx', 'src/App.tsx', 'src/index.css', 'src/core/types.ts', 'src/core/game.ts',
  'src/data/db.ts', 'src/data/seed.ts', 'src/data/share.ts',
  'src/screens/GameScreen.tsx', 'src/screens/StatsScreen.tsx', 'src/screens/PitchingScreen.tsx'];
const files = Object.fromEntries(SHOW.map((rel) => [rel, read(rel)]));
Object.assign(files, { [F.bases]: START.bases, [F.batting]: START.batting, [F.pitching]: START.pitching });
const after = { basesBug: V.basesBug, bases: FINAL.bases, basesTestNoE: V.basesTestNoE, basesTest: FINAL.basesTest, battingBug: V.battingBug, batting: FINAL.batting, battingTest: FINAL.battingTest, pitchingBug: V.pitchingBug, pitching: FINAL.pitching, pitchingTest: FINAL.pitchingTest };
fs.writeFileSync(path.join(VIDEO, 'js/files.js'), `/* the project's files (movie-work/app-baseball-score/scorebook) as the video shows them — generated by tools/snapshots/app-baseball-score/capture.mjs */\nwindow.FILES = ${JSON.stringify({ F, files, after }, null, 1)};\n`);
const shown = (t) => t.split(PROJ.replace(/\\/g, '/')).join('C:/dev/scorebook').split(PROJ.replace(/\//g, '\\')).join('C:\\dev\\scorebook');
fs.writeFileSync(path.join(VIDEO, 'js/outputs.js'), `/* real output of the project's commands (npm test, npm run dev, git, Get-Content of the exported CSV) — generated by tools/snapshots/app-baseball-score/capture.mjs (paths shown as C:\\dev\\scorebook; times in the output set to the video's clock) */\nwindow.OUTPUTS = ${shown(JSON.stringify(OUT, null, 1))};\n`);
log('outputs written; files restored to the final version');
process.exit(0);
