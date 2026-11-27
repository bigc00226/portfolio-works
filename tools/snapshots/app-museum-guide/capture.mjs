/*
 * app-museum-guide — everything the video shows, from the real project (movie-work/app-museum-guide/museum-guide):
 *   - npm run build / npm run preview (Vite + SvelteKit adapter-static), npm test (Vitest), npx playwright test
 *     (Playwright with the system Chrome), npm run audio (the real log of the Kokoro run for exhibit 6, harness/audio6.log), git
 *   - the app's screens: the built PWA (SvelteKit + its service worker) in headless Chrome at the phone's size — 412×803
 *     under Chrome's toolbar, 412×859 once "installed" — captured with tools/mobile/capture.js; every tap is a real click.
 *     Offline = the preview server stopped and the page's network offline (setOfflineMode): the service worker answers
 *     from its caches. Updates = a new build served by a restarted preview server: the app's own update check finds it.
 *   - the code as it was before each fix is the final code with the fix taken out (V)
 * Not real here: Chrome's install dialog, the home screen and the splash (drawn by the video); the installed page is a
 * new tab of the same profile at the full screen size, in which Chrome's beforeinstallprompt is stopped (Chrome does
 * not fire it for an installed app).
 *   node tools/snapshots/app-museum-guide/capture.mjs     (then: npm run webp -- app-museum-guide)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const MOVIE = path.resolve(import.meta.dirname, '../../..');
const MC = require(path.join(MOVIE, 'tools/mobile/capture.js'));
const WORK = 'C:/Users/Administrator/Documents/movie-work/app-museum-guide';
const PROJ = path.join(WORK, 'museum-guide');
const VIDEO = path.join(MOVIE, 'public/videos/app-museum-guide');
const SHOTS = process.env.SHOTS || '';
const PORT = 4760, E2E = 4761;   // shown as 4173 / 4174 (the code's defaults)
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = MC.log;
const T = (hhmm) => `2026-11-06T${hhmm}:00+09:00`;
const ORIGIN = `http://localhost:${PORT}`;

/* ------------------------------------------------------------------ the project's files and their earlier versions */
const F = {
  sw: 'src/service-worker.ts', player: 'src/lib/Player.svelte', range: 'src/lib/sw/range.ts', rangeTest: 'src/lib/sw/range.test.ts',
  caches: 'src/lib/sw/caches.ts', cachesTest: 'src/lib/sw/caches.test.ts', guideSpec: 'tests/e2e/guide.spec.ts', offlineSpec: 'tests/e2e/offline.spec.ts',
  exhibits: 'src/lib/content/exhibits.json', audio: 'src/lib/content/audio.json',
};
const abs = (rel) => path.join(PROJ, rel);
const read = (rel) => fs.readFileSync(abs(rel), 'utf8');
const write = (rel, text) => { fs.mkdirSync(path.dirname(abs(rel)), { recursive: true }); fs.writeFileSync(abs(rel), text); };
const rm = (rel) => fs.rmSync(abs(rel), { force: true });
const BACKUP = path.join(WORK, 'harness/final');
for (const rel of Object.values(F)) { const b = path.join(BACKUP, rel); if (!fs.existsSync(b)) { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(abs(rel), b); } }
const FINAL = Object.fromEntries(Object.entries(F).map(([k, rel]) => [k, fs.readFileSync(path.join(BACKUP, rel), 'utf8')]));
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('variant: not found: ' + a); return s.replace(a, b); }, text);

