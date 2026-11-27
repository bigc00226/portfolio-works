/*
 * The REAL runs of the sys-edi-batch video (a self-developed demo project with fictional data): the Spring Boot 4.2 /
 * Spring Batch 6.1 project in project/ (PostgreSQL = PGlite served by pglite-server; the tests start their own in-memory
 * pglite-server), run in a working folder at each stage of the video (stages.js). Every command's terminal output and
 * every screen of the admin app in the video comes from these runs.
 *
 *   node tools/snapshots/sys-edi-batch/capture.js [working folder]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/sys-edi-batch/edi-batch) holds node_modules
 * for pglite-server; Maven's repository and the wrapper's Maven are in movie-work/toolchains (JDK 21, MAVEN_USER_HOME).
 * Ports: 4720 (admin app), 4721 (development database), 4722–4729 (the tests' database).
 *
 * Times: the runs happen now, the video is on 2026-11-05 07:00–09:30. Each recorded run gets the video's time of its
 * command: the times printed in its output (log lines, Maven's "Finished at", the run.at job parameter) and the times
 * Spring Batch stored for its job executions (BATCH_JOB_EXECUTION / BATCH_STEP_EXECUTION, shown by the admin app) are
 * moved by the same amount, so durations and order stay as they ran. The working folder is shown as C:\dev\edi-batch.
 *
 * Writes public/videos/sys-edi-batch/js/runs.js (window.RUNS) and js/site-snapshot.js (window.SITE_SNAPSHOT).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const { Client } = require('C:/Users/Administrator/Documents/movie-work/sys-edi-batch/capture-tools/node_modules/pg');
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/sys-edi-batch/edi-batch');
const OUT = path.join(ROOT, 'public/videos/sys-edi-batch/js');
const BASE = 'http://localhost:4720';
const SHOWN = 'C:\\dev\\edi-batch';
const DAY = '2026-11-05';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const TW = 'C:\\Users\\Administrator\\Documents\\movie-work\\toolchains';
const ENV = (() => {
  const e = { ...process.env };
  const pk = Object.keys(e).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
  e[pk] = `${TW}\\jdk-21\\bin;${TW}\\maven\\bin;${e[pk]}`;
  Object.assign(e, {
    JAVA_HOME: `${TW}\\jdk-21`, MAVEN_HOME: `${TW}\\maven`, MAVEN_USER_HOME: `${TW}\\m2`,
    MAVEN_ARGS: `-Dmaven.repo.local=${TW}\\m2\\repository -Dstyle.color=always`, MAVEN_OPTS: '-Xmx512m',
    SPRING_OUTPUT_ANSI_ENABLED: 'ALWAYS', FORCE_COLOR: '1',
  });
  delete e.NO_COLOR;
  return e;
})();
const JAVA = ['-Xmx384m', '-Dstdout.encoding=UTF-8', '-Dstderr.encoding=UTF-8', '-jar', 'target/edi-batch.jar'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);

/* ------------------------------------------------------------------ the video's clock */
/** ms since the epoch of the video's time hh:mm(:ss) on DAY (JST) */
const at = (hhmmss) => Date.parse(`${DAY}T${hhmmss.length === 5 ? hhmmss + ':00' : hhmmss}+09:00`);
const pad = (n, w = 2) => String(n).padStart(w, '0');
/** the output of a run moved by `delta` ms: HH:mm:ss.SSS log times, Maven's "Finished at", the run.at parameter */
function shift(raw, delta) {
  const tod = (h, m, s, ms) => {
    let t = ((+h * 60 + +m) * 60 + +s) * 1000 + +ms + delta;
    t = ((t % 86400000) + 86400000) % 86400000;
    return `${pad(Math.floor(t / 3600000))}:${pad(Math.floor(t / 60000) % 60)}:${pad(Math.floor(t / 1000) % 60)}.${pad(t % 1000, 3)}`;
  };
  return raw
    .replace(/(?<!\d)(\d{2}):(\d{2}):(\d{2})\.(\d{3})(?!\d)/g, (m, h, mi, s, ms) => tod(h, mi, s, ms)) // (after an ANSI colour code too)
    .replace(/(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(\+09:00)/g, (m, d, t, z) => {
      const v = new Date(Date.parse(`${d}T${t}${z}`) + delta + 9 * 3600000).toISOString();
      return `${v.slice(0, 10)}T${v.slice(11, 19)}${z}`;
    })
    .replace(/(name='run\.at', value=)(\d{13})/g, (m, a, v) => a + (Number(v) + delta));
}

/* ------------------------------------------------------------------ terminal output → HTML */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = (() => {
  const w = WORK.replace(/\//g, '\\');
  const pairs = [
    [w, SHOWN], [w.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')],
    [`${TW}\\m2\\repository`, 'C:\\Users\\dev\\.m2\\repository'], [`${TW}\\jdk-21`, 'C:\\Program Files\\Eclipse Adoptium\\jdk-21'],
    ['C:\\Users\\Administrator', 'C:\\Users\\dev'], ['C:\\Users\\ADMINI~1', 'C:\\Users\\dev'], ['C:/Users/Administrator', 'C:/Users/dev'],
  ];
  return pairs.map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
})();
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, to), s);
const CLS = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tbl', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tbl', 95: 'tm', 96: 'tc', 97: 'tw2' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function toHtml(raw) {
  const text = shownPaths(raw).replace(/\r+\n/g, '\n').replace(/\x1b\][^\x07]*\x07/g, '');
  let bold = false, faint = false, fg = null;
  const lines = [''];
  const cls = () => [bold && 'tb', faint && !fg && 'tdim', fg].filter(Boolean).join(' ');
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
      if (c === 0) { bold = false; faint = false; fg = null; } else if (c === 1) bold = true; else if (c === 2) faint = true;
      else if (c === 22) { bold = false; faint = false; } else if (c === 39) fg = null; else if (CLS[c]) fg = CLS[c];
    }
  }
  put(text.slice(last));
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}
const RUNS = { files: {} };
const RAW = {}; // the outputs as they ran (kept in movie-work, to render them again without running)
/** a run's output, moved to the video's time `hhmmss` (the real run started at `real`) */
function record(key, raw, hhmmss, real, extra = {}) {
  const delta = real != null ? at(hhmmss) - real : 0;
  RAW[key] = { raw, hhmmss, real };
  RUNS[key] = { html: toHtml(shift(raw, delta)), at: hhmmss, ...extra };
  log(key, `${RUNS[key].html.length} lines`, extra.code != null ? `code ${extra.code}` : '');
  return delta;
}

