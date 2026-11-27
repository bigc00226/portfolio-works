/*
 * The REAL runs of the sys-production-schedule video (a self-developed demo project with fictional data): the .NET 10
 * solution in project/ (ASP.NET Core + Blazor Server + EF Core SQLite, xUnit) run in a working folder at each stage of
 * the video (stages.js). Every command's terminal output and every screen of the app in the video comes from these runs.
 *
 *   source /c/Users/Administrator/Documents/movie-work/toolchains/env.sh      # .NET SDK 10.0.404 (toolchains)
 *   node tools/snapshots/sys-production-schedule/capture.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/sys-production-schedule/seisan-plan) holds the
 * solution, its bin / obj and the SQLite database; NuGet packages are in the toolchains' cache. Nothing is installed in
 * the movie project. Port 4730 (the app, from launchSettings.json) must be free.
 *
 * Changed for the video: the working folder's path → C:\dev\seisan-plan (the project path VS Code shows). MSBuild's
 * terminal logger is switched on (MSBUILDTERMINALLOGGER=on) and the console colours kept
 * (DOTNET_SYSTEM_CONSOLE_ALLOW_ANSI_COLOR_REDIRECTION, the console logger's ColorBehavior), so the output is what VS
 * Code's terminal shows. The commands shown are without them. The app is stopped with a real Ctrl+C (ctrlc.ps1).
 *
 * Writes public/videos/sys-production-schedule/js/runs.js (window.RUNS) and js/site-snapshot.js (window.SITE_SNAPSHOT:
 * the app's pages, DOM + CSS, scripts removed).
 */
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync, execSync, execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/sys-production-schedule/seisan-plan');
const VIDEO = path.join(ROOT, 'public/videos/sys-production-schedule');
const OUT = path.join(VIDEO, 'js');
const BASE = 'http://localhost:4730';
const SHOWN = 'C:\\dev\\seisan-plan';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ENV = {
  ...process.env,
  MSBUILDTERMINALLOGGER: 'on',
  DOTNET_SYSTEM_CONSOLE_ALLOW_ANSI_COLOR_REDIRECTION: '1',
  Logging__Console__FormatterOptions__ColorBehavior: 'Enabled',
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);

/* ------------------------------------------------------------------ terminal output → HTML */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = (() => {
  const w = WORK.replace(/\//g, '\\');
  return [[w, SHOWN], [w.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')]].map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
})();
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, () => to), s);
const CLS = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tbl', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tbl', 95: 'tm', 96: 'tc', 97: 'tw2' };
const BG = { 41: 'tbr', 42: 'tbg', 43: 'tby', 44: 'tbb', 46: 'tbc', 101: 'tbr', 102: 'tbg', 103: 'tby' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function toHtml(raw) {
  const text = shownPaths(raw).replace(/\x1b\][\s\S]*?(?:\x07|\x1b\\)/g, '').replace(/\r+\n/g, '\n');
  let bold = false, dim = false, fg = null, bg = null;
  const lines = [''];
  const cls = () => [bold && 'tb', dim && 'tdim', fg, bg].filter(Boolean).join(' ');
  const put = (s) => {
    s.split('\n').forEach((part, i) => {
      if (i) lines.push('');
      if (part.includes('\r')) { lines[lines.length - 1] = ''; part = part.split('\r').pop(); }
      if (!part) return;
      const c = cls();
      lines[lines.length - 1] += c ? `<span class="${c}">${escHtml(part)}</span>` : escHtml(part);
    });
  };
  const re = /\x1b\[([\d;?]*)([A-Za-z])/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    put(text.slice(last, m.index));
    last = re.lastIndex;
    if (m[2] !== 'm') continue;
    for (const c of (m[1] || '0').split(';').map(Number)) {
      if (c === 0) { bold = dim = false; fg = bg = null; } else if (c === 1) bold = true; else if (c === 2) dim = true; else if (c === 22) bold = dim = false; else if (c === 39) fg = null; else if (c === 49) bg = null; else if (CLS[c]) fg = CLS[c]; else if (BG[c]) bg = BG[c];
    }
  }
  put(text.slice(last));
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}
const RUNS = {};
const record = (key, raw, hhmm, extra = {}) => {
  RUNS[key] = { html: toHtml(raw), at: hhmm, ...extra };
  log(key, `${RUNS[key].html.length} lines`, extra.code != null ? `code ${extra.code}` : '');
};
/** decodes a process's output: UTF-8, or the console's Shift_JIS if UTF-8 does not fit */
function decode(buf) {
  const u = buf.toString('utf8');
  if (!u.includes('\uFFFD')) return u;
  try { return new TextDecoder('shift_jis').decode(buf); } catch (e) { return u; }
}

