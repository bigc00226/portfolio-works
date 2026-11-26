// The real run behind the video 配送ルート最適化（時間指定つき）(sys-delivery-route).
//
//   node tools/snapshots/sys-delivery-route/capture.js
//
// The project (project/ — Node.js 22 running TypeScript as is, PostgreSQL in WebAssembly (PGlite)) is copied to a work
// folder outside this repository (WORK_DIR, default C:/Users/Administrator/Documents/movie-work/sys-delivery-route;
// its node_modules are installed there) at each stage of the video (stages.js), and the commands the video types are
// run there for real:
//   - their output, colours and all, as the terminal's lines → js/run-log.js
//   - the app's pages (npm run dev, node:http) as Chrome loaded them → js/site-snapshot.js (the server's HTML as is)
//   - the source at every stage → js/project-src.js
// The app's "today" is the day of the video (APP_TODAY=2026-11-07: the plan is for the next day's evening deliveries).
// The work folder's path is shown as the video's project folder (C:\dev\route-planner); nothing else is changed.
// Same pipeline as sys-inventory-order / sys-attendance-payroll.
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const lib = require('../../lib');
const ST = require('./stages');

const ID = 'sys-delivery-route';
const PROJECT = path.join(__dirname, 'project');
const WS = path.resolve(process.env.WORK_DIR || 'C:/Users/Administrator/Documents/movie-work/sys-delivery-route');
const OUT = lib.videoDir(ID);
const SHOWN = 'C:\\dev\\route-planner';
const TODAY = '2026-11-07';
const DAY = '2026-11-08';
const PORT = 4630;
const ORIGIN = `http://localhost:${PORT}`;
const ENV = {
  ...process.env, APP_TODAY: TODAY, FORCE_COLOR: '1', NODE_OPTIONS: '--test-reporter=spec',
  GIT_AUTHOR_NAME: 'dev', GIT_AUTHOR_EMAIL: 'dev@example.invalid', GIT_COMMITTER_NAME: 'dev', GIT_COMMITTER_EMAIL: 'dev@example.invalid',
};
delete ENV.NO_COLOR;
delete ENV.PORT;
const SQL_WINDOWS = `SELECT to_char(window_from, 'HH24:MI') || '-' || to_char(window_to, 'HH24:MI') AS time_window, count(*) AS orders, sum(containers) AS containers FROM orders WHERE day = '${DAY}' GROUP BY 1 ORDER BY 1`;
const SQL_AREAS = `SELECT area, count(*) AS orders, sum(containers) AS containers FROM orders WHERE day = '${DAY}' GROUP BY 1 ORDER BY 2 DESC, 1`;
const SQL_ROADS = "SELECT kind, oneway, count(*) AS roads, round(sum(length) / 1000) AS km FROM roads GROUP BY 1, 2 ORDER BY 1, 2";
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
/** writes the files that differ (an unchanged file keeps its time: node --watch only restarts on a real change); removes
 *  the project's files a stage does not have yet */
function writeFiles(files) {
  for (const p of Object.keys(readProject())) if (!(p in files)) fs.rmSync(path.join(WS, p), { force: true });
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
/** a full-width character takes two cells in a terminal: the video's css gives .w2 the width of two (the tables line up) */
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

  await keep('manual', await page.goto(`${ORIGIN}/plan?day=${DAY}&mode=manual`, { waitUntil: 'load' }));
  await keep('auto-bug', await click(`.seg a[href="/plan?day=${DAY}"]`));
  await keep('v1-bug', await click(`a.veh[data-v="v1"]`));
  await wait(1500);
  // the fix: node --watch restarts the server
  const n0 = raw.length;
  writeFiles(ST.atStage(files, 3));
  await until(() => raw.slice(n0).includes(ORIGIN));
  await wait(500);
  await keep('v1', await page.reload({ waitUntil: 'load' }));
  await keep('auto', await click(`.crumbs a`));
  await keep('v3', await click(`a.veh[data-v="v3"]`));
  await keep('auto-2', await click(`.crumbs a`));
  await keep('manual-2', await click(`.seg a[href="/plan?day=${DAY}&mode=manual"]`));
  await wait(400);
  const devLog = raw;
  await browser.close();
  spawnSync('taskkill', ['/pid', String(dev.pid), '/T', '/F']);
  return { pages, devLog };
}

