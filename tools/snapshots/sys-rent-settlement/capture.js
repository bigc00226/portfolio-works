/*
 * The REAL runs of the sys-rent-settlement video (a self-developed Laravel app with fictional data): the Laravel 13
 * project in movie-work/sys-rent-settlement/moveout-settlement (vendor/ installed by Composer running in php-wasm),
 * with the overlay of project/ at each stage of the video (stages.js). Every terminal output, every app screen and
 * the PDF in the video come from these runs.
 *
 *   node tools/snapshots/sys-rent-settlement/capture.js
 *
 * PHP is PHP 8.4 in WebAssembly only (@php-wasm/node, ./php.js): `php …` is movie-work/sys-rent-settlement/bin/php.cmd,
 * put on the PATH of these commands only. The app is served by php-wasm's request handler behind a Node HTTP server on
 * 127.0.0.1:4700 (PHP's built-in web server, which `php artisan serve` starts, cannot run in WebAssembly): the video's
 * `php artisan serve` terminal shows that server's real requests (path, time taken) in artisan serve's line format,
 * with the video's clock (docs/videos/sys-rent-settlement.md says so).
 *
 * Writes public/videos/sys-rent-settlement/js/runs.js (window.RUNS: each command's output as terminal HTML, the
 * server's lines), js/site-snapshot.js (window.SITE_SNAPSHOT: the app's screens, DOM + CSS) and assets/pdf/ (the PDF
 * and Chrome's PDF viewer showing it) + js/pdf-view.js. Changed for the video: the work folder's path → C:\dev\moveout-settlement.
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const lib = require('../../lib');
const ST = require('./stages');
const PW = require('./php');

const ID = 'sys-rent-settlement';
const OUT = lib.videoDir(ID);
const APPDIR = path.join(PW.WORK, PW.APP);
const BIN = path.join(PW.WORK, 'bin');
const PORT = 4700;
const BASE = `http://127.0.0.1:${PORT}`;
const SHOWN = 'C:\\dev\\moveout-settlement';
const DAY = '2026-11-02';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);

/* ------------------------------------------------------------------ terminal output → HTML */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = [[PW.APPDIR, SHOWN], [APPDIR, SHOWN], [APPDIR.replace(/\\/g, '/'), SHOWN]].map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, to), s);
const FG = { 30: 'tblk', 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tblu', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tblu', 95: 'tm', 96: 'tc', 97: 'tw2' };
const BG = { 41: 'bgr', 42: 'bgg', 43: 'bgy', 44: 'bgb', 45: 'bgm', 46: 'bgc', 47: 'bgw', 100: 'bgk', 101: 'bgr', 102: 'bgg', 103: 'bgy', 104: 'bgb' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// a full-width character takes two cells, as in a real terminal (Pest's right-aligned times line up)
const WIDE = /[\u1100-\u115F\u2E80-\u303E\u3041-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uA960-\uA97F\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF01-\uFF60\uFFE0-\uFFE6]/g;
const wide = (s) => s.replace(WIDE, (c) => `<span class="w2">${c}</span>`);
function toHtml(raw) {
  const text = shownPaths(raw).replace(/\r\n/g, '\n').replace(/\x1b\][^\x07]*\x07/g, '');
  let bold = false, dim = false, fg = null, bg = null;
  const lines = [''];
  const cls = () => [bold && 'tb', dim && 'tdim', fg, bg].filter(Boolean).join(' ');
  const put = (s) => {
    s.split('\n').forEach((part, i) => {
      if (i) lines.push('');
      if (part.includes('\r')) { lines[lines.length - 1] = ''; part = part.split('\r').pop(); }
      if (!part) return;
      const c = cls();
      const h = wide(escHtml(part));
      lines[lines.length - 1] += c ? `<span class="${c}">${h}</span>` : h;
    });
  };
  const re = /\x1b\[([\d;?]*)([A-Za-z])/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    put(text.slice(last, m.index));
    last = re.lastIndex;
    if (m[2] !== 'm') continue;
    const codes = (m[1] || '0').split(';').map(Number);
    for (let i = 0; i < codes.length; i++) {
      const c = codes[i];
      if (c === 38 || c === 48) { i += codes[i + 1] === 5 ? 2 : 4; continue; }
      if (c === 0) { bold = dim = false; fg = bg = null; } else if (c === 1) bold = true; else if (c === 2) dim = true; else if (c === 22) bold = dim = false;
      else if (c === 39) fg = null; else if (c === 49) bg = null; else if (FG[c]) fg = FG[c]; else if (BG[c]) bg = BG[c];
    }
  }
  put(text.slice(last));
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}
const RUNS = {};
// php-wasm's own notice about its file-lock emulation (not output of PHP) is left out
const record = (key, raw, extra = {}) => { RUNS[key] = { html: toHtml(raw.replace(/^lockWholeFile: .*(\r?\n|$)/gm, '')), ...extra }; log(key, `${RUNS[key].html.length} lines`, extra.code != null ? `exit ${extra.code}` : ''); };