/* ------------------------------------------------------------------ commands */
function dotnet(args) {
  return new Promise((resolve) => {
    const p = spawn('dotnet', args, { cwd: WORK, env: ENV });
    const chunks = [];
    p.stdout.on('data', (d) => chunks.push(d));
    p.stderr.on('data', (d) => chunks.push(d));
    p.on('close', (code) => resolve({ code, raw: decode(Buffer.concat(chunks)) }));
  });
}
async function expectCode(key, r, ok, hhmm, extra = {}) {
  record(key, r.raw, hhmm, { code: r.code, ...extra });
  if ((r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got code ${r.code}\n${r.raw.slice(-3000)}`);
}
/*
 * `dotnet run --project src/SeisanPlan.Web` in a console of its own (hidden; Start-Process, its output in files), so it
 * can be stopped with a real Ctrl+C (ctrlc.ps1: CTRL_C_EVENT on its console) and prints its own shutdown lines.
 * (dotnet watch was tried first: its hot-reload session keeps SeisanPlan.Core's obj/…/SeisanPlan.Core.pdb open, so
 * `dotnet test` cannot rebuild the library while it runs — CS2012.)
 */
const LOGS = path.join(WORK, '..', 'run-logs');
let runN = 0;
const readBuf = (f) => { try { return fs.readFileSync(f); } catch (e) { return Buffer.alloc(0); } };
async function runStart() {
  fs.mkdirSync(LOGS, { recursive: true });
  const n = ++runN, out = path.join(LOGS, `run${n}.out`), err = path.join(LOGS, `run${n}.err`);
  // the PID goes to a file: dotnet run inherits PowerShell's handles, so a pipe to PowerShell would never close
  const pidFile = path.join(LOGS, `run${n}.pid`);
  const ps = `$p = Start-Process -FilePath dotnet -ArgumentList 'run','--project','src/SeisanPlan.Web' -WorkingDirectory '${WORK}' -WindowStyle Hidden -PassThru -RedirectStandardOutput '${out}' -RedirectStandardError '${err}'; Set-Content -Path '${pidFile}' -Value $p.Id`;
  spawnSync('powershell', ['-NoProfile', '-Command', ps], { env: ENV, windowsHide: true, stdio: 'ignore', timeout: 60000 });
  const pid = Number(fs.readFileSync(pidFile, 'utf8').trim());
  const s = { pid, get buf() { return decode(Buffer.concat([readBuf(out), readBuf(err)])); } };
  for (let i = 0; i < 720 && !/Content root path/.test(s.buf); i++) await wait(250);
  if (!/Content root path/.test(s.buf)) throw new Error('dotnet run did not start:\n' + s.buf);
  await wait(800);
  return s;
}
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return false; } };
/** Ctrl+C in the app's terminal: what it printed until dotnet run exited */
async function runStop(s, key, hhmm) {
  const at = s.buf.length;
  spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'ctrlc.ps1'), String(s.pid)], { stdio: 'ignore', windowsHide: true, timeout: 60000 });
  for (let i = 0; i < 120 && alive(s.pid); i++) await wait(250);
  await wait(500);
  if (key) record(key, s.buf.slice(at), hhmm);
  if (alive(s.pid)) { log('dotnet run did not stop on Ctrl+C → taskkill'); stop(s); }
}
function stop(s) { try { if (s) execSync(`taskkill /pid ${s.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ } }
let app = null;

/* ------------------------------------------------------------------ screens */
const PAGES = {}, CSS = {}, TITLES = {}, URLS = {};
function clean(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<link\b[^>]*\brel="(?:preload|modulepreload|icon)"[^>]*>/g, '');
}
async function snap(page, key) {
  await wait(500);
  const r = await page.evaluate(() => {
    document.querySelectorAll('input').forEach((i) => i.setAttribute('value', i.value));
    document.querySelectorAll('select').forEach((s) => [...s.options].forEach((o) => (o.selected ? o.setAttribute('selected', '') : o.removeAttribute('selected'))));
    const css = [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href'));
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, title: document.title, url: location.pathname + location.search };
  });
  for (const href of r.css) {
    if (CSS[href] == null) CSS[href] = await page.evaluate(async (h) => (await fetch(h)).text(), href);
  }
  PAGES[key] = { pc: clean(r.html) };
  TITLES[key] = r.title;
  URLS[key] = r.url;
  log('screen', key, r.url, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}
/** Blazor Server: the page is prerendered, then the circuit (SignalR) starts — wait until it is interactive */
async function open(page, url) {
  for (let i = 0; ; i++) {
    try { await page.goto(BASE + url, { waitUntil: 'networkidle2' }); break; } catch (e) { if (i > 40) throw e; await wait(1500); }
  }
  await page.waitForFunction(() => window.Blazor && document.querySelector('main'), { timeout: 60000 });
  await wait(2500);
}
const text = (page, sel) => page.$eval(sel, (e) => e.textContent.replace(/\s+/g, ' ').trim());

async function promise(page, item, qty, key) {
  await open(page, '/promise');
  await snap(page, key + '0');
  await page.select('.ask select', item);
  await wait(600);
  await page.$eval('.ask input', (el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }, String(qty));
  await wait(600);
  await page.click('.ask button.primary');
  await page.waitForSelector('.answer', { timeout: 120000 });
  await wait(800);
  await snap(page, key);
  log(key, await text(page, '.answer'), (await page.$('.notes')) ? await text(page, '.notes') : '');
}
async function accept(page, key) {
  await page.click('.answer .accept button');
  await page.waitForFunction(() => location.search.includes('order=') && document.querySelector('.orders'), { timeout: 120000 });
  await wait(1500);
  await snap(page, key);
  log(key, await text(page, '.kpis'));
}

async function main() {
  ST.apply(0, WORK);
  for (const f of ['seisan.db', 'seisan.db-shm', 'seisan.db-wal']) fs.rmSync(path.join(WORK, 'src/SeisanPlan.Web', f), { force: true });
  let r = await dotnet(['build']); // warm-up (not shown): the video starts with a project that was built before
  if (r.code !== 0) throw new Error('build: ' + r.raw.slice(-3000));

  /* ---- 1 the database: tables and the development data (07:09) */
  r = await dotnet(['ef', 'database', 'update', '--project', 'src/SeisanPlan.Web']);
  await expectCode('ef1', r, true, '07:09');

  /* ---- 2 the work calendar: the lunch break and the end of the shift (07:24–07:33) */
  r = await dotnet(['test', '--filter', 'WorkCalendar']);
  await expectCode('tCal1', r, false, '07:24');
  ST.apply(1, WORK);
  r = await dotnet(['test', '--filter', 'WorkCalendar']);
  await expectCode('tCal2', r, true, '07:33');

  /* ---- 3 the scheduler: an operation booked on both lathes (07:58–08:13) */
  r = await dotnet(['test', '--filter', 'Scheduler']);
  await expectCode('tSch1', r, false, '07:58');
  app = await runStart();
  record('run1', app.buf, '08:01');

  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1000 });
    page.setDefaultTimeout(120000);
    await open(page, '/');
    await snap(page, 'planDup');
    log('planDup', await text(page, '.kpis'));
    await page.goto('about:blank');

    ST.apply(2, WORK);
    r = await dotnet(['test', '--filter', 'Scheduler']);
    await expectCode('tSch2', r, true, '08:10');
    await runStop(app, 'stop1', '08:11');
    app = await runStart();
    record('run2', app.buf, '08:11');
    await open(page, '/');
    await snap(page, 'plan2');
    log('plan2', await text(page, '.kpis'));

    /* ---- 4 the load and the late order: the next week (08:24) */
    await page.click('.pager button:last-child');
    await page.waitForFunction(() => !document.querySelector('.pager button').disabled, { timeout: 60000 });
    await wait(1200);
    await snap(page, 'plan2next');

    /* ---- 5 納期回答: answered from the inquiry made first → other orders late (08:45–09:30) */
    await promise(page, 'FL-80', 80, 'proBug');
    await accept(page, 'planBug3');
    const no = URLS.planBug3.match(/order=([^&]+)/)[1];
    await page.click(`#o-${no} button.link`);
    await page.waitForFunction((n) => !document.querySelector('#o-' + n), { timeout: 60000 }, no);
    await wait(1200);
    await snap(page, 'planCancel');
    log('planCancel', await text(page, '.kpis'));
    await page.goto('about:blank');

    r = await dotnet(['test', '--filter', 'Promise']);
    await expectCode('tPro1', r, false, '09:03');
    ST.apply(3, WORK);
    r = await dotnet(['test', '--filter', 'Promise']);
    await expectCode('tPro2', r, true, '09:13');
    await runStop(app, 'stop2', '09:14');
    app = await runStart();
    record('run3', app.buf, '09:14');

    await promise(page, 'FL-80', 80, 'proOk');
    await accept(page, 'planOk');
    await page.click('.pager button:last-child');
    await page.waitForFunction(() => !document.querySelector('.pager button').disabled, { timeout: 60000 });
    await wait(1200);
    await snap(page, 'planOkNext');
    await page.goto('about:blank');
  } finally {
    await browser.close();
  }

  /* ---- 6 every test (09:42) */
  r = await dotnet(['test']);
  await expectCode('tAll', r, true, '09:42');
  await runStop(app, 'stop3', '09:45');
  execSync('dotnet build-server shutdown', { cwd: WORK, env: ENV, stdio: 'ignore' });
  ST.apply(3, WORK);

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/sys-production-schedule/capture.js from the real app (project/ run at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.plan2, favicon: null, titles: TITLES, urls: URLS, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'screens', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(WORK, '..', 'capture-partial.json'), JSON.stringify({ RUNS, pages: Object.keys(PAGES), app: app && app.buf.slice(-8000) }, null, 1)); } catch (x) { /* ignore */ }
  stop(app);
  try { execSync('dotnet build-server shutdown', { cwd: WORK, env: ENV, stdio: 'ignore' }); } catch (x) { /* ignore */ }
  try { ST.apply(3, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
