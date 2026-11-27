/*
 * app-insurance-visit — everything the video shows from the real project (movie-work/app-insurance-visit/hoken-visit,
 * Ionic 9 / Angular 22 / Capacitor 8):
 *   - test runs (npm test = ng test → Vitest): 保険年齢 counted by month numbers (2 failures) → fixed; 必要保障額;
 *     the premium with a float (8150.999… → 8,150 円, 1 failure) → fixed in 銭; the final run
 *   - npm start (ng serve, port 4790): the real output, and its rebuild when signature-pad.ts is saved
 *   - the app's screens: the web build in headless Chrome at the Pixel 8's size and density (412 × 859 CSS px, DPR 2.625,
 *     Android UA → Ionic's md mode), every tap a real click, the signature drawn with real pointer events on the canvas
 *     (DOM + CSS with the shadow DOM kept: shadow-capture.cjs). The signature first with the code before the fix (no
 *     ctx.scale(dpr) → the ink shrinks to the top left), then after it
 *   - the confirmation PDF the app made (pdf-lib + harfbuzz subset, saved by @capacitor/filesystem's web implementation
 *     in IndexedDB) → assets/pdf/, shown in Chrome's PDF viewer (a screenshot of headless Chrome)
 *   - git: a sandbox repository dated on the video's day (author dev / dev@example.invalid)
 * Not run: Capacitor's native shells (Android / iOS builds) — the web build with the plugins' web implementations is what
 * runs. The code as it was before each fix is the final code with the fix taken out (V).
 *   node tools/snapshots/app-insurance-visit/capture.mjs     (then: npm run webp -- app-insurance-visit)
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const MOVIE = path.resolve(import.meta.dirname, '../../..');
const MC = require(path.join(MOVIE, 'tools/mobile/capture.js'));
const SC = require('./shadow-capture.cjs');
const puppeteer = require(path.join(MOVIE, 'node_modules/puppeteer-core'));
const sharp = require(path.join(MOVIE, 'node_modules/sharp'));
const WORK = 'C:/Users/Administrator/Documents/movie-work/app-insurance-visit';
const PROJ = path.join(WORK, 'hoken-visit');
const VIDEO = path.join(MOVIE, 'public/videos/app-insurance-visit');
const SHOTS = process.env.SHOTS || '';
const APP_PORT = 4790, PDF_PORT = 4791;
const APP = `http://localhost:${APP_PORT}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = MC.log;
const DAY = '2026-11-02';
const T = (hhmm) => `${DAY}T${hhmm}:00+09:00`;

/* ------------------------------------------------------------------ the project's files and their earlier versions */
const F = {
  age: 'src/app/core/insurance-age.ts', ageSpec: 'src/app/core/insurance-age.spec.ts',
  needs: 'src/app/core/needs.ts', needsSpec: 'src/app/core/needs.spec.ts',
  premium: 'src/app/core/premium.ts', premiumSpec: 'src/app/core/premium.spec.ts',
  pad: 'src/app/core/signature-pad.ts',
};
const read = (rel) => fs.readFileSync(path.join(PROJ, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(PROJ, rel), text);
const BACKUP = path.join(WORK, 'harness/final');
for (const rel of Object.values(F)) { const b = path.join(BACKUP, rel); if (!fs.existsSync(b)) { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(path.join(PROJ, rel), b); } }
const FINAL = Object.fromEntries(Object.entries(F).map(([k, rel]) => [k, fs.readFileSync(path.join(BACKUP, rel), 'utf8')]));
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('variant: not found: ' + a.slice(0, 80)); return s.replace(a, () => b); }, text);

