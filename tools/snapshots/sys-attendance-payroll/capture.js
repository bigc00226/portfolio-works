// The real run behind the video 介護事業所の勤怠・給与計算システム (sys-attendance-payroll).
//
//   node tools/snapshots/sys-attendance-payroll/capture.js
//
// The project (project/ — Node.js 22 running TypeScript as is, PostgreSQL in WebAssembly (PGlite)) is copied to a work
// folder outside this repository (WORK_DIR, default C:/Users/Administrator/Documents/movie-work/sys-attendance-payroll;
// its node_modules are installed there) at each stage of the video (stages.js), and the commands the video types are
// run there for real:
//   - their output, colours and all, as the terminal's lines → js/run-log.js (with the payroll CSV the app returned)
//   - the app's pages (npm run dev, node:http) as Chrome loaded them → js/site-snapshot.js (the server's HTML as is)
//   - the source at every stage → js/project-src.js
// The app's "today" is the day of the video (APP_TODAY=2026-11-03). The work folder's path is shown as the video's
// project folder (C:\dev\care-attendance); nothing else in the output is changed. Same pipeline as sys-inventory-order.
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const lib = require('../../lib');
const ST = require('./stages');

const ID = 'sys-attendance-payroll';
const PROJECT = path.join(__dirname, 'project');
const WS = path.resolve(process.env.WORK_DIR || 'C:/Users/Administrator/Documents/movie-work/sys-attendance-payroll');
const OUT = lib.videoDir(ID);
const SHOWN = 'C:\\dev\\care-attendance';
const TODAY = '2026-11-03';
const MONTH = '2026-10';
const PORT = 8080;
const ORIGIN = `http://localhost:${PORT}`;
const ENV = {
  ...process.env, APP_TODAY: TODAY, FORCE_COLOR: '1', NODE_OPTIONS: '--test-reporter=spec',
  GIT_AUTHOR_NAME: 'dev', GIT_AUTHOR_EMAIL: 'dev@example.invalid', GIT_COMMITTER_NAME: 'dev', GIT_COMMITTER_EMAIL: 'dev@example.invalid',
};
delete ENV.NO_COLOR;
delete ENV.PORT;
const SQL_NIGHT = "SELECT to_char(at, 'MM/DD HH24:MI') AS at, kind FROM punches WHERE staff_id = 'K001' AND at >= '2026-10-13 12:00' AND at < '2026-10-14 12:00' ORDER BY at";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ the project */
function readProject() {
  const out = {};
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', 'data', '.git'].includes(e.name)) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else out[path.relative(PROJECT, p).split(path.sep).join('/')] = fs.readFileSync(p, 'utf8');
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
const WSRE = new RegExp(WS.replace(/[.()[\]]/g, '\\$&').replace(/[\\/]/g, '[\\\\/]'), 'gi');
const shown = (s) => s.replace(WSRE, (m) => (m.includes('/') ? SHOWN.replace(/\\/g, '/') : SHOWN));
/** ANSI colours → the terminal's classes (kit.css; .tblu in the video's css); one HTML string per line */
const FG = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tblu', 35: 'tm', 36: 'tc', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tblu', 95: 'tm', 96: 'tc', 97: 'tw2' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** a full-width character takes two cells in a terminal: the video's css gives .w2 the width of two (the tables of npm run sql line up) */
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/gu;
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

  await keep('month-bug', await page.goto(`${ORIGIN}/attendance?month=${MONTH}`, { waitUntil: 'load' }));
  await keep('k001-bug', await click(`a[href="/attendance/K001?month=${MONTH}"]`));
  await wait(1500);
  // the fix: node --watch restarts the server
  const n0 = raw.length;
  writeFiles(ST.atStage(files, 3));
  await until(() => raw.slice(n0).includes(ORIGIN));
  await wait(500);
  await keep('k001', await page.reload({ waitUntil: 'load' }));
  await keep('month', await click(`.crumbs a[href="/attendance?month=${MONTH}"]`));
  await keep('k006', await click(`a[href="/attendance/K006?month=${MONTH}"]`));
  await keep('month-3', await click(`.crumbs a[href="/attendance?month=${MONTH}"]`));
  await keep('k007', await click(`a[href="/attendance/K007?month=${MONTH}"]`));
  await keep('month-2', await click(`.crumbs a[href="/attendance?month=${MONTH}"]`));
  // 給与ソフト用 CSV: the download the button starts (fetched from the page: the same request)
  const csv = await page.evaluate(async (u) => { const r = await fetch(u); return { text: await r.text(), type: r.headers.get('content-type'), disposition: r.headers.get('content-disposition') }; }, `/payroll.csv?month=${MONTH}`);
  await wait(400);
  const devLog = raw;
  await browser.close();
  spawnSync('taskkill', ['/pid', String(dev.pid), '/T', '/F']);
  return { pages, devLog, csv };
}