const IMP_RANGE = "import { rangeResponse } from '$lib/sw/range';\n";
const IMP_STALE = "import { staleCaches } from '$lib/sw/caches';\n";
const ACT_FIX = '  event.waitUntil(\n    (async () => {\n      for (const key of staleCaches(await caches.keys(), APP)) await caches.delete(key);\n      await sw.clients.claim();\n    })(),\n  );\n';
const ACT_BUG = '  event.waitUntil(sw.clients.claim());\n';
const HIT_FIX = '  if (hit) return rangeResponse(request, hit);\n';
const HIT_BUG = '  if (hit) return hit;\n';
const PLAYER_FIX = "    // 前の音声を止める（言語を切り替えたとき、前の言語の音声が鳴り続けないように）\n    return () => {\n      a.onplay = a.onpause = a.ontimeupdate = null;\n      a.pause();\n      a.removeAttribute('src');\n    };\n";
const V = {};
V.swMid = swap(FINAL.sw, [[IMP_STALE, ''], [ACT_FIX, ACT_BUG]]);
V.swBug = swap(V.swMid, [[IMP_RANGE, ''], [HIT_FIX, HIT_BUG]]);
V.playerBug = swap(FINAL.player, [[PLAYER_FIX, '']]);
const i6 = FINAL.exhibits.indexOf(',\n    {\n      "no": 6,'), e6 = FINAL.exhibits.lastIndexOf('\n  ]');
if (i6 < 0 || e6 < i6) throw new Error('exhibit 6 not found');
V.exhibitsV1 = FINAL.exhibits.slice(0, i6) + FINAL.exhibits.slice(e6);
V.exhibit6 = FINAL.exhibits.slice(i6, e6);
V.audioV1 = JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(FINAL.audio)).filter(([k]) => !k.endsWith('/6'))), null, 1) + '\n';
const AUDIO6 = fs.readFileSync(path.join(WORK, 'harness/audio6.log'), 'utf8');

// the audio files of exhibit 6 are not there before the update
const HOLD = path.join(WORK, 'harness/hold');
function hold6(on) {
  for (const lang of ['ja', 'en', 'zh']) {
    const dir = path.join(PROJ, 'static/audio', lang), hd = path.join(HOLD, lang);
    fs.mkdirSync(hd, { recursive: true });
    if (on) for (const f of fs.readdirSync(dir).filter((x) => x.startsWith('06-'))) fs.renameSync(path.join(dir, f), path.join(hd, f));
    else for (const f of fs.readdirSync(hd)) fs.renameSync(path.join(hd, f), path.join(dir, f));
  }
}

