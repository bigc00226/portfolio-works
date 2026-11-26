// The real run behind the video 食品卸の在庫・発注管理システム (sys-inventory-order).
//
//   node tools/snapshots/sys-inventory-order/capture.js        (then: node tools/webp.js sys-inventory-order)
//
// The project (project/ — Node.js 22 running TypeScript as is, PostgreSQL in WebAssembly (PGlite), pdf-lib) is copied
// to a work folder outside this repository (WORK_DIR, default C:/Users/Administrator/Documents/movie-work/
// sys-inventory-order; its node_modules are installed there) at each stage of the video (stages.js), and the commands
// the video types are run there for real:
//   - their output, colours and all, as the terminal's lines → js/run-log.js
//   - the app's pages (npm run dev, node:http) as Chrome loaded them → js/site-snapshot.js (the server's HTML as is)
//   - the purchase order PDF the app makes → assets/pdf/*.pdf, and Chrome's PDF viewer showing it (1920×947)
//     → assets/pdf/*.png (→ .webp) with where its parts are on screen → js/po-pdf.js
//   - the source at every stage → js/project-src.js
// The app's "today" is the day of the video (APP_TODAY=2026-11-01). The work folder's path is shown as the video's
// project folder (C:\dev\stock-order); nothing else in the output is changed.
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const sharp = require('sharp');
const lib = require('../../lib');
const ST = require('./stages');

const ID = 'sys-inventory-order';
const PROJECT = path.join(__dirname, 'project');
const WS = path.resolve(process.env.WORK_DIR || 'C:/Users/Administrator/Documents/movie-work/sys-inventory-order');
const OUT = lib.videoDir(ID);
const SHOWN = 'C:\\dev\\stock-order';
const TODAY = '2026-11-01';
const PORT = 8080;
const ORIGIN = `http://localhost:${PORT}`;
const PO = 'PO-20261101-002';
const ENV = {
  ...process.env, APP_TODAY: TODAY, FORCE_COLOR: '1', NODE_OPTIONS: '--test-reporter=spec',
  GIT_AUTHOR_NAME: 'dev', GIT_AUTHOR_EMAIL: 'dev@example.invalid', GIT_COMMITTER_NAME: 'dev', GIT_COMMITTER_EMAIL: 'dev@example.invalid',
};
delete ENV.NO_COLOR;
delete ENV.PORT;
const SQL_ITEMS = 'SELECT sku, name, unit, case_qty, case_cost, min_remain_days FROM items ORDER BY supplier_id, sku';
const SQL_DAILY = "SELECT ship_date, sum(qty)::int AS qty FROM shipments WHERE sku = 'M-1101' AND ship_date >= '2026-10-19' GROUP BY ship_date ORDER BY ship_date";
const SQL_LOTS = "SELECT lot_no, sku, qty, best_before FROM lots WHERE sku = 'M-1101' ORDER BY best_before";
const FONTS = ['BIZUDPGothic-Regular.ttf', 'BIZUDPGothic-Bold.ttf', 'OFL.txt'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ the project */
function readProject() {
  const out = {};
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', 'data', '.git'].includes(e.name)) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else out[path.relative(PROJECT, p).replace(/\\/g, '/')] = fs.readFileSync(p, 'utf8');
    }
  };
  walk(PROJECT);
  return out;
}
/** writes the files that differ (an unchanged file keeps its time: node --watch only restarts on a real change) */
function writeFiles(files) {
  for (const [p, text] of Object.entries(files)) {
    const f = path.join(WS, p);
    if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === text) continue;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, text);
  }
}
async function preflight() {
  fs.mkdirSync(path.join(WS, 'assets', 'fonts'), { recursive: true });
  for (const f of FONTS) {
    const p = path.join(WS, 'assets', 'fonts', f);
    if (fs.existsSync(p)) continue;
    const res = await fetch(`https://github.com/google/fonts/raw/main/ofl/bizudpgothic/${f}`);
    if (!res.ok) throw new Error(`font ${f}: ${res.status}`);
    fs.writeFileSync(p, Buffer.from(await res.arrayBuffer()));
  }
  const busy = spawnSync('netstat', ['-ano'], { encoding: 'utf8' }).stdout.split('\n').some((l) => /LISTENING/.test(l) && new RegExp(`:${PORT}\\s`).test(l));
  if (busy) throw new Error(`port ${PORT} is in use`);
  for (const d of ['src', 'test', 'scripts', 'db', 'docs', 'data', '.git']) fs.rmSync(path.join(WS, d), { recursive: true, force: true });
  writeFiles(readProject());
  if (!fs.existsSync(path.join(WS, 'node_modules', '@electric-sql', 'pglite'))) await sh('npm install');
}

