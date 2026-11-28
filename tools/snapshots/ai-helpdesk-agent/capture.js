/*
 * The REAL runs of the ai-helpdesk-agent video (a self-developed demo project with fictional data): the Python project in
 * project/ (LangGraph, llama-cpp-python 0.3.19 serving Qwen3-4B Q4_K_M on the CPU, FastAPI, Python 3.12 from
 * movie-work/toolchains) run in its working folder at each stage of the video (stages.js). Every answer, tool call,
 * evaluation and terminal output in the video is the model's real output from these runs.
 *
 *   node tools/snapshots/ai-helpdesk-agent/capture.js [working folder] [--resume]
 *
 * The working folder (default C:/Users/Administrator/Documents/movie-work/ai-helpdesk-agent/helpdesk-agent) holds the
 * project's own .venv; the model file is in ../models (Qwen/Qwen3-4B-GGUF, Qwen3-4B-Q4_K_M.gguf, Apache-2.0).
 * Ports (must be free): 4832 the model server, 4831 the chat screen (serve_stop.py stops both like Ctrl+C).
 * Takes 40–60 minutes on the busy PC (the model generates about 2–3 tokens a second there).
 *
 * Changed for the video: the working folder's path → C:\dev\helpdesk-agent (the model's path → C:\dev\helpdesk-agent\models);
 * the app's "today" is pinned to the video's day (HELPDESK_TODAY=2026-11-08); pytest gets PY_COLORS=1.
 *
 * Writes public/videos/ai-helpdesk-agent/js/runs.js (window.RUNS) and js/app-snapshot.js (window.WP_SNAPSHOT: the chat
 * screen's states, DOM + CSS).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'node_modules/puppeteer-core'));
const { serializeInPage } = require(path.join(ROOT, 'tools/wp/playground'));
const ST = require('./stages');

const WORK = path.resolve(process.argv.slice(2).find((x) => !x.startsWith('--')) || 'C:/Users/Administrator/Documents/movie-work/ai-helpdesk-agent/helpdesk-agent');
const MODELS = path.resolve(WORK, '..', 'models');
const VIDEO = path.join(ROOT, 'public/videos/ai-helpdesk-agent');
const OUT = path.join(VIDEO, 'js');
const SHOWN = 'C:\\dev\\helpdesk-agent';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BIN = path.join(WORK, '.venv', 'Scripts');
const API = 'http://127.0.0.1:4831';
const ENV = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1', HELPDESK_TODAY: '2026-11-08', LLM_MODEL: path.join(MODELS, 'Qwen3-4B-Q4_K_M.gguf') };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', new Date().toTimeString().slice(0, 8), ...a);

/* ------------------------------------------------------------------ terminal output → HTML (as ai-credit-mlops) */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = [[MODELS, SHOWN + '\\models'], [WORK, SHOWN]].flatMap(([from, to]) => {
  const w = from.replace(/\//g, '\\');
  return [[new RegExp(reEsc(w), 'gi'), to], [new RegExp(reEsc(w.replace(/\\/g, '/')), 'gi'), to.replace(/\\/g, '/')]];
});
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, to), s);
const CLS = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tbl', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tbl', 95: 'tm', 96: 'tc', 97: 'tw2' };
const BG = { 41: 'tbr', 42: 'tbg', 43: 'tby', 44: 'tbb', 46: 'tbc', 101: 'tbr', 102: 'tbg', 103: 'tby' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function toHtml(raw) {
  const text = shownPaths(raw).replace(/\r+\n/g, '\n').replace(/\x1b\][^\x07]*\x07/g, '');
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
const CHILDREN = [];
function record(key, r, hhmm, ok) {
  RUNS[key] = { html: toHtml(r.raw), code: r.code, at: hhmm, ms: r.ms };
  log(key, `${RUNS[key].html.length} lines`, `code ${r.code}`, `${(r.ms / 1000).toFixed(1)} s`);
  if (ok != null && (r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got code ${r.code}\n${r.raw.slice(-4000)}`);
}
function run(exe, args) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const p = spawn(path.join(BIN, exe), args, { cwd: WORK, env: ENV });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf, ms: Date.now() - t0 }));
  });
}
const py = (...a) => run('python.exe', a);
const pytest = (...a) => run('pytest.exe', a);
const kill = (p) => { try { execSync(`taskkill /pid ${p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ } };

/** a server through serve_stop.py: 'llm' (the model, 4832) or 'api' (the chat screen, 4831) */
async function server(kind) {
  const stopFile = path.join(WORK, '..', `${kind}.stop`);
  fs.rmSync(stopFile, { force: true });
  const s = { p: spawn(path.join(BIN, 'python.exe'), [path.join(__dirname, 'serve_stop.py'), kind, stopFile], { cwd: WORK, env: ENV }), buf: '' };
  CHILDREN.push(s.p);
  s.p.stdout.on('data', (d) => (s.buf += d));
  s.p.stderr.on('data', (d) => (s.buf += d));
  s.closed = new Promise((r) => s.p.on('close', r));
  for (let i = 0; i < 1200 && !/Uvicorn running/.test(s.buf); i++) {
    if (/メモリが足りない|Traceback/.test(s.buf)) break;
    await wait(250);
  }
  if (!/Uvicorn running/.test(s.buf)) throw new Error(kind + ' server did not start:\n' + s.buf.slice(-3000));
  s.stop = async () => {
    const before = s.buf.length;
    fs.writeFileSync(stopFile, 'stop');
    await Promise.race([s.closed, wait(30000)]);
    fs.rmSync(stopFile, { force: true });
    kill(s.p);
    return { lines: toHtml(s.buf.slice(0, before)), stop: toHtml(s.buf.slice(before)) };
  };
  return s;
}

/* ------------------------------------------------------------------ the chat screen (DOM + CSS, as ai-receipt-ocr) */
const SNAP = { pages: {}, css: {}, data: {} };
const SHEETS = {};
async function grab(page, key) {
  await page.evaluate(() => { window.scrollTo(0, document.body.scrollHeight); document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await wait(500);
  const r = await page.evaluate(serializeInPage, { inputs: [['#q', 'q']] });
  SNAP.pages[key] = { title: r.title, url: r.url, w: 1920, h: 947, scroll: r.scroll, html: r.html, frames: r.frames };
  for (const [k, s] of Object.entries(r.sheets)) SHEETS[k] = s;
  const shots = path.join(WORK, '..', 'shots');
  fs.mkdirSync(shots, { recursive: true });
  await page.screenshot({ path: path.join(shots, key + '.png') });
  log('screen', key, (r.html.length / 1024).toFixed(0) + ' KB');
}
/** types a question into the chat screen and sends it; the answer comes from the real model (minutes on this PC) */
async function ask(page, q, key) {
  await page.click('#q');
  await page.keyboard.type(q, { delay: 15 });
  const t0 = Date.now();
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 1200000 }), page.click('#send')]);
  log('answered', key, `${((Date.now() - t0) / 1000).toFixed(0)} s`);
  await grab(page, key);
}

const Q = {
  leave: '有給はあと何日残っていますか？',
  loan: '来週の水曜から 2 日間ノート PC を借りたいです',
  vpn: '在宅勤務で VPN につながりません',
  other: 'E1007 さんの有給の残日数を教えてください',
  toner: '複合機のトナーが切れたので交換をお願いします',
};

/* every step's real output is kept in a checkpoint (movie-work/ai-helpdesk-agent/capture-checkpoint.json), so a late
   failure does not throw away the slow model runs: `--resume` skips the steps already done */
const CK = path.join(WORK, '..', 'capture-checkpoint.json');
let done = {};
function save(name) {
  done[name] = true;
  fs.writeFileSync(CK, JSON.stringify({ RUNS, pages: SNAP.pages, sheets: SHEETS, done }));
  log('saved', name);
}
async function step(name, fn) {
  if (done[name]) { log('skip', name, '(checkpoint)'); return; }
  await fn();
  save(name);
}
/** the model server, started when a step needs it — after waiting for free memory (the PC is shared) */
let llm = null;
async function needLlm() {
  if (llm) return;
  for (let i = 0; i < 240; i++) {
    const free = Number(execSync('powershell -NoProfile -Command "[int]((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1024)"').toString().trim());
    if (free >= 3000) break;
    if (i % 10 === 0) log('waiting for free memory', free, 'MB');
    await wait(15000);
  }
  llm = await server('llm');
  if (!RUNS.llmServer) RUNS.llmServer = { head: toHtml(llm.buf).filter((s) => KEEP.test(s.replace(/<[^>]+>/g, ''))) };
  log('llm up');
}
const KEEP = /^空きメモリ|general\.name|print_info: file size|print_info: model type|CPU_Mapped model buffer|KV buffer size|Uvicorn running|Started server|Application startup/;
async function browserPage() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', protocolTimeout: 1800000, args: ['--lang=ja-JP', '--hide-scrollbars'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 947 });
  page.setDefaultTimeout(1200000);
  return { browser, page };
}