/* ------------------------------------------------------------------ helpers: commands with their real output */
const OUT = { build: [], preview: [], e2e: {}, unit: {}, audio6: AUDIO6, git: {}, results: {}, versions: {} };
// the terminal's colours are dropped from the recorded text (the video colours it again)
const ENV = { ...process.env, TZ: 'Asia/Tokyo', PORT: String(PORT), E2E_PORT: String(E2E), CI: '' };
delete ENV.FORCE_COLOR;
delete ENV.NO_COLOR;
const plain = (t) => String(t).replace(/\x1b\[[0-9;]*m/g, '');
function sh(cmd, env = {}) {
  try { return plain(execSync(cmd + ' 2>&1', { cwd: PROJ, env: { ...ENV, ...env }, encoding: 'utf8', maxBuffer: 64 << 20 })); } catch (e) { return plain((e.stdout || '') + (e.stderr || '')); }
}
const git = (args, date) => sh('git ' + args, date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {});
function killPort(port) {
  const out = execSync('netstat -ano', { encoding: 'utf8' });
  const pids = new Set(out.split(/\r?\n/).filter((l) => new RegExp(`:${port}\\s.*LISTENING`).test(l)).map((l) => l.trim().split(/\s+/).pop()));
  for (const pid of pids) if (pid && pid !== '0') try { execSync(`taskkill /pid ${pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ }
}
let preview = null;
async function startPreview() {
  killPort(PORT);
  const lines = [];
  OUT.preview.push(lines);
  preview = spawn('cmd.exe', ['/c', 'npm run preview'], { cwd: PROJ, env: ENV });
  let ready = false;
  const onData = (d) => plain(d).split(/\r?\n/).forEach((l) => { if (l.trim() || lines.length) lines.push(l); if (/Local:/.test(l)) ready = true; });
  preview.stdout.on('data', onData);
  preview.stderr.on('data', onData);
  for (let i = 0; i < 240 && !ready; i++) await wait(250);
  if (!ready) throw new Error('preview did not start:\n' + lines.join('\n'));
  await wait(400);
}
function stopPreview() {
  if (preview) { try { execSync(`taskkill /pid ${preview.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } preview = null; }
  killPort(PORT);
}
function build(at) {
  step('build ' + at);
  const out = sh('npm run build', { BUILD_TIME: T(at) });
  OUT.build.push(out);
  if (!/Wrote site to/.test(out)) throw new Error('build failed:\n' + out);
  return out;
}
// Vitest prints the wall-clock time it started: the video's time instead (the only change to an output)
const vitest = (at) => sh('npm test').replace(/Start at {2}\d\d:\d\d:\d\d/, 'Start at  ' + at);
function e2e(args, at) {
  step('e2e ' + args + ' ' + at);
  killPort(E2E);
  const out = sh('npx playwright test' + (args ? ' ' + args : ''), { BUILD_TIME: T(at) });
  killPort(E2E);
  return out;
}

let restored = false;
function restore() {
  if (restored) return;
  restored = true;
  for (const [k, rel] of Object.entries(F)) write(rel, FINAL[k]);
  try { hold6(false); } catch (e) { console.error(e); }
  stopPreview();
}
process.on('exit', restore);
process.on('uncaughtException', (e) => { console.error(e); restore(); process.exit(1); });
process.on('unhandledRejection', (e) => { console.error(e); restore(); process.exit(1); });
let lastAt = Date.now(), lastStep = 'boot';
function step(name) { lastStep = name; lastAt = Date.now(); log('step', name); }
setInterval(() => { if (Date.now() - lastAt > 400000) { console.error('WATCHDOG: no progress since ' + lastStep); process.exit(1); } }, 5000).unref();

/* ------------------------------------------------------------------ 0. the repository as it was (the evening before) */
step('project at the start');
for (const d of ['build', '.svelte-kit', 'test-results', 'playwright-report']) fs.rmSync(abs(d), { recursive: true, force: true });
for (const rel of [F.sw, F.range, F.rangeTest, F.caches, F.cachesTest, F.guideSpec, F.offlineSpec]) rm(rel);
write(F.player, V.playerBug);
write(F.exhibits, V.exhibitsV1);
write(F.audio, V.audioV1);
hold6(true);
fs.rmSync(abs('.git'), { recursive: true, force: true });
sh('git init -q -b main');
sh('git config user.name "dev" && git config user.email "dev@example.invalid" && git config core.autocrlf false');
git('add -A');
git('commit -q -m "音声ガイド：展示番号・展示ページ・3 か国語の音声（Kokoro）・プレーヤー・更新とインストールの画面"', '2026-11-05T22:40:00+09:00');
sh('npx svelte-kit sync');

/* ------------------------------------------------------------------ 1. the service worker (no range, no cleanup) → build, preview */
write(F.sw, V.swBug);
build('17:12');
await startPreview();

const appCap = await MC.start({ id: 'app-museum-guide', global: 'APP_SNAPSHOT', file: 'app-snapshot.js', assets: 'assets/app', shots: SHOTS });
const MEDIA = () => {
  const all = new Set();
  window.__media = all;
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { all.add(this); return play.call(this); };
};
async function openPage(o) {
  const p = await appCap.page({ mobile: true, ...o });
  p.on('dialog', (d) => d.dismiss());
  await p.evaluateOnNewDocument(MEDIA);
  await p.evaluateOnNewDocument(() => { window.__loadUrl = location.href; });
  if (o.installed) await p.evaluateOnNewDocument(() => window.addEventListener('beforeinstallprompt', (e) => e.stopImmediatePropagation(), true));
  return p;
}
let app = await openPage({ width: 412, height: 803, now: T('17:13') });
const shownUrl = (p) => p.url().split(`:${PORT}`).join(':4173');
let cur = app;
// SvelteKit links its CSS relative to the page it first loaded (./_app/…): after a client-side navigation the serializer
// would resolve them against the new address, so they are pinned to the address they were loaded from (same files)
const pinCss = () => cur.evaluate(() => {
  for (const l of document.querySelectorAll('link[rel="stylesheet"]')) {
    const a = l.getAttribute('href');
    if (a && !/^([a-z]+:)?\//i.test(a)) l.setAttribute('href', new URL(a, window.__loadUrl).href);
  }
});
const A = async (key, o = {}) => { step('app ' + key); await pinCss(); await wait(250); return appCap.capture(cur, key, { url: shownUrl(cur), ...o }); };
const tap = (what, o) => { step('tap ' + what); return appCap.tap(cur, what, o); };
const media = () => cur.evaluate(() => [...window.__media].map((a) => ({ src: a.src.replace(/^.*\/audio\//, ''), t: +a.currentTime.toFixed(2), paused: a.paused, seekable: a.seekable.length ? +a.seekable.end(0).toFixed(2) : 0 })));
const text = (re, ms = 60000) => cur.waitForFunction((s) => new RegExp(s).test(document.body.innerText), { timeout: ms }, re.source);
const setNow = (hhmm) => appCap.setNow(cur, T(hhmm));
async function reloadBy(what) {
  const nav = cur.waitForNavigation({ waitUntil: 'load', timeout: 60000 });
  await tap(what, { after: 0 });
  await nav;
  await wait(1800);
}
async function seekTo(sec, total) {
  const r = await cur.$eval('.bar', (e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
  await cur.mouse.click(r.x + (r.w * sec) / total, r.y + r.h / 2);
  await wait(600);
}
const offline = async (on) => { if (on) stopPreview(); await cur.setOfflineMode(on); if (!on) await startPreview(); };

step('open the app');
await app.goto(ORIGIN + '/', { waitUntil: 'load' });
await app.waitForFunction(() => navigator.serviceWorker.controller, { timeout: 60000 });
await wait(2500);
OUT.results.bip = await app.evaluate(() => [...document.querySelectorAll('button')].some((b) => /ホーム画面に追加/.test(b.textContent)));
await A('top');
await tap('css:a.gear', { after: 2500 });
await A('storage-1');
OUT.versions.v1 = await app.evaluate(() => document.querySelector('.ver b')?.textContent);

/* ------------------------------------------------------------------ 2. number → exhibit 3, play, English (double playback) */
await tap('← 展示一覧', { after: 900 });
await setNow('17:15');
await tap('3', { after: 300 });
await A('top-3');
await tap('聞く', { after: 1500 });
await A('ex3');
await tap('css:button.play', { after: 0 });
await wait(8200);
await A('ex3-play');
await tap('English', { after: 2600 });
await A('ex3-en');
OUT.results.double = await media();
log('double', JSON.stringify(OUT.results.double));

write(F.guideSpec, FINAL.guideSpec);
OUT.e2e.guide1 = e2e('guide.spec', '17:18');
log('E1', /1 failed/.test(OUT.e2e.guide1) ? 'fails as expected' : 'UNEXPECTED:\n' + OUT.e2e.guide1);
write(F.player, FINAL.player);
OUT.e2e.guide2 = e2e('guide.spec', '17:21');
log('E2', /1 passed/.test(OUT.e2e.guide2) ? 'passes' : 'UNEXPECTED:\n' + OUT.e2e.guide2);
stopPreview();
await startPreview();

await setNow('17:22');
await tap('← Exhibits', { after: 600 });
await text(/New content is available/);
await wait(600);
await A('top-en-update');
await reloadBy('Update');
await A('top-en');
OUT.versions.v2 = await app.evaluate(async () => (await caches.keys()).join(' '));
await tap('中文', { after: 900 });
await A('top-zh');
await tap('日本語', { after: 900 });
await A('top-ja');
await setNow('17:24');
await tap('css:a[href="/e/3"]', { after: 1500 });
await tap('css:button.play', { after: 0 });
await wait(32300);
await tap('css:button.play', { after: 800 });
await A('ex3-pause32');
OUT.results.saved = await app.evaluate(() => localStorage.getItem('museum-guide:pos:3-ja'));

/* ------------------------------------------------------------------ 3. offline: save, resume → 0:00 (cached 200) → range → works */
await setNow('17:27');
await tap('← 展示一覧', { after: 1200 });
await A('top-save');
await tap('オフライン用に保存', { after: 120 });
await A('top-saving', { settle: 50 });
await text(/保存済み/);
await A('top-saved');
await offline(true);
await setNow('17:28');
await tap('css:a[href="/e/3"]', { after: 1500 });
await A('ex3-resume');
await tap(`続きから 0:${String(Math.floor(Number(OUT.results.saved))).padStart(2, '0')}`, { after: 2200 });
await A('ex3-resume-bug');
OUT.results.resumeBug = await media();
log('resume (bug)', JSON.stringify(OUT.results.resumeBug.at(-1)));
await tap('css:button.play', { after: 500 });

write(F.offlineSpec, FINAL.offlineSpec);
OUT.e2e.offline1 = e2e('offline.spec', '17:30');
log('E3', /1 failed/.test(OUT.e2e.offline1) ? 'fails as expected' : 'UNEXPECTED:\n' + OUT.e2e.offline1);
write(F.range, FINAL.range);
write(F.rangeTest, FINAL.rangeTest);
step('unit 1');
OUT.unit.u1 = vitest('17:35:12');
log('U1', /failed/.test(OUT.unit.u1) ? 'UNEXPECTED:\n' + OUT.unit.u1 : 'passes');
write(F.sw, V.swMid);
OUT.e2e.offline2 = e2e('offline.spec', '17:38');
log('E4', /1 passed/.test(OUT.e2e.offline2) ? 'passes' : 'UNEXPECTED:\n' + OUT.e2e.offline2);

await offline(false);
await setNow('17:40');
await tap('← 展示一覧', { after: 600 });
await text(/新しい内容があります/);
await wait(600);
await A('top-update2');
await reloadBy('更新');
await A('top-v3');
await offline(true);
await setNow('17:41');
await tap('css:a[href="/e/3"]', { after: 1500 });
await A('ex3-offline');
const sec3 = JSON.parse(FINAL.audio)['ja/3'].sec;
await seekTo(32.4, sec3);
await tap('css:button.play', { after: 1600 });
await A('ex3-seek32');
OUT.results.seek = await media();
await tap('css:button.play', { after: 600 });
await tap('← 展示一覧', { after: 900 });
await tap('css:a[href="/e/3"]', { after: 1500 });
await A('ex3-resume2');
const chip = await cur.$eval('button.resume', (b) => b.textContent.trim());
await tap(chip, { after: 1600 });
await A('ex3-resume-ok');
OUT.results.resumeOk = await media();
log('resume (fixed)', JSON.stringify(OUT.results.resumeOk.at(-1)));
await tap('css:button.play', { after: 500 });

/* ------------------------------------------------------------------ 4. install → the installed app; the content update (No.6); old caches */
await offline(false);
await setNow('17:46');
await tap('← 展示一覧', { after: 2500 });
await A('top-install');
OUT.results.canInstall = await app.evaluate(() => [...document.querySelectorAll('button')].some((b) => /ホーム画面に追加/.test(b.textContent)));
const sa = await openPage({ width: 412, height: 859, now: T('17:47'), installed: true });
cur = sa;
await sa.goto(ORIGIN + '/?source=pwa', { waitUntil: 'load' });
await wait(2500);
await A('sa-top');

write(F.exhibits, FINAL.exhibits);
write(F.audio, FINAL.audio);
hold6(false);
build('17:58');
stopPreview();
await startPreview();
await setNow('17:59');
await sa.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
await text(/新しい内容があります/);
await wait(600);
await A('sa-update');
await reloadBy('更新');
await sa.evaluate(() => window.scrollTo(0, document.querySelector('a[href="/e/6"]').getBoundingClientRect().top + window.scrollY - 560));
await wait(400);
await A('sa-top-6');
await tap('css:a[href="/e/6"]', { after: 1500 });
await A('sa-ex6');
await tap('← 展示一覧', { after: 900 });
await tap('css:a.gear', { after: 3000 });
await A('sa-storage-bug');
OUT.results.cachesBug = await sa.evaluate(async () => (await caches.keys()).join(' '));
log('caches (bug)', OUT.results.cachesBug);

write(F.caches, FINAL.caches);
write(F.cachesTest, FINAL.cachesTest);
step('unit 2');
OUT.unit.u2 = vitest('18:04:41');
log('U2', /failed/.test(OUT.unit.u2) ? 'UNEXPECTED:\n' + OUT.unit.u2 : 'passes');
write(F.sw, FINAL.sw);
build('18:06');
stopPreview();
await startPreview();
await setNow('18:07');
await sa.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
await text(/新しい内容があります/);
await wait(600);
await A('sa-storage-update');
await reloadBy('更新');
await wait(1500);
await A('sa-storage-ok');
OUT.results.cachesOk = await sa.evaluate(async () => (await caches.keys()).join(' '));
log('caches (fixed)', OUT.results.cachesOk);
stopPreview();

/* ------------------------------------------------------------------ 5. all tests, the commit */
step('final tests');
OUT.unit.u3 = vitest('18:10:06');
OUT.e2e.all = e2e('', '18:10');
log('E5', /4 passed/.test(OUT.e2e.all) ? 'passes' : 'UNEXPECTED:\n' + OUT.e2e.all);
OUT.git.status = git('status --short');
git('add -A');
OUT.git.commit = git('commit -m "サービスワーカー：音声の Range と古い版の削除、言語の切り替え、特別展示 No.6"', T('18:14'));
OUT.git.log = git('log --oneline');
log('git', OUT.git.commit.trim());

await startPreview();   // the images of the captured screens are downloaded from the app
await appCap.finish();
stopPreview();

const SHOW = ['docs/spec.md', 'README.md', 'package.json', '.gitignore', 'svelte.config.js', 'vite.config.ts', 'playwright.config.ts', 'tsconfig.json',
  'src/app.html', 'src/app.css', 'src/app.d.ts', 'src/lib/exhibits.ts', 'src/lib/exhibits.test.ts', 'src/lib/position.ts', 'src/lib/position.test.ts',
  'src/lib/i18n.svelte.ts', 'src/lib/pwa.svelte.ts', 'src/lib/offline.svelte.ts', 'src/routes/+layout.svelte', 'src/routes/+layout.ts', 'src/routes/+page.svelte',
  'src/routes/e/[no]/+page.svelte', 'src/routes/e/[no]/+page.ts', 'src/routes/settings/+page.svelte', 'static/manifest.webmanifest',
  'tests/e2e/helpers.ts', 'tests/e2e/pages.spec.ts', 'tools/audio/make-audio.mjs', 'tools/audio/g2p.py', 'tools/audio/g2p-ja.mjs', 'tools/audio/tts.js', 'tools/audio/tts.html'];
const files = Object.fromEntries(SHOW.map((rel) => [rel, read(rel)]));
Object.assign(files, { [F.player]: V.playerBug, [F.exhibits]: V.exhibitsV1, [F.audio]: V.audioV1 });
const binaries = {
  art: fs.readdirSync(abs('static/art')).sort(), icons: fs.readdirSync(abs('static/icons')).sort(),
  audio: Object.fromEntries(['ja', 'en', 'zh'].map((l) => [l, fs.readdirSync(abs('static/audio/' + l)).sort()])),
};
const after = { swBug: V.swBug, swMid: V.swMid, sw: FINAL.sw, player: FINAL.player, range: FINAL.range, rangeTest: FINAL.rangeTest, caches: FINAL.caches,
  cachesTest: FINAL.cachesTest, guideSpec: FINAL.guideSpec, offlineSpec: FINAL.offlineSpec, exhibits: FINAL.exhibits, exhibit6: V.exhibit6, audio: FINAL.audio };
fs.writeFileSync(path.join(VIDEO, 'js/files.js'), `/* the project's files (movie-work/app-museum-guide/museum-guide) as the video shows them — generated by tools/snapshots/app-museum-guide/capture.mjs */\nwindow.FILES = ${JSON.stringify({ F, files, after, binaries }, null, 1)};\n`);
// the working folder → the path the video shows (C:\dev\museum-guide); the capture's ports → the code's defaults
const PB = PROJ.replace(/\//g, '\\'), PF = PROJ.replace(/\\/g, '/');
const shown = (t) => t.split(PB).join('C:\\dev\\museum-guide').split(PF).join('C:/dev/museum-guide').split('C:\\Users\\ADMINI~1\\').join('C:\\Users\\dev\\')
  .split(':' + PORT).join(':4173').split(':' + E2E).join(':4174').split('port ' + E2E).join('port 4174');
fs.writeFileSync(path.join(VIDEO, 'js/outputs.js'), `/* real output of the project's commands (vite build / preview, Vitest, Playwright, npm run audio, git) — generated by tools/snapshots/app-museum-guide/capture.mjs (paths shown as C:\\dev\\museum-guide, ports ${PORT}/${E2E} as 4173/4174) */\nwindow.OUTPUTS = ${JSON.stringify(OUT, (k, v) => (typeof v === 'string' ? shown(v) : v), 1)};\n`);
log('outputs written; files restored to the final version');
process.exit(0);