const AGE_HEAD = '  const b = parseDate(birth);\n  const c = parseDate(contractDate);\n';
const AGE_FIX = '  const years = ageOn(b, c); // 契約日の満年齢\n  const half = addMonths({ ...b, y: b.y + years }, 6); // 直前の誕生日の 6 か月後\n  // 6 か月ちょうどまでは切り捨て、6 か月を超えたら 1 歳を加える\n  return compare(c, half) > 0 ? years + 1 : years;\n';
const AGE_BUG = '  // 生まれてからの月数 → 満年齢と端数の月\n  const months = (c.y - b.y) * 12 + (c.m - b.m);\n  const years = Math.floor(months / 12);\n  return months % 12 >= 6 ? years + 1 : years;\n';
const NEEDS_CORE = FINAL.needs.slice(FINAL.needs.indexOf('  // 割合は整数（%）で計算して'), FINAL.needs.lastIndexOf('}'));
const PREM_BODY = FINAL.premium.slice(FINAL.premium.indexOf("  if (p.amount <= 0"), FINAL.premium.indexOf('}\n\n/** 払込の合計'));
const PREM_FIX = '  // 料率は小数 2 けた：浮動小数点のずれ（8150.999…）を避けて、銭（整数）で計算する\n  const sen = Math.round(rateOf(p.sex, p.age) * 100);\n  return Math.floor((units * sen) / 100);\n';
const PREM_BUG = '  return Math.floor(units * rateOf(p.sex, p.age));\n';
const PAD_FIX = '    // 描くときは CSS の座標のまま（画素が dpr 倍なので、座標も dpr 倍に）\n    this.ctx.scale(dpr, dpr);\n';
const V = {
  ageStart: swap(FINAL.age, [[AGE_HEAD + AGE_FIX, "  throw new Error('TODO: insuranceAge');\n"]]),
  ageBug: swap(FINAL.age, [[AGE_FIX, AGE_BUG]]),
  needsStart: swap(FINAL.needs, [[NEEDS_CORE, "  throw new Error('TODO: needs');\n"]]),
  premiumStart: swap(FINAL.premium, [[PREM_BODY, "  throw new Error('TODO: monthlyPremium');\n"]]),
  premiumBug: swap(FINAL.premium, [[PREM_FIX, PREM_BUG]]),
  padBug: swap(FINAL.pad, [[PAD_FIX, '']]),
};

/* ------------------------------------------------------------------ helpers: commands with their real output */
const OUT = { tests: {}, serve: [], git: {}, results: {}, strokes: [], pdf: {} };
const ENV = { ...process.env, TZ: 'Asia/Tokyo', FORCE_COLOR: '0', NO_COLOR: '1', NG_CLI_ANALYTICS: 'false', CI: '' };
/** the outputs' clock → the video's (ISO stamps of the build, Vitest's "Start at", Vite's log time) */
function retime(text, hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const utc = (h - 9 + 24) % 24;
  const two = (n) => String(n).padStart(2, '0');
  return text
    .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:(\d\d\.\d{3})Z/g, (all, s) => `${DAY}T${two(utc)}:${two(m)}:${s}Z`)
    .replace(/Start at {1,2}\d\d:\d\d:(\d\d)/g, (all, s) => `Start at  ${two(h)}:${two(m)}:${s}`)
    .replace(/\b\d{1,2}:\d\d:(\d\d) (AM|PM)/g, (all, s) => `${h % 12 || 12}:${two(m)}:${s} ${h < 12 ? 'AM' : 'PM'}`);
}
function sh(cmd, env = {}) {
  try { return execSync(cmd + ' 2>&1', { cwd: PROJ, env: { ...ENV, ...env }, encoding: 'utf8', maxBuffer: 64 << 20 }); } catch (e) { return (e.stdout || '') + (e.stderr || ''); }
}
const git = (args, date) => sh('git ' + args, date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {});
const test = (key, hhmm, want) => {
  step('npm test ' + key);
  const t = retime(sh('npm test'), hhmm);
  OUT.tests[key] = t;
  const ok = want.test(t);
  log(key, ok ? 'as expected' : 'UNEXPECTED:\n' + t.slice(-3000));
  if (!ok) throw new Error('test run ' + key + ' unexpected');
};