/* ------------------------------------------------------------------ main */
(async () => {
  await preflight();
  const files = readProject();
  // the project as it was when the video begins: committed once
  writeFiles(ST.atStage(files, 0, true));
  await git('init -q -b main');
  await git('add -A');
  await git('commit -q -m "勤怠・給与計算：DB・打刻・画面・給与ソフト用 CSV の土台"', '2026-10-30T20:10:00+09:00');

  const log = {};
  writeFiles(ST.atStage(files, 0));
  log.dbReset = await show('npm run db:reset');
  log.sqlNight = await show(`npm run sql -- "${SQL_NIGHT}"`, {}, undefined, { wide: true });
  log.worktime0 = await show('node --test test/worktime.test.ts');
  writeFiles(ST.atStage(files, 1));
  log.worktime1 = await show('node --test test/worktime.test.ts');
  log.agreement1 = await show('node --test test/agreement36.test.ts');
  writeFiles(ST.atStage(files, 2));
  log.agreement2 = await show('node --test test/agreement36.test.ts');

  const { pages, devLog, csv } = await app(files);
  const [start, ...restarts] = devLog.split('\x1bc');
  log.dev = { cmd: 'npm run dev', start: ansiLines(start), restart: restarts.map(ansiLines) };
  log.csv = { name: `payroll-${MONTH}.csv`, ...csv };

  log.typecheck = await show('npm run typecheck');
  log.testAll = await show('npm test -- --experimental-test-coverage');
  log.status = await show('git status --short', {}, 'git -c color.status=always status --short'); // the colours git uses in a terminal
  await git('add -A');
  log.commit = await show('git commit -m "時間外・深夜・休日の集計と 36 協定のチェック"', { GIT_AUTHOR_DATE: '2026-11-03T22:06:00+09:00', GIT_COMMITTER_DATE: '2026-11-03T22:06:00+09:00' });
  log.gitLog = await show('git log --oneline', {}, 'git -c color.ui=always log --oneline --decorate'); // as git shows it in a terminal
  log.sqlNight.sql = SQL_NIGHT;

  const head = (what) => `/* ${what} — generated by tools/snapshots/sys-attendance-payroll/capture.js (the real run: see the header there). Do not edit. */\n`;
  const js = (name, body) => { fs.mkdirSync(path.join(OUT, 'js'), { recursive: true }); fs.writeFileSync(path.join(OUT, 'js', name), body); console.log('wrote js/' + name); };
  js('run-log.js', head('The commands of the video, run for real in the project: their output as the terminal shows it') + `window.RUN_LOG = ${JSON.stringify(log, null, 1)};\n`);
  js('site-snapshot.js', head(`The app's pages as Chrome loaded them from the dev server (${ORIGIN}, APP_TODAY=${TODAY})`) + `window.SITE_SNAPSHOT = ${JSON.stringify({ origin: ORIGIN, pages, css: {} })};\n`);
  js('project-src.js', head('The project (tools/snapshots/sys-attendance-payroll/project) at every stage of the video (stages.js)') +
    `(function () {\n  const FILES = ${JSON.stringify(files, null, 1)};\n  const BUGS = ${JSON.stringify(ST.BUGS, null, 1)};\n  const TYPED = ${JSON.stringify(ST.TYPED, null, 1)};\n  ${ST.atStage.toString()}\n  ${ST.typedText.toString()}\n` +
    '  window.PROJECT_SRC = { FILES, BUGS, TYPED, files: (stage, start) => atStage(FILES, stage, start), typed: (i) => typedText(FILES, i) };\n})();\n');
})().catch((e) => { console.error(e); process.exit(1); });