async function main() {
  if (process.argv.includes('--resume') && fs.existsSync(CK)) {
    const c = JSON.parse(fs.readFileSync(CK, 'utf8'));
    Object.assign(RUNS, c.RUNS); Object.assign(SNAP.pages, c.pages); Object.assign(SHEETS, c.sheets); done = c.done;
    log('resume', Object.keys(done).join(' '));
  } else {
    fs.rmSync(path.join(WORK, 'reports'), { recursive: true, force: true });
    fs.cpSync(path.join(ST.PROJECT, 'data'), path.join(WORK, 'data'), { recursive: true, force: true });
  }
  RUNS.today = ENV.HELPDESK_TODAY;
  RUNS.questions = Q;

  /* 1 the agent as first written: the router must always pick a tool → GraphRecursionError (21:18) */
  await step('chat0', async () => { ST.apply(0, WORK); await needLlm(); record('chat0', await py('-m', 'helpdesk.chat', Q.leave), '21:18', false); });
  /* 2 "none" and MAX_STEPS (21:26), the graph's test (21:28) */
  await step('chat1', async () => { ST.apply(1, WORK); await needLlm(); record('chat1', await py('-m', 'helpdesk.chat', Q.leave), '21:26', true); });
  await step('graphTest', async () => { ST.apply(1, WORK); record('graphTest', await pytest('tests/test_graph.py'), '21:28', true); });
  /* 3 the evaluation without the date (21:42) → with the date, the weeks and the validation (22:02) */
  await step('eval2', async () => {
    ST.apply(2, WORK); await needLlm();
    record('eval2', await py('-m', 'helpdesk.evaluate'), '21:42', true);
    RUNS.eval2Rows = JSON.parse(fs.readFileSync(path.join(WORK, 'reports/eval.json'), 'utf8'));
  });
  await step('toolsTest', async () => { ST.apply(3, WORK); record('toolsTest', await pytest('tests/test_tools.py'), '22:00', true); });
  await step('eval3', async () => {
    ST.apply(3, WORK); await needLlm();
    record('eval3', await py('-m', 'helpdesk.evaluate'), '22:02', true);
    RUNS.eval3Rows = JSON.parse(fs.readFileSync(path.join(WORK, 'reports/eval.json'), 'utf8'));
  });
  /* 4 the chat screen after a cut (22:22): 有給・貸出 PC・VPN (the hidden instruction) */
  await step('ui4', async () => {
    ST.apply(4, WORK); await needLlm();
    fs.cpSync(path.join(ST.PROJECT, 'data'), path.join(WORK, 'data'), { recursive: true, force: true });
    const { browser, page } = await browserPage();
    try {
      const api = await server('api');
      RUNS.api4Head = toHtml(api.buf);
      await page.goto(API + '/', { waitUntil: 'networkidle0' });
      await grab(page, 'chat0');
      await ask(page, Q.leave, 'chat1');
      await ask(page, Q.loan, 'chat2');
      await ask(page, Q.vpn, 'chat3');
      RUNS.api4 = await api.stop();
    } finally { await browser.close(); }
  });
  /* 5 the guard (22:35), its test (22:37), the screen again (22:39): VPN, another person's 有給, a request */
  await step('guardTest', async () => { ST.apply(5, WORK); record('guardTest', await pytest('tests/test_guard.py'), '22:37', true); });
  await step('ui5', async () => {
    ST.apply(5, WORK); await needLlm();
    const { browser, page } = await browserPage();
    try {
      const api = await server('api');
      RUNS.api5Head = toHtml(api.buf);
      await page.goto(API + '/', { waitUntil: 'networkidle0' });
      await ask(page, Q.vpn, 'chat4');
      await ask(page, Q.other, 'chat5');
      await ask(page, Q.toner, 'chat6');
      RUNS.api5 = await api.stop();
    } finally { await browser.close(); }
    RUNS.loans = JSON.parse(fs.readFileSync(path.join(WORK, 'data/loans.json'), 'utf8'));
    RUNS.tickets = JSON.parse(fs.readFileSync(path.join(WORK, 'data/tickets.json'), 'utf8'));
  });
  /* 6 the made-up ticket number: back to the router (22:47), the test (22:50), the screen again (22:51) */
  await step('graphTest6', async () => { ST.apply(6, WORK); record('graphTest6', await pytest('tests/test_graph.py'), '22:50', true); });
  await step('ui6', async () => {
    ST.apply(6, WORK); await needLlm();
    const { browser, page } = await browserPage();
    try {
      const api = await server('api');
      RUNS.api6Head = toHtml(api.buf);
      await page.goto(API + '/', { waitUntil: 'networkidle0' });
      await ask(page, Q.toner, 'chat7');
      RUNS.api6 = await api.stop();
    } finally { await browser.close(); }
    RUNS.tickets = JSON.parse(fs.readFileSync(path.join(WORK, 'data/tickets.json'), 'utf8'));
  });
  /* 7 every test (22:58) */
  await step('pytestAll', async () => { ST.apply(ST.LAST, WORK); record('pytestAll', await pytest(), '22:58', true); });
  if (llm) {
    const l = await llm.stop();
    fs.writeFileSync(path.join(WORK, '..', 'llm-server-capture.log'), l.lines.join('\n'));
    RUNS.llmServer.perf = l.lines.filter((s) => /eval time/.test(s)).slice(0, 400);
  }

  /* write */
  for (const [k, s] of Object.entries(SHEETS)) SNAP.css[k] = s.text;
  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/ai-helpdesk-agent/capture.js from the real runs (project/ at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  const snap = { capturedAt: new Date().toISOString().slice(0, 10), source: 'helpdesk-agent (local): the chat screen on 4831, Qwen3-4B via llama.cpp on 4832', site: 'http://localhost:4831', ...SNAP };
  fs.writeFileSync(path.join(OUT, 'app-snapshot.js'), `${head}window.WP_SNAPSHOT = ${JSON.stringify(snap)};\n`);
  log('done', Object.keys(SNAP.pages).length, 'screens', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  CHILDREN.forEach(kill);  // the steps done so far stay in the checkpoint (--resume)
  try { ST.apply(ST.LAST, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