/* ------------------------------------------------------------------ commands */
function run(cmd, args) {
  return new Promise((resolve) => {
    const start = Date.now();
    const p = spawn(cmd, args, { cwd: WORK, env: ENV, shell: true });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf, start }));
  });
}
async function server(cmd, args, ready) {
  const start = Date.now();
  const p = spawn(cmd, args, { cwd: WORK, env: ENV, shell: true });
  const s = { p, buf: '', start };
  p.stdout.on('data', (d) => (s.buf += d));
  p.stderr.on('data', (d) => (s.buf += d));
  for (let i = 0; i < 1200 && !ready.test(s.buf); i++) await wait(250);
  if (!ready.test(s.buf)) throw new Error(`${cmd} ${args.join(' ')} did not start:\n` + s.buf);
  await wait(800);
  return s;
}
function stop(s) { if (s) try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ } }
let dbs = null, adm = null;
function expect(key, r, ok, hhmmss) {
  const delta = record(key, r.raw, hhmmss, r.start, { code: r.code });
  if ((r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got code ${r.code}\n${r.raw.slice(-4000)}`);
  return delta;
}
const mvn = (...a) => run('.\\mvnw.cmd', a); // cmd.exe here does not look in the current folder by itself

/* the development database: Spring Batch's times of the runs since `after` moved by `delta` ms */
async function sql(q) {
  const c = new Client({ host: '127.0.0.1', port: 4721, user: 'postgres', password: 'postgres', database: 'postgres' });
  await c.connect();
  try { return (await c.query(q)).rows; } finally { await c.end(); }
}
/** the newest job execution's id (0 before Spring Batch made its tables at the first run) */
const lastExecution = async () => {
  try { return Number((await sql('SELECT coalesce(max(job_execution_id), 0) AS n FROM batch_job_execution'))[0].n); } catch (e) { return 0; }
};
async function moveTimes(after, delta) {
  const iv = `interval '${Math.round(delta)} milliseconds'`;
  const set = ['create_time', 'start_time', 'end_time', 'last_updated'].map((c) => `${c} = ${c} + ${iv}`).join(', ');
  await sql(`UPDATE batch_job_execution SET ${set} WHERE job_execution_id > ${after}`);
  await sql(`UPDATE batch_step_execution SET ${set} WHERE job_execution_id > ${after}`);
}
/** a batch run (java -jar target\edi-batch.jar …) at the video's time; its executions' times moved with it */
async function batch(key, args, ok, hhmmss) {
  const before = await lastExecution();
  const r = await run('java', [...JAVA, ...args]);
  const delta = expect(key, r, ok, hhmmss);
  await moveTimes(before, delta);
  return r;
}
const startDb = async (hhmmss, key) => {
  fs.mkdirSync(path.join(WORK, 'data'), { recursive: true }); // pglite-server makes only the last folder
  dbs = await server('npm', ['run', 'db'], /listening on/i);
  record(key, dbs.buf, hhmmss, dbs.start);
};
const startAdmin = async (hhmmss, key) => {
  adm = await server('.\\mvnw.cmd', ['spring-boot:run', '"-Dspring-boot.run.arguments=admin"', '"-Dspring-boot.run.jvmArguments=-Xmx256m"'], /Tomcat started on port/);
  record(key, adm.buf, hhmmss, adm.start);
};

/* ------------------------------------------------------------------ screens */
const PAGES = {}, CSS = {}, TITLES = {};
function clean(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<link\b[^>]*\brel="icon"[^>]*>/g, '')
    .replace(/(<img\b[^>]*\bsrc=")\/icon\.svg"/g, '$1assets/app-icon.svg"')
    .replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/g, (tag) => tag.replace(/\bhref="\/admin\.css"/, 'href="app/admin.css"'));
}
async function snap(page, key, url) {
  await page.goto(BASE + url, { waitUntil: 'networkidle0' });
  await wait(300);
  const r = await page.evaluate(async () => {
    const css = await fetch('/admin.css').then((x) => x.text());
    return { html: '<!DOCTYPE html>' + document.documentElement.outerHTML, css, title: document.title, url: location.href };
  });
  CSS['app/admin.css'] = r.css;
  PAGES[key] = { pc: clean(r.html) };
  TITLES[key] = r.title;
  log('screen', key, r.url, `${(PAGES[key].pc.length / 1024).toFixed(1)} KB`);
}

/** a generated file, as VS Code would show it */
function keepFile(rel, enc = 'utf8') {
  const b = fs.readFileSync(path.join(WORK, rel));
  RUNS.files[rel] = enc === 'ms932' ? new TextDecoder('shift_jis').decode(b) : b.toString('utf8').replace(/^\uFEFF/, '');
}

async function main() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=ja-JP', '--no-first-run', '--no-default-browser-check'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1000 });
  try {
    // the finished project → the working folder at stage 0 (as first written); a new development database
    for (const d of ['data', 'outbox', 'report', 'target']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
    ST.apply(0, WORK);

    /* ---- 1 the database (07:04) */
    await startDb('07:04:10', 'db1');

    /* ---- 2 CSV: the tests, the first import, the admin app (07:12–07:20) */
    expect('test0', await mvn('test'), true, '07:12:20');
    expect('pkg0', await mvn('-q', 'package', '-DskipTests'), true, '07:15:30');
    await batch('imp1', ['import', 'inbox\\T0012\\ORD20261105-0640.csv'], true, '07:16:40');
    await startAdmin('07:18:10', 'adm0');
    await snap(page, 'exec1', '/');
    await snap(page, 'file1', '/files/1');
    keepFile('outbox/T0012/ACK_ORD20261105-0640.csv');
    keepFile('report/T0012/ERR_ORD20261105-0640.csv');

    /* ---- 3 the fixed-length file (07:34–08:03) */
    await batch('imp2', ['import', 'inbox\\T0027\\JUC1105A.DAT'], false, '07:34:20');
    ST.apply(1, WORK);
    expect('test1', await mvn('test', '-Dtest=T0027LayoutTest'), false, '07:52:30');
    ST.apply(2, WORK);
    expect('test2', await mvn('test', '-Dtest=T0027LayoutTest'), true, '07:58:40');
    expect('pkg2', await mvn('-q', 'package', '-DskipTests'), true, '08:00:10');
    await batch('imp3', ['import', 'inbox\\T0027\\JUC1105A.DAT'], true, '08:01:20');

    /* ---- 4 the restart (08:21–08:52) */
    await batch('imp4', ['import', 'inbox\\T0012\\ORD20261105-0800.csv'], false, '08:21:30');
    await batch('cal1', ['calendar', '2026-12'], true, '08:23:10');
    await batch('imp5', ['import', 'inbox\\T0012\\ORD20261105-0800.csv'], true, '08:24:20');
    await snap(page, 'exec2', '/');
    await snap(page, 'file2', '/files/3');
    await snap(page, 'orders2', '/files/3/orders');
    ST.apply(3, WORK);
    expect('test3', await mvn('test', '-Dtest=RestartTest'), false, '08:36:40');
    ST.apply(4, WORK);
    expect('test4', await mvn('test', '-Dtest=RestartTest'), true, '08:51:50');

    /* ---- 5 a new development database, the three files again, the admin app, all tests (09:05–09:22) */
    stop(adm); adm = null;
    stop(dbs); dbs = null;
    await wait(1500);
    for (const d of ['data', 'outbox', 'report']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
    await startDb('09:05:20', 'db2');
    expect('pkg4', await mvn('-q', 'package', '-DskipTests'), true, '09:07:10');
    await batch('imp6', ['import', 'inbox\\T0012\\ORD20261105-0640.csv', 'inbox\\T0027\\JUC1105A.DAT', 'inbox\\T0012\\ORD20261105-0800.csv'], false, '09:08:30');
    await batch('cal2', ['calendar', '2026-12'], true, '09:10:10');
    await batch('imp7', ['import', 'inbox\\T0012\\ORD20261105-0800.csv'], true, '09:10:50');
    await batch('imp8', ['import', 'inbox\\T0012\\ORD20261105-0800.csv'], true, '09:11:40');
    await startAdmin('09:12:30', 'adm1');
    await snap(page, 'exec3', '/');
    await snap(page, 'file3', '/files/3');
    await snap(page, 'file3b', '/files/2');
    keepFile('outbox/T0027/ACK_JUC1105A.DAT', 'ms932');
    keepFile('outbox/T0012/ACK_ORD20261105-0800.csv');
    keepFile('report/T0027/ERR_JUC1105A.csv');
    expect('testAll', await mvn('test'), true, '09:18:20');
  } finally {
    await browser.close();
    stop(adm);
    stop(dbs);
    ST.apply(4, WORK);
  }

  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/sys-edi-batch/capture.js from the real app (project/ run at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snapData = { url: BASE + '/', capturedAt: new Date().toISOString(), title: TITLES.exec1, favicon: null, titles: TITLES, pages: PAGES, css: CSS };
  fs.writeFileSync(path.join(OUT, 'site-snapshot.js'), `${head}window.SITE_SNAPSHOT = ${JSON.stringify(snapData)};\n`);
  fs.writeFileSync(path.join(WORK, '..', 'capture-raw.json'), JSON.stringify(RAW));
  log('done', Object.keys(PAGES).length, 'screens', Object.keys(RUNS).length - 1, 'runs');
}

main().catch((e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(WORK, '..', 'capture-partial.json'), JSON.stringify({ RUNS, TITLES, pages: Object.keys(PAGES), db: dbs && dbs.buf.slice(-2000), adm: adm && adm.buf.slice(-4000) }, null, 1)); } catch (x) { /* ignore */ }
  try { stop(adm); stop(dbs); ST.apply(4, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