let server = null;
let restored = false;
let phase = 'boot', serveAt = '18:55';
function stopServer() { if (server) { try { execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } server = null; } }
function restore() {
  if (restored) return;
  restored = true;
  for (const [k, rel] of Object.entries(F)) write(rel, FINAL[k]);
  stopServer();
}
process.on('exit', restore);
process.on('uncaughtException', (e) => { console.error(e); restore(); process.exit(1); });
process.on('unhandledRejection', (e) => { console.error(e); restore(); process.exit(1); });
let lastAt = Date.now(), lastStep = 'boot';
const step = (s) => { lastStep = s; lastAt = Date.now(); log('step', s); };
setInterval(() => { if (Date.now() - lastAt > 420000) { console.error('WATCHDOG: no progress since ' + lastStep); process.exit(1); } }, 5000).unref();

function startServer() {
  server = spawn('cmd.exe', ['/c', 'npm start'], { cwd: PROJ, env: ENV });
  const onData = (d) => String(d).split(/\r?\n/).forEach((line) => { if (line.trim()) OUT.serve.push({ phase, line: retime(line, serveAt) }); });
  server.stdout.on('data', onData);
  server.stderr.on('data', onData);
}
async function until(re, ms = 240000) {
  const from = OUT.serve.length, t0 = Date.now();
  while (Date.now() - t0 < ms) { if (OUT.serve.slice(from).some((l) => re.test(l.line))) return; await wait(200); }
  throw new Error('ng serve: no line ' + re);
}

/* ------------------------------------------------------------------ 0. the repository as it was (the evening before) */
log('project at the start (git)');
write(F.age, V.ageStart);
write(F.needs, V.needsStart);
write(F.premium, V.premiumStart);
write(F.pad, V.padBug);
for (const k of ['ageSpec', 'needsSpec', 'premiumSpec']) fs.rmSync(path.join(PROJ, F[k]), { force: true });
fs.rmSync(path.join(PROJ, '.git'), { recursive: true, force: true });
sh('git init -q -b main');
sh('git config user.name "dev" && git config user.email "dev@example.invalid" && git config core.autocrlf false');
git('add -A');
git('commit -q -m "お客さま・訪問の記録と画面（一覧・詳細・必要保障額・見積もり・署名・確認書の PDF）、料率表"', '2026-11-01T21:40:00+09:00');
const START = { age: V.ageStart, needs: V.needsStart, premium: V.premiumStart, pad: V.padBug };

/* ------------------------------------------------------------------ 1. 保険年齢: month numbers (2 failures) → fixed */
write(F.age, V.ageBug);
write(F.ageSpec, FINAL.ageSpec);
test('t1', '18:12', /Tests\s+2 failed \| 5 passed/);
write(F.age, FINAL.age);
test('t2', '18:16', /Tests\s+7 passed \(7\)/);

/* ------------------------------------------------------------------ 2. 必要保障額 */
write(F.needs, FINAL.needs);
write(F.needsSpec, FINAL.needsSpec);
test('t3', '18:31', /Tests\s+11 passed \(11\)/);

/* ------------------------------------------------------------------ 3. 保険料: a float (8150.999…) → 銭 */
write(F.premium, V.premiumBug);
write(F.premiumSpec, FINAL.premiumSpec);
test('t4', '18:44', /Tests\s+1 failed \| 14 passed/);
write(F.premium, FINAL.premium);
test('t5', '18:48', /Tests\s+15 passed \(15\)/);