/* ------------------------------------------------------------------ main */
(async () => {
  await preflight();
  const files = readProject();
  // the project as it was when the video begins: committed once
  writeFiles(ST.atStage(files, 0, true));
  await git('init -q -b main');
  await git('add -A');
  await git('commit -q -m "配車計画：DB・道路網と注文のデータ・挿入法・画面の土台"', '2026-11-05T21:40:00+09:00');

  const log = {};
  writeFiles(ST.atStage(files, 0));
  log.dbReset = await show('npm run db:reset');
  log.sqlRoads = await show(`npm run sql -- "${SQL_ROADS}"`, {}, undefined, { wide: true });
  log.sqlWindows = await show(`npm run sql -- "${SQL_WINDOWS}"`, {}, undefined, { wide: true });
  log.sqlAreas = await show(`npm run sql -- "${SQL_AREAS}"`, {}, undefined, { wide: true });
  log.graph0 = await show('node --test test/graph.test.ts');
  log.schedule0 = await show('node --test test/schedule.test.ts');
  writeFiles(ST.atStage(files, 1));
  log.schedule1 = await show('node --test test/schedule.test.ts');
  log.plan1 = await show('npm run plan', {}, undefined, { wide: true });
  writeFiles(ST.atStage(files, 2));
  log.improve2 = await show('node --test test/improve.test.ts');
  log.plan2 = await show('npm run plan', {}, undefined, { wide: true });

  const { pages, devLog } = await app(files);
  const [start, ...restarts] = devLog.split('\x1bc');
  log.dev = { cmd: 'npm run dev', start: ansiLines(start), restart: restarts.map((r) => ansiLines(r)) };

  log.graph3 = await show('node --test test/graph.test.ts');
  log.plan3 = await show('npm run plan', {}, undefined, { wide: true });
  log.typecheck = await show('npm run typecheck');
  log.testAll = await show('npm test');
  log.status = await show('git status --short', {}, 'git -c color.status=always status --short'); // the colours git uses in a terminal
  await git('add -A');
  log.commit = await show('git commit -m "時間指定の時刻表・2-opt と移動の改善・一方通行"', { GIT_AUTHOR_DATE: '2026-11-07T21:26:00+09:00', GIT_COMMITTER_DATE: '2026-11-07T21:26:00+09:00' });
  log.gitLog = await show('git log --oneline', {}, 'git -c color.ui=always log --oneline --decorate'); // as git shows it in a terminal
  log.sqlRoads.sql = SQL_ROADS;
  log.sqlWindows.sql = SQL_WINDOWS;
  log.sqlAreas.sql = SQL_AREAS;

  const head = (what) => `/* ${what} — generated by tools/snapshots/sys-delivery-route/capture.js (the real run: see the header there). Do not edit. */\n`;
  const js = (name, body) => { fs.mkdirSync(path.join(OUT, 'js'), { recursive: true }); fs.writeFileSync(path.join(OUT, 'js', name), body); console.log('wrote js/' + name); };
  js('run-log.js', head('The commands of the video, run for real in the project: their output as the terminal shows it') + `window.RUN_LOG = ${JSON.stringify(log, null, 1)};\n`);
  js('site-snapshot.js', head(`The app's pages as Chrome loaded them from the dev server (${ORIGIN}, APP_TODAY=${TODAY})`) + `window.SITE_SNAPSHOT = ${JSON.stringify({ origin: ORIGIN, pages, css: {} })};\n`);
  js('project-src.js', head('The project (tools/snapshots/sys-delivery-route/project) at every stage of the video (stages.js)') +
    `(function () {\n  const FILES = ${JSON.stringify(files, null, 1)};\n  const BUGS = ${JSON.stringify(ST.BUGS, null, 1)};\n  const TYPED = ${JSON.stringify(ST.TYPED, null, 1)};\n  ${ST.atStage.toString()}\n  ${ST.typedText.toString()}\n` +
    '  window.PROJECT_SRC = { FILES, BUGS, TYPED, files: (stage, start) => atStage(FILES, stage, start), typed: (i) => typedText(FILES, i) };\n})();\n');
})().catch((e) => { console.error(e); process.exit(1); });