/* ------------------------------------------------------------------ commands */
function sh(cmd, env = {}) {
  return new Promise((resolve) => {
    const p = spawn(cmd, { cwd: WS, shell: true, env: { ...ENV, ...env } });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => resolve({ out, code }));
  });
}
const shown = (s) => s.replace(new RegExp(WS.replace(/[\\/]/g, '[\\\\/]').replace(/[.()]/g, '\\$&'), 'gi'), (m) => (m.includes('/') ? SHOWN.replace(/\\/g, '/') : SHOWN));
/** ANSI colours → the terminal's classes (kit.css; .tblu in the video's css); one HTML string per line */
const FG = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tblu', 35: 'tm', 36: 'tc', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tblu', 95: 'tm', 96: 'tc', 97: 'tw2' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** a full-width character takes two cells in a terminal: the video's css gives .w2 the width of two (the tables of npm run sql line up) */
const WIDE = /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/gu;
function ansiLines(text, o = {}) {
  const st = { fg: '', bold: false, dim: false };
  const lines = [];
  for (const raw of shown(text).replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')) {
    let html = '', last = 0, m;
    const re = /\x1b\[([\d;]*)m/g;
    const put = (t) => {
      t = t.replace(/\x1b\[[\d;?]*[A-Za-z]/g, '');
      if (!t) return;
      const cls = [st.fg, st.bold && 'tb', st.dim && 'tdim'].filter(Boolean).join(' ');
      const h = o.wide ? esc(t).replace(WIDE, (c) => `<span class="w2">${c}</span>`) : esc(t);
      html += cls ? `<span class="${cls}">${h}</span>` : h;
    };
    while ((m = re.exec(raw))) {
      put(raw.slice(last, m.index));
      for (const c of (m[1] || '0').split(';').map(Number)) {
        if (c === 0) Object.assign(st, { fg: '', bold: false, dim: false });
        else if (c === 1) st.bold = true;
        else if (c === 2) st.dim = true;
        else if (c === 22) Object.assign(st, { bold: false, dim: false });
        else if (c === 39) st.fg = '';
        else if (FG[c]) st.fg = FG[c];
      }
      last = re.lastIndex;
    }
    put(raw.slice(last));
    lines.push(html || ' ');
  }
  return lines;
}
async function show(cmd, env, run = cmd, o = {}) {
  const { out, code } = await sh(run, env);
  console.log(`$ ${cmd}  → exit ${code}`);
  return { cmd, code, lines: ansiLines(out, o) };
}
const git = (args, date) => sh(`git ${args}`, date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {});

/* ------------------------------------------------------------------ the app in Chrome */
async function until(fn, ms = 30000) {
  const t0 = Date.now();
  while (!fn()) { if (Date.now() - t0 > ms) throw new Error('timed out'); await wait(100); }
}
/** the white page in the PDF viewer (right of the thumbnail sidebar) */
async function pageRect(png) {
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  const white = (x, y) => { const i = (y * info.width + x) * info.channels; return data[i] > 250 && data[i + 1] > 250 && data[i + 2] > 250; };
  const y = Math.round(info.height * 0.6);
  let x0 = -1, x1 = -1;
  for (let x = 320; x < info.width; x++) if (white(x, y)) { if (x0 < 0) x0 = x; x1 = x; }
  const xm = x0 + 8;
  let y0 = y; while (y0 > 0 && white(xm, y0 - 1)) y0--;
  return { x: x0, y: y0, w: x1 - x0 + 1 };
}
async function app(files) {
  const dev = spawn('npm run dev', { cwd: WS, shell: true, env: { ...ENV, PORT: String(PORT) } });
  let raw = '';
  dev.stdout.on('data', (d) => { raw += d; });
  dev.stderr.on('data', (d) => { raw += d; });
  await until(() => raw.includes(ORIGIN));
  const browser = await lib.launch(['--lang=ja-JP']);
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 947 });
  const pages = {};
  const keep = async (key, res) => { pages[key] = { pc: await res.text() }; console.log('page', key, res.url()); };
  const click = async (sel) => (await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click(sel)]))[0];

  await keep('stock', await page.goto(`${ORIGIN}/stock`, { waitUntil: 'load' }));
  await keep('reorder-bug', await page.goto(`${ORIGIN}/reorder`, { waitUntil: 'load' }));
  await wait(1500);
  // the fix: node --watch restarts the server
  const n0 = raw.length;
  writeFiles(ST.atStage(files, 3));
  await until(() => raw.slice(n0).includes(ORIGIN));
  await wait(500);
  await keep('reorder', await page.reload({ waitUntil: 'load' }));
  await keep('po-list', await click('form button[type="submit"]'));
  await keep('po-detail-001', await click('a[href="/purchase-orders/PO-20261101-001"]'));
  await keep('po-list-plain', await click('nav a[href="/purchase-orders"]'));
  await keep('po-detail', await click(`a[href="/purchase-orders/${PO}"]`));
  // the PDF in Chrome's viewer
  const dir = path.join(OUT, 'assets', 'pdf');
  fs.mkdirSync(dir, { recursive: true });
  await Promise.all([page.waitForNavigation({ timeout: 15000 }).catch(() => {}), page.click(`a[href="/purchase-orders/${PO}.pdf"]`)]);
  await wait(3500);
  const png = path.join(dir, `${PO}.png`);
  await page.screenshot({ path: png });
  const title = await page.title();
  await keep('reorder-after', await page.goto(`${ORIGIN}/reorder`, { waitUntil: 'load' }));
  await wait(300);
  const devLog = raw;
  // the PDF file itself (after the log is taken: this request is not one of the video's)
  fs.writeFileSync(path.join(dir, `${PO}.pdf`), Buffer.from(await (await fetch(`${ORIGIN}/purchase-orders/${PO}.pdf`)).arrayBuffer()));
  await browser.close();
  spawnSync('taskkill', ['/pid', String(dev.pid), '/T', '/F']);
  return { pages, devLog, png, title };
}