/* ------------------------------------------------------------------ 4. ng serve, the app at the phone's size */
phase = 'serve';
serveAt = '18:55';
step('ng serve');
startServer();
await until(/Local:/);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 600000, args: ['--lang=ja-JP', '--hide-scrollbars'] });
const cap = SC.session({ dir: VIDEO, global: 'APP_SNAPSHOT', file: 'app-snapshot.js', shots: SHOTS });
const DPR = 2.625;
const app = await browser.newPage();
await app.setUserAgent('Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36');
await app.setViewport({ width: 412, height: 859, deviceScaleFactor: DPR, isMobile: true, hasTouch: true });
await app.emulateTimezone('Asia/Tokyo');
await app.evaluateOnNewDocument(MC.fakeClock, T('18:56'));
app.on('pageerror', (e) => log('pageerror', e.message.slice(0, 200)));
const setNow = (hhmm) => app.evaluate((t) => window.__setNow && window.__setNow(t), T(hhmm));
const A = (key) => { step('app ' + key); return cap.capture(app, key, { url: APP + (new URL(app.url()).pathname) }); };
/** the element showing `text` (innermost) → its Ionic / button host; a real click */
async function tap(text, after = 1300) {
  step('tap ' + text);
  const h = await app.evaluateHandle((w) => {
    const all = [...document.querySelectorAll('body *')].filter((e) => e.offsetParent !== null && e.textContent.trim() === w);
    const own = all.filter((e) => ![...e.children].some((c) => c.textContent.trim() === w));
    const hit = own[0];
    return hit ? hit.closest('ion-item, ion-button, ion-segment-button, ion-checkbox, button') || hit : null;
  }, text);
  const el = h.asElement();
  if (!el) throw new Error('not on the screen: ' + text);
  await el.click();
  await wait(after);
}
await app.goto(APP + '/', { waitUntil: 'networkidle0' });
await wait(2000);
await A('list');
await tap('見本 正一');
await A('customer');
await setNow('18:58');
await tap('必要保障額を試算する');
await A('needs');
await tap('大学は私立');
await A('needs-private');
OUT.results.private = await app.evaluate(() => document.querySelector('[data-testid="needs-proposal"]')?.textContent);
await tap('大学は公立');
await A('needs-public');
OUT.results.public = await app.evaluate(() => document.querySelector('[data-testid="needs-proposal"]')?.textContent);
await setNow('19:02');
await tap('この金額で見積もる');
await A('quote');
OUT.results.quote = await app.evaluate(() => document.querySelector('app-quote')?.innerText.replace(/\s+/g, ' '));

/* ------------------------------------------------------------------ 5. the signature: before the fix (DPR 2.625) */
/** 「見本 正一」 as strokes in a 0..1 box per character (a hand-drawn look: a little slant and wobble) */
const GLYPHS = {
  見: [[[0.25, 0.08], [0.25, 0.62]], [[0.25, 0.08], [0.75, 0.08], [0.75, 0.62]], [[0.27, 0.26], [0.73, 0.26]], [[0.27, 0.44], [0.73, 0.44]], [[0.25, 0.62], [0.75, 0.62]],
    [[0.42, 0.63], [0.38, 0.8], [0.12, 0.97]], [[0.58, 0.63], [0.58, 0.9], [0.66, 0.96], [0.95, 0.94], [0.95, 0.84]]],
  本: [[[0.08, 0.3], [0.92, 0.3]], [[0.5, 0.04], [0.5, 0.98]], [[0.47, 0.32], [0.3, 0.6], [0.06, 0.8]], [[0.53, 0.32], [0.72, 0.6], [0.95, 0.8]], [[0.3, 0.72], [0.7, 0.72]]],
  正: [[[0.1, 0.1], [0.9, 0.1]], [[0.5, 0.1], [0.5, 0.92]], [[0.5, 0.5], [0.8, 0.5]], [[0.22, 0.42], [0.22, 0.92]], [[0.04, 0.92], [0.96, 0.92]]],
  一: [[[0.05, 0.52], [0.95, 0.46]]],
};
function signatureStrokes(w, h) {
  const chars = [['見', 0.07], ['本', 0.27], ['正', 0.55], ['一', 0.75]];
  const size = Math.min(w * 0.19, h * 0.6), top = (h - size) / 2;
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  const strokes = [];
  for (const [ch, left] of chars) {
    for (const st of GLYPHS[ch]) {
      const pts = [];
      for (let i = 0; i < st.length - 1; i++) {
        const [x1, y1] = st[i], [x2, y2] = st[i + 1];
        const n = Math.max(3, Math.round(Math.hypot(x2 - x1, y2 - y1) * size / 6));
        for (let k = i === 0 ? 0 : 1; k <= n; k++) {
          const t = k / n;
          const bow = Math.sin(t * Math.PI) * 0.025;
          const x = x1 + (x2 - x1) * t + bow, y = y1 + (y2 - y1) * t - bow * 0.5;
          pts.push({ x: +(w * left + (x - (1 - y) * 0.08) * size + rnd() * 0.8).toFixed(1), y: +(top + y * size + rnd() * 0.8).toFixed(1) });
        }
      }
      strokes.push(pts);
    }
  }
  return strokes;
}
async function sign() {
  const box = await app.evaluate(() => { const c = document.querySelector('app-sign canvas'); const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cw: c.width, ch: c.height }; });
  const strokes = signatureStrokes(box.w, box.h);
  for (const st of strokes) {
    await app.mouse.move(box.x + st[0].x, box.y + st[0].y);
    await app.mouse.down();
    for (const p of st.slice(1)) await app.mouse.move(box.x + p.x, box.y + p.y);
    await app.mouse.up();
    await wait(30);
  }
  await wait(500);
  return { box, strokes };
}
await setNow('19:04');
await tap('申込内容を確認して署名へ', 1800);
await A('sign');
await tap('重要事項の説明を受け、申込内容を確認しました');
await A('sign-agreed');
await setNow('19:06');
const s1 = await sign();
OUT.strokes = s1.strokes;
OUT.pad = { w: s1.box.w, h: s1.box.h, cw: s1.box.cw, ch: s1.box.ch, dpr: DPR };
log('canvas', JSON.stringify(OUT.pad));
await A('sign-bug');