/* ------------------------------------------------------------------ php (= php-wasm) commands */
function php(args) {
  return new Promise((resolve) => {
    const p = spawn(`php ${args}`, { cwd: APPDIR, shell: true, env: { ...process.env, PATH: `${BIN};${process.env.PATH}`, COLUMNS: '110' } });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf }));
  });
}

/* ------------------------------------------------------------------ the server's lines (artisan serve's format) */
let srv = null, clockAt = 0, clockVideo = 0;
/** the video's clock for the server's lines: from now on, a request at real time t is shown at hh:mm + (t − now) */
function clock(hhmm) { clockAt = Date.now(); clockVideo = new Date(`${DAY}T${hhmm}:00+09:00`).getTime(); log('clock', hhmm); }
const two = (n) => String(n).padStart(2, '0');
function videoTime(at) {
  const d = new Date(clockVideo + (at.getTime() - clockAt) + 9 * 3600e3);
  return `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}`;
}
const WIDTH = 110;
/** Illuminate\Foundation\Console\ServeCommand: "  {date} {time} {path} ....... ~ {seconds}s" */
function serveLine(e) {
  const started = videoTime(new Date(e.at.getTime() - e.ms)); // ServeCommand: the time the request was accepted
  const [date, time] = started.split(' ');
  // InteractsWithTime::runTimeForHumans: up to 1 s in ms with 2 decimals
  const run = e.ms > 1000 ? `${Math.floor(e.ms / 1000)}s ${Math.round(e.ms % 1000)}ms` : `${e.ms.toFixed(2)}ms`;
  const file = ` ${e.url}`;
  const dots = Math.max(WIDTH - started.length - file.length - run.length - 9, 0);
  return `  <span class="tdim">${date}</span> ${time}${escHtml(file)} <span class="tdim">${'.'.repeat(dots)}</span> <span class="tdim">~ ${run}</span>`;
}
const mark = () => srv.log.length;
// the capture's own requests (reading the stylesheet for the snapshot) are not part of the video's log
const since = (at) => srv.log.slice(at).filter((e) => !e.url.includes('capture=1')).map(serveLine);

/* ------------------------------------------------------------------ the app's screens */
const PAGES = {}, CSS = {}, TITLES = {};
function clean(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/g, (tag) => tag.replace(/\bhref="[^"]*\/css\/app\.css"/, 'href="app/css/app.css"'));
}
async function snap(page, key) {
  await wait(250);
  const r = await page.evaluate(async () => {
    document.querySelectorAll('input, textarea').forEach((i) => { if (i.tagName === 'TEXTAREA') i.textContent = i.value; else if (i.type !== 'hidden') i.setAttribute('value', i.value); });
    document.querySelectorAll('select').forEach((s) => [...s.options].forEach((o) => (o.selected ? o.setAttribute('selected', '') : o.removeAttribute('selected'))));
    const css = await fetch('/css/app.css?capture=1').then((x) => x.text());
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, title: document.title, url: location.pathname };
  });
  CSS['app/css/app.css'] = r.css;
  PAGES[key] = { pc: clean(r.html) };
  TITLES[key] = r.title;
  log('screen', key, r.url, r.title, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}
const nav = (page, fn) => Promise.all([page.waitForNavigation({ waitUntil: 'load', timeout: 180000 }), fn()]);
async function typeIn(page, sel, text) { await page.click(sel, { clickCount: 3 }); await page.type(sel, text, { delay: 20 }); }

/* ------------------------------------------------------------------ the PDF viewer: the page and its parts */
const { pdfSpots } = require('./pdf-spots');

