// The real run behind the video 工場設備の IoT モニタリング（異常検知）(sys-iot-monitor).
//
//   node tools/snapshots/sys-iot-monitor/capture.js
//
// The project (project/ — Node.js 22 running TypeScript as is, an MQTT broker in JavaScript (aedes), PostgreSQL in
// WebAssembly (PGlite), WebSocket (ws)) is copied to a work folder outside this repository (WORK_DIR, default
// C:/Users/Administrator/Documents/movie-work/sys-iot-monitor; its node_modules are installed there) at each stage of
// the video (stages.js), and what the video shows is run there for real:
//   - the dev server (MQTT broker + screens) and the sensor simulator: their output, colours and all → js/run-log.js
//     (the simulator's values are made up; they go through the real broker, database and detector)
//   - the dashboard as Chrome showed it while the simulator ran (the DOM the page's own WebSocket script updated, taken
//     at given simulated times, scripts removed) and the machine pages → js/site-snapshot.js
//   - the source at every stage → js/project-src.js
// The work folder's path is shown as the video's project folder (C:\dev\plant-monitor); nothing else is changed.
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const lib = require('../../lib');
const ST = require('./stages');

const ID = 'sys-iot-monitor';
const PROJECT = path.join(__dirname, 'project');
const WS = path.resolve(process.env.WORK_DIR || 'C:/Users/Administrator/Documents/movie-work/sys-iot-monitor');
const OUT = lib.videoDir(ID);
const SHOWN = 'C:\\dev\\plant-monitor';
const PORT = 4630, MQTT_PORT = 4631;
const ORIGIN = `http://localhost:${PORT}`;
const ENV = {
  ...process.env, FORCE_COLOR: '1', NODE_OPTIONS: '--test-reporter=spec',
  GIT_AUTHOR_NAME: 'dev', GIT_AUTHOR_EMAIL: 'dev@example.invalid', GIT_COMMITTER_NAME: 'dev', GIT_COMMITTER_EMAIL: 'dev@example.invalid',
};
delete ENV.NO_COLOR;
delete ENV.PORT;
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
  const listening = spawnSync('netstat', ['-ano'], { encoding: 'utf8' }).stdout.split('\n').filter((l) => /LISTENING/.test(l));
  for (const p of [PORT, MQTT_PORT]) if (listening.some((l) => new RegExp(`:${p}\\s`).test(l))) throw new Error(`port ${p} is in use`);
  for (const d of ['src', 'test', 'scripts', 'db', 'docs', 'data', '.git']) fs.rmSync(path.join(WS, d), { recursive: true, force: true });
  writeFiles(readProject());
  if (!fs.existsSync(path.join(WS, 'node_modules', 'aedes'))) await sh('npm install');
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
function ansiLines(text) {
  const st = { fg: '', bold: false, dim: false };
  const lines = [];
  for (const raw of shown(text).replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')) {
    let html = '', last = 0, m;
    const re = /\x1b\[([\d;]*)m/g;
    const put = (t) => {
      t = t.replace(/\x1b\[[\d;?]*[A-Za-z]/g, '');
      if (!t) return;
      const cls = [st.fg, st.bold && 'tb', st.dim && 'tdim'].filter(Boolean).join(' ');
      html += cls ? `<span class="${cls}">${esc(t)}</span>` : esc(t);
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
async function show(cmd, env, run = cmd) {
  const { out, code } = await sh(run, env);
  console.log(`$ ${cmd}  → exit ${code}`);
  return { cmd, code, lines: ansiLines(out) };
}
const git = (args, date) => sh(`git ${args}`, date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {});
async function until(fn, ms = 60000) {
  const t0 = Date.now();
  while (!(await fn())) { if (Date.now() - t0 > ms) throw new Error('timed out'); await wait(100); }
}
/** the simulator: runs to the end, or is stopped (Ctrl+C) once its output shows `stopAt` */
function simulate(stopAt) {
  return new Promise((resolve) => {
    const p = spawn('npm run simulate', { cwd: WS, shell: true, env: ENV });
    let out = '', done = false;
    const finish = (code) => { if (done) return; done = true; console.log(`$ npm run simulate  → ${stopAt ? 'stopped' : 'exit ' + code}`); resolve({ cmd: 'npm run simulate', lines: ansiLines(out) }); };
    const on = (d) => {
      out += d;
      if (stopAt && out.includes(stopAt)) { spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F']); finish('stopped'); }
    };
    p.stdout.on('data', on);
    p.stderr.on('data', on);
    p.on('close', finish);
  });
}

/* ------------------------------------------------------------------ main */
(async () => {
  await preflight();
  const files = readProject();
  // the project as it was when the video begins: committed once
  writeFiles(ST.atStage(files, 0, true));
  await git('init -q -b main');
  await git('add -A');
  await git('commit -q -m "設備モニタリング：MQTT ブローカー・保存・画面の土台"', '2026-11-10T21:10:00+09:00');

  const log = {};
  writeFiles(ST.atStage(files, 0));
  log.test0 = await show('node --test test/ingest.test.ts test/detect.test.ts');

  // the dev server (MQTT broker + screens), and Chrome
  const dev = spawn('npm run dev', { cwd: WS, shell: true, env: ENV });
  let raw = '';
  dev.stdout.on('data', (d) => { raw += d; });
  dev.stderr.on('data', (d) => { raw += d; });
  await until(() => raw.includes(ORIGIN) && raw.includes(`mqtt://localhost:${MQTT_PORT}`));
  const browser = await lib.launch(['--lang=ja-JP']);
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 947 });
  const pages = {};
  const keep = async (key) => {
    const html = await page.evaluate(() => '<!doctype html>\n' + document.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g, ''));
    pages[key] = { pc: html };
    console.log('page', key, await page.$eval('#clock', (e) => e.textContent).catch(() => ''));
  };
  /** waits until the dashboard's clock (simulated time) reaches hh:mm:ss */
  const at = async (hms, key) => {
    await until(() => page.$eval('#clock', (e) => e.textContent).then((t) => t >= hms).catch(() => false), 120000);
    await wait(300);
    await keep(key);
  };
  const restart = async (stage) => {
    const n0 = raw.length;
    writeFiles(ST.atStage(files, stage));
    await until(() => raw.slice(n0).includes(ORIGIN));
    await wait(800);
  };

  // 1. the first run: alerts on and off every 20 seconds (stopped with Ctrl+C)
  log.sim0 = await simulate('18:20  送信');
  await wait(1500);
  // fix 1: hysteresis + cooldown (node --watch restarts the server)
  await restart(1);
  log.test1 = await show('node --test test/detect.test.ts');
  // 2. the second run, with the dashboard open
  await page.goto(ORIGIN + '/', { waitUntil: 'load' });
  await keep('dash-0');
  const run1 = simulate();
  await at('17:25:00', 's1-a');
  await at('17:44:00', 's1-b');
  await at('18:12:00', 's1-c');
  await at('18:36:00', 's1-d');
  await at('18:59:00', 's1-e');
  log.sim1 = await run1;
  await wait(1500);
  await keep('s1-end');
  // fix 2: slow changes (the page's WebSocket closes with the restart: reloaded)
  await restart(2);
  log.test2 = await show('node --test test/detect.test.ts');
  await page.reload({ waitUntil: 'load' });
  const run2 = simulate();
  await at('17:44:00', 's2-a');
  await at('18:12:00', 's2-b');
  await at('18:59:00', 's2-c');
  log.sim2 = await run2;
  await wait(1500);
  await keep('s2-end');
  // the machine page: the chart of 1-minute averages
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('.card[data-m="M05"] header a')]);
  await keep('m05-avg');
  // fix 3: the min–max band
  await restart(3);
  await page.reload({ waitUntil: 'load' });
  await keep('m05');
  await page.goto(ORIGIN + '/machine/M03', { waitUntil: 'load' });
  await keep('m03');
  await wait(400);
  const devLog = raw;
  await browser.close();
  spawnSync('taskkill', ['/pid', String(dev.pid), '/T', '/F']);
  const [start, ...restarts] = devLog.split('\x1bc');
  log.dev = { cmd: 'npm run dev', start: ansiLines(start), restart: restarts.map((r) => ansiLines(r)) };

  // 3. finish
  log.typecheck = await show('npm run typecheck');
  log.testAll = await show('npm test');
  log.status = await show('git status --short', {}, 'git -c color.status=always status --short');
  await git('add -A');
  log.commit = await show('git commit -m "異常検知：ヒステリシス・クールダウン・ゆっくりした変化、グラフに最小〜最大"', { GIT_AUTHOR_DATE: '2026-11-12T21:41:00+09:00', GIT_COMMITTER_DATE: '2026-11-12T21:41:00+09:00' });
  log.gitLog = await show('git log --oneline', {}, 'git -c color.ui=always log --oneline --decorate');

  const head = (what) => `/* ${what} — generated by tools/snapshots/sys-iot-monitor/capture.js (the real run: see the header there). Do not edit. */\n`;
  const js = (name, body) => { fs.mkdirSync(path.join(OUT, 'js'), { recursive: true }); fs.writeFileSync(path.join(OUT, 'js', name), body); console.log('wrote js/' + name); };
  js('run-log.js', head('The commands of the video, run for real in the project: their output as the terminal shows it') + `window.RUN_LOG = ${JSON.stringify(log, null, 1)};\n`);
  js('site-snapshot.js', head(`The app's pages as Chrome showed them (${ORIGIN}; the dashboard while the simulator ran, scripts removed)`) + `window.SITE_SNAPSHOT = ${JSON.stringify({ origin: ORIGIN, pages, css: {} })};\n`);
  js('project-src.js', head('The project (tools/snapshots/sys-iot-monitor/project) at every stage of the video (stages.js)') +
    `(function () {\n  const FILES = ${JSON.stringify(files, null, 1)};\n  const BUGS = ${JSON.stringify(ST.BUGS, null, 1)};\n  const TYPED = ${JSON.stringify(ST.TYPED, null, 1)};\n  ${ST.atStage.toString()}\n  ${ST.typedText.toString()}\n` +
    '  window.PROJECT_SRC = { FILES, BUGS, TYPED, files: (stage, start) => atStage(FILES, stage, start), typed: (i) => typedText(FILES, i) };\n})();\n');
})().catch((e) => { console.error(e); process.exit(1); });