/* ------------------------------------------------------------------ 6. the fix → ng serve rebuilds → the app reloads */
phase = 'fix-pad';
serveAt = '19:13';
write(F.pad, FINAL.pad);
await until(/Page reload sent|reload/i, 180000);
await wait(4000);
await setNow('19:14');
await A('quote-2');
OUT.results.reloaded = app.url();
await tap('申込内容を確認して署名へ', 1800);
await A('sign-2');
await tap('重要事項の説明を受け、申込内容を確認しました');
await setNow('19:15');
const s2 = await sign();
if (JSON.stringify(s2.strokes) !== JSON.stringify(s1.strokes)) log('NOTE: strokes differ between runs');
await A('sign-ok');
await setNow('19:16');
await tap('署名して確認書（PDF）を作る', 6000);
await A('sign-saved');
OUT.results.saved = await app.evaluate(() => document.querySelector('app-sign .saved')?.innerText.replace(/\s+/g, ' '));

/* ------------------------------------------------------------------ 7. the PDF (IndexedDB of @capacitor/filesystem's web implementation) */
phase = 'pdf';
const files = await app.evaluate(() => new Promise((res) => {
  const req = indexedDB.open('Disc');
  req.onsuccess = () => { const all = req.result.transaction(['FileStorage'], 'readonly').objectStore('FileStorage').getAll(); all.onsuccess = () => res(all.result.map((f) => ({ path: f.path, content: f.content || '' }))); };
  req.onerror = () => res([]);
}));
const pdfRec = files.find((f) => /\.pdf$/.test(f.path));
if (!pdfRec) throw new Error('no PDF in IndexedDB');
const pdfBytes = Buffer.from(pdfRec.content, 'base64');
const pdfDir = path.join(VIDEO, 'assets/pdf');
fs.rmSync(pdfDir, { recursive: true, force: true });
fs.mkdirSync(pdfDir, { recursive: true });
const PDF_NAME = path.basename(pdfRec.path);
fs.writeFileSync(path.join(pdfDir, PDF_NAME), pdfBytes);
fs.writeFileSync(path.join(WORK, PDF_NAME), pdfBytes);
OUT.pdf = { path: pdfRec.path, name: PDF_NAME, bytes: pdfBytes.length };
const pdfServer = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'application/pdf' }); r.end(pdfBytes); }).listen(PDF_PORT);
const pv = await browser.newPage();
await pv.setViewport({ width: 1444, height: 947 });
await pv.goto(`http://localhost:${PDF_PORT}/${PDF_NAME}`).catch(() => {});
await wait(5000);
const png = path.join(pdfDir, PDF_NAME.replace(/\.pdf$/, '.png'));
await pv.screenshot({ path: png });
OUT.pdf.title = await pv.title();
await pv.close();
pdfServer.close();
await sharp(png).webp({ quality: 88 }).toFile(png.replace(/\.png$/, '.webp'));
fs.rmSync(png);
log('pdf', JSON.stringify(OUT.pdf));