async function main() {
  fs.mkdirSync(path.join(OUT, 'js'), { recursive: true });
  // stage 0: the code as first written, a new database
  ST.apply(0, APPDIR);
  let r = await php('-v');
  record('phpv', r.raw, { code: r.code });
  r = await php('artisan migrate:fresh --seed --ansi');
  record('migrate', r.raw, { code: r.code });
  if (r.code !== 0) throw new Error('migrate failed');

  /* ---- 1 the daily rent: two tests fail (the month's length from today), then pass */
  r = await php('vendor/bin/pest --colors=always tests/Unit/DailyRentTest.php');
  record('rent1', r.raw, { code: r.code });
  ST.apply(1, APPDIR);
  r = await php('vendor/bin/pest --colors=always tests/Unit/DailyRentTest.php');
  record('rent2', r.raw, { code: r.code });

  /* ---- 2 the tenant's share: years cut to whole years, then months */
  r = await php('vendor/bin/pest --colors=always tests/Unit/RestorationShareTest.php');
  record('share1', r.raw, { code: r.code });
  ST.apply(2, APPDIR);
  r = await php('vendor/bin/pest --colors=always tests/Unit/RestorationShareTest.php');
  record('share2', r.raw, { code: r.code });
  r = await php('vendor/bin/pest --colors=always');
  record('all1', r.raw, { code: r.code });

  /* ---- 3 the screens (stage 2), served by php-wasm */
  srv = await PW.serve(PORT);
  log('serving', srv.url);
  // ServeCommand's first lines (components->info, comment)
  RUNS.serve0 = { html: ['', `  <span class="bgb tw2"> INFO </span> Server running on [http://127.0.0.1:${PORT}].`, '', '  <span class="ty tb">Press Ctrl+C to stop the server</span>', ''] };
  // the PDF's font metrics are made on the first render (a minute in WebAssembly): once before, not part of the video
  let t0 = Date.now();
  await fetch(`${BASE}/move-outs/1/pdf`).then((x) => x.arrayBuffer());
  log('pdf warm-up', Date.now() - t0, 'ms');
  // the pages once each (Blade compiles its views, opcache fills): a dev server that has been running, not part of the video
  for (const u of ['/move-outs', '/move-outs/1', '/move-outs/2', '/move-outs/3']) await fetch(BASE + u).then((x) => x.text());
  log('pages warmed', Date.now() - t0, 'ms');
  srv.log.length = 0;
  const browser = await lib.launch(['--lang=ja-JP']);
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 947 });
    page.setDefaultTimeout(180000);
    clock('11:20');
    let at = mark();
    await page.goto(`${BASE}/move-outs`, { waitUntil: 'load' });
    await snap(page, 'list');
    await nav(page, () => page.click('tr[data-id="1"] a.go'));
    await snap(page, 'mo1');
    RUNS.serve1 = { html: since(at) };

    clock('11:31');
    at = mark();
    await nav(page, () => page.click('.crumb a'));
    await snap(page, 'list2');
    await nav(page, () => page.click('tr[data-id="3"] a.go'));
    await snap(page, 'mo3');
    await page.select('#part', 'wallpaper');
    await typeIn(page, '#detail', '寝室 東面 落書き');
    await page.select('#cause', 'negligence');
    await typeIn(page, '#cost', '36000');
    await snap(page, 'mo3a');
    await nav(page, () => page.click('#add'));
    await snap(page, 'mo3b');
    await page.select('#part', 'wallpaper');
    await typeIn(page, '#detail', '冷蔵庫の裏 電気ヤケ');
    await page.select('#cause', 'wear');
    await typeIn(page, '#cost', '18000');
    await snap(page, 'mo3c');
    await nav(page, () => page.click('#add'));
    await snap(page, 'mo3d');
    RUNS.serve2 = { html: since(at) };

    clock('11:42');
    at = mark();
    await nav(page, () => page.click('.crumb a'));
    await snap(page, 'list3');
    await nav(page, () => page.click('tr[data-id="2"] a.go'));
    await snap(page, 'mo2bug');
    RUNS.serve3 = { html: since(at) };

    /* ---- 4 the fix: 追加請求額 (stage 3), its test, the page again */
    ST.apply(3, APPDIR);
    r = await php('vendor/bin/pest --colors=always');
    record('all2', r.raw, { code: r.code });
    clock('11:58');
    at = mark();
    await nav(page, () => page.reload());
    await snap(page, 'mo2fix');
    RUNS.serve4 = { html: since(at) };

    /* ---- 5 the PDF in Chrome's viewer */
    clock('12:06');
    at = mark();
    fs.mkdirSync(path.join(OUT, 'assets', 'pdf'), { recursive: true });
    t0 = Date.now();
    await Promise.all([page.waitForNavigation({ timeout: 180000 }).catch(() => null), page.click('#pdf')]);
    await wait(4000);
    const png = path.join(OUT, 'assets', 'pdf', 'seisan-C-2020-011.png');
    await page.screenshot({ path: png });
    const title = await page.title();
    RUNS.serve5 = { html: since(at) };
    log('pdf viewer', Date.now() - t0, 'ms', title);
    const pdfBytes = Buffer.from(await (await fetch(`${BASE}/move-outs/2/pdf`)).arrayBuffer());
    fs.writeFileSync(path.join(OUT, 'assets', 'pdf', 'seisan-C-2020-011.pdf'), pdfBytes);
    const spots = await pdfSpots(png);
    const view = { img: 'assets/pdf/seisan-C-2020-011.png', pdf: 'assets/pdf/seisan-C-2020-011.pdf', title, bytes: pdfBytes.length, ...spots };
    fs.writeFileSync(path.join(OUT, 'js', 'pdf-view.js'), `/* Auto-generated by tools/snapshots/sys-rent-settlement/capture.js — the app's PDF in Chrome's PDF viewer (1920×947) and where its parts are */\nwindow.PDF_VIEW = ${JSON.stringify(view, null, 1)};\n`);
    log('pdf spots', JSON.stringify(spots));
  } finally {
    await browser.close();
    await srv.close();
    ST.apply(3, APPDIR);
  }

  const head = '/* Auto-generated by tools/snapshots/sys-rent-settlement/capture.js from the real app (Laravel in php-wasm, project/ at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'js', 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.list, favicon: null, titles: TITLES, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'js', 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  log('done', Object.keys(PAGES).length, 'screens', Object.keys(RUNS).length, 'runs');
}

main().then(() => process.exit(0)).catch((e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(PW.WORK, 'capture-partial.json'), JSON.stringify({ RUNS, TITLES, pages: Object.keys(PAGES) }, null, 1)); } catch (x) { /* ignore */ }
  try { ST.apply(3, APPDIR); } catch (x) { /* ignore */ }
  process.exit(1);
});