/** where the parts of the purchase order are (pt from the top left, as src/pdf.ts draws them) */
function pdfSpots(lines) {
  const L = 48, R = 547, bottom = 316 + 20 + lines * 22;
  const note = bottom + 22 + 3 * 18 + 26;
  return {
    title: [L, 38, 110, 30], supplier: [L, 96, 262, 28], sum: [L, 202, 250, 34], arrival: [L, 247, 240, 16],
    table: [L, 316, R - L, 20 + lines * 22], totals: [R - 222, bottom + 8, 222, 3 * 18 + 6], tax: [R - 222, bottom + 27, 222, 18], note: [L, note - 12, R - L, 64],
  };
}

/* ------------------------------------------------------------------ main */
(async () => {
  await preflight();
  const files = readProject();
  // the project as it was when the video begins: committed once
  writeFiles(ST.atStage(files, 0, true));
  await git('init -q -b main');
  await git('add -A');
  await git('commit -q -m "在庫・発注管理：DB・画面・発注書 PDF の土台"', '2026-10-30T19:12:00+09:00');

  const log = {};
  writeFiles(ST.atStage(files, 0));
  log.dbReset = await show('npm run db:reset');
  const sql = (q) => show(`npm run sql -- "${q}"`, {}, undefined, { wide: true });
  log.sqlItems = await sql(SQL_ITEMS);
  log.sqlDaily = await sql(SQL_DAILY);
  log.sqlLots = await sql(SQL_LOTS);
  log.reorder0 = await show('node --test test/reorder.test.ts');
  writeFiles(ST.atStage(files, 1));
  log.reorder1 = await show('node --test test/reorder.test.ts');
  log.allocate1 = await show('node --test test/allocate.test.ts');
  writeFiles(ST.atStage(files, 2));
  log.allocate2 = await show('node --test test/allocate.test.ts');

  const { pages, devLog, png, title } = await app(files);
  const [start, ...restarts] = devLog.split('\x1bc');
  log.dev = { cmd: 'npm run dev', start: ansiLines(start), restart: restarts.map(ansiLines) };

  log.typecheck = await show('npm run typecheck');
  log.testAll = await show('npm test -- --experimental-test-coverage');
  log.status = await show('git status --short', {}, 'git -c color.status=always status --short'); // the colours git uses in a terminal
  await git('add -A');
  log.commit = await show('git commit -m "発注点と FEFO の引当・発注数をケース単位に"', { GIT_AUTHOR_DATE: '2026-11-01T20:32:00+09:00', GIT_COMMITTER_DATE: '2026-11-01T20:32:00+09:00' });
  log.gitLog = await show('git log --oneline', {}, 'git -c color.ui=always log --oneline --decorate'); // as git shows it in a terminal
  log.sqlLots.sql = SQL_LOTS;

  // the PDF viewer: where the page and its parts are on screen
  const pr = await pageRect(png);
  const k = pr.w / 595.28;
  const lines = (pages['po-detail'].pc.match(/<td class="n">\d+ ケース<\/td>/g) || []).length;
  const spots = Object.fromEntries(Object.entries(pdfSpots(lines)).map(([s, [x, y, w, h]]) => [s, [pr.x + x * k, pr.y + y * k, w * k, h * k].map((n) => Math.round(n))]));
  const pdf = { no: PO, title, img: `assets/pdf/${PO}.png`, pdf: `assets/pdf/${PO}.pdf`, page: [pr.x, pr.y, pr.w], zoom: +k.toFixed(4), spots };
  console.log('pdf viewer: page at', pr, 'zoom', k.toFixed(3), 'title', title);

  const head = (what) => `/* ${what} — generated by tools/snapshots/sys-inventory-order/capture.js (the real run: see the header there). Do not edit. */\n`;
  const js = (name, body) => { fs.mkdirSync(path.join(OUT, 'js'), { recursive: true }); fs.writeFileSync(path.join(OUT, 'js', name), body); console.log('wrote js/' + name); };
  js('run-log.js', head('The commands of the video, run for real in the project: their output as the terminal shows it') + `window.RUN_LOG = ${JSON.stringify(log, null, 1)};\n`);
  js('site-snapshot.js', head(`The app's pages as Chrome loaded them from the dev server (${ORIGIN}, APP_TODAY=${TODAY})`) + `window.SITE_SNAPSHOT = ${JSON.stringify({ origin: ORIGIN, pages, css: {} })};\n`);
  js('po-pdf.js', head("The purchase order PDF the app made, and Chrome's PDF viewer showing it (1920×947)") + `window.PO_PDF = ${JSON.stringify(pdf, null, 1)};\n`);
  js('project-src.js', head('The project (tools/snapshots/sys-inventory-order/project) at every stage of the video (stages.js)') +
    `(function () {\n  const FILES = ${JSON.stringify(files, null, 1)};\n  const BUGS = ${JSON.stringify(ST.BUGS, null, 1)};\n  const TYPED = ${JSON.stringify(ST.TYPED, null, 1)};\n  ${ST.atStage.toString()}\n  ${ST.typedText.toString()}\n` +
    '  window.PROJECT_SRC = { FILES, BUGS, TYPED, files: (stage, start) => atStage(FILES, stage, start), typed: (i) => typedText(FILES, i) };\n})();\n');
})().catch((e) => { console.error(e); process.exit(1); });