/* ------------------------------------------------------------------ 8. opened again: the visit is kept on the device */
await setNow('19:20');
await app.goto(APP + '/customers/c1', { waitUntil: 'networkidle0' });
await wait(2500);
await A('customer-after');
OUT.results.after = await app.evaluate(() => document.querySelector('app-customer ion-list')?.innerText.replace(/\s+/g, ' '));
OUT.results.storage = await app.evaluate(() => Object.keys(localStorage));
cap.data = { strokes: OUT.strokes, pad: OUT.pad };
cap.write();
await browser.close();
stopServer();

/* ------------------------------------------------------------------ 9. the final tests, the commit */
phase = 'final';
test('t6', '19:24', /Tests\s+15 passed \(15\)/);
OUT.git.status = git('status --short');
git('add -A');
OUT.git.commit = git('commit -m "保険年齢・必要保障額・保険料の計算とテスト、署名の位置（高精細の画面）を修正"', T('19:27'));
OUT.git.log = git('log --oneline');
log('git', OUT.git.commit.trim());
log('results', JSON.stringify(OUT.results));

const SHOW = ['docs/spec.md', 'package.json', 'angular.json', 'capacitor.config.ts', 'ionic.config.json', '.gitignore', 'tsconfig.json',
  'src/index.html', 'src/main.ts', 'src/styles.scss', 'src/theme/variables.css', 'src/app/app.ts', 'src/app/app.html', 'src/app/app.config.ts', 'src/app/app.routes.ts',
  'src/app/core/dates.ts', 'src/app/core/models.ts', 'src/app/core/rates.ts', 'src/app/core/seed.ts', 'src/app/core/store.ts', 'src/app/core/pdf.ts', 'src/app/core/font-subset.ts',
  'src/app/pages/customers/customers.page.ts', 'src/app/pages/customers/customers.page.html', 'src/app/pages/customers/customers.page.scss',
  'src/app/pages/customer/customer.page.ts', 'src/app/pages/customer/customer.page.html', 'src/app/pages/customer/customer.page.scss',
  'src/app/pages/needs/needs.page.ts', 'src/app/pages/needs/needs.page.html', 'src/app/pages/needs/needs.page.scss',
  'src/app/pages/quote/quote.page.ts', 'src/app/pages/quote/quote.page.html', 'src/app/pages/quote/quote.page.scss',
  'src/app/pages/sign/sign.page.ts', 'src/app/pages/sign/sign.page.html', 'src/app/pages/sign/sign.page.scss'];
const files2 = Object.fromEntries(SHOW.map((rel) => [rel, read(rel)]));
Object.assign(files2, { [F.age]: START.age, [F.needs]: START.needs, [F.premium]: START.premium, [F.pad]: START.pad });
const after = { ageBug: V.ageBug, age: FINAL.age, ageSpec: FINAL.ageSpec, needs: FINAL.needs, needsSpec: FINAL.needsSpec, premiumBug: V.premiumBug, premium: FINAL.premium, premiumSpec: FINAL.premiumSpec, pad: FINAL.pad };
fs.writeFileSync(path.join(VIDEO, 'js/files.js'), `/* the project's files (movie-work/app-insurance-visit/hoken-visit) as the video shows them — generated by tools/snapshots/app-insurance-visit/capture.mjs */\nwindow.FILES = ${JSON.stringify({ F, files: files2, after }, null, 1)};\n`);
// the working folder → the path the video shows (C:\dev\hoken-visit)
const shown = (t) => t.split(PROJ.replace(/\\/g, '/')).join('C:/dev/hoken-visit').split(PROJ.replace(/\//g, '\\')).join('C:\\dev\\hoken-visit');
fs.writeFileSync(path.join(VIDEO, 'js/outputs.js'), `/* real output of the project's commands (npm test, npm start = ng serve, git) — generated by tools/snapshots/app-insurance-visit/capture.mjs (paths shown as C:\\dev\\hoken-visit; times in the output set to the video's clock) */\nwindow.OUTPUTS = ${shown(JSON.stringify(OUT, null, 1))};\n`);
log('outputs written; files restored to the final version');
process.exit(0);
