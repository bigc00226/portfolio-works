/*
 * The REAL runs of the app-stamp-rally video (a self-developed demo project with fictional data): the project in
 * project/ (Vue 3 + Vite with the LIFF SDK in mock mode; Hono on Node.js; PostgreSQL = PGlite served over the
 * PostgreSQL protocol by pglite-server; Vitest) run in a working folder at each stage of the video (stages.js).
 *
 *   node tools/snapshots/app-stamp-rally/capture.js [working folder]
 *
 * Ports: 4750 (Vite, the app), 4751 (the API), 4752 (the development database), 4753 (the tests' database).
 * Writes public/videos/app-stamp-rally/js/runs.js (each command's output as terminal HTML; the API's and Vite's logs),
 * js/app-snapshot.js (the app's screens at phone size, tools/mobile/capture.js) and js/web-snapshot.js (the admin page).
 *
 * Not real here: the phone's position comes from Chrome's geolocation override (synthetic coordinates at sea, near the
 * fictional spots, with the accuracy each scene needs); the QR camera is LIFF Mock's scanCodeV2, given a token the API
 * really signed (GET /api/dev/qr/:spot). The API's clock follows the video's time (POST /api/dev/clock); those requests
 * of the capture itself are left out of the API's log. Dates and times that the tools print are moved to the video's day.
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ST = require('./stages');

const ROOT = path.resolve(__dirname, '../../..');
const MC = require(path.join(ROOT, 'tools/mobile/capture.js'));
const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/app-stamp-rally/stamp-rally');
const OUT = path.join(ROOT, 'public/videos/app-stamp-rally/js');
const WEB = 'http://localhost:4750', API = 'http://localhost:4751';
const SHOWN = 'C:\\dev\\stamp-rally';
const DAY = '2026-11-07';
const SHOTS = process.env.SHOTS || '';
const ENV = { ...process.env, FORCE_COLOR: '1' };
delete ENV.NO_COLOR;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);
const T = (hhmm) => `${DAY}T${hhmm}:00+09:00`;

/* ------------------------------------------------------------------ terminal output → HTML (as sys-franchise-report) */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATHS = (() => {
  const w = WORK.replace(/\//g, '\\');
  return [[w, SHOWN], [w.replace(/\\/g, '/'), SHOWN.replace(/\\/g, '/')]].map(([a, b]) => [new RegExp(reEsc(a), 'gi'), b]);
})();
const shownPaths = (s) => PATHS.reduce((t, [re, to]) => t.replace(re, to), s);
function retime(raw, hhmm) {
  if (!hhmm) return raw;
  const [H, M] = hhmm.split(':').map(Number);
  let first = null;
  const at = (h, m, s) => {
    const t = h * 3600 + m * 60 + s;
    if (first == null) first = t - (H * 3600 + M * 60 + s);
    const v = t - first;
    return [Math.floor(v / 3600) % 24, Math.floor(v / 60) % 60, v % 60];
  };
  const p2 = (n) => String(n).padStart(2, '0');
  return raw
    .replace(/(?<!\d)(?:(\d{2})\/(\d{2})\/(\d{4}), )?(\d{1,2}):(\d{2}):(\d{2}) (AM|PM)/g, (all, mo, d, y, h, m, s, ap) => {
      const [a, b, c] = at((+h % 12) + (ap === 'PM' ? 12 : 0), +m, +s);
      const t = `${a % 12 || 12}:${p2(b)}:${p2(c)} ${a < 12 ? 'AM' : 'PM'}`;
      return mo ? `${DAY.slice(5, 7)}/${DAY.slice(8, 10)}/${DAY.slice(0, 4)}, ${t}` : t;
    })
    .replace(/Start at {2}(\d{2}):(\d{2}):(\d{2})/g, (all, h, m, s) => {
      const [a, b, c] = at(+h, +m, +s);
      return `Start at  ${p2(a)}:${p2(b)}:${p2(c)}`;
    });
}
const CLS = { 31: 'tr', 32: 'tg', 33: 'ty', 34: 'tbl', 35: 'tm', 36: 'tc', 37: 'tw2', 90: 'tdim', 91: 'tr', 92: 'tg', 93: 'ty', 94: 'tbl', 95: 'tm', 96: 'tc', 97: 'tw2' };
const BG = { 41: 'tbr', 42: 'tbg', 43: 'tby', 44: 'tbb', 46: 'tbc', 101: 'tbr', 102: 'tbg', 103: 'tby' };
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const CLEAR = /\x1bc|\x1b\[2J(?:\x1b\[3J)?(?:\x1b\[H)?|\x1b\[H\x1b\[2J/g;
function toHtml(raw, hhmm) {
  let text = retime(shownPaths(raw), hhmm).replace(/\r\n/g, '\n').replace(/\x1b\][^\x07]*\x07/g, '');
  let clear = false;
  const parts = text.split(CLEAR);
  if (parts.length > 1) { clear = true; text = parts[parts.length - 1]; }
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
  while (lines.length && lines[0] === '' && clear) lines.shift();
  return { lines, clear };
}
const RUNS = {};
function record(key, raw, hhmm, extra = {}) {
  const { lines, clear } = toHtml(raw, hhmm);
  RUNS[key] = { html: lines, ...(clear ? { clear } : {}), at: hhmm, ...extra };
  log(key, `${lines.length} lines`, extra.code != null ? `code ${extra.code}` : '');
}

/* ------------------------------------------------------------------ commands and servers */
function npm(script, args = []) {
  return new Promise((resolve) => {
    const p = spawn('npm', ['run', script, ...(args.length ? ['--', ...args] : [])], { cwd: WORK, env: ENV, shell: true });
    let buf = '';
    p.stdout.on('data', (d) => (buf += d));
    p.stderr.on('data', (d) => (buf += d));
    p.on('close', (code) => resolve({ code, raw: buf }));
  });
}
async function server(script, ready) {
  const p = spawn('npm', ['run', script], { cwd: WORK, env: ENV, shell: true });
  const s = { p, buf: '' };
  p.stdout.on('data', (d) => (s.buf += d));
  p.stderr.on('data', (d) => (s.buf += d));
  for (let i = 0; i < 1200 && !ready.test(s.buf); i++) await wait(250);
  if (!ready.test(s.buf)) throw new Error(`npm run ${script} did not start:\n` + s.buf);
  await wait(800);
  return s;
}
function stop(s) { try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } }
let dbs = null, api = null, web = null;
const mark = () => ({ api: api ? api.buf.length : 0, web: web ? web.buf.length : 0 });
/** the API's log since a mark, without the capture's own requests (/api/dev/…) */
const apiSince = (at) => api.buf.slice(at.api).split('\n').filter((l) => !/\/api\/dev\//.test(l)).join('\n');
const webSince = (at) => web.buf.slice(at.web);
async function apiRestarted(at) {
  for (let i = 0; i < 600; i++) {
    if (/API: http/.test(api.buf.slice(at.api))) { await wait(800); return; }
    await wait(250);
  }
  throw new Error('the API did not restart:\n' + api.buf.slice(at.api));
}
async function clock(hhmm) {
  const r = await fetch(`${API}/api/dev/clock`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ at: T(hhmm) }) });
  log('clock', hhmm, (await r.json()).now);
}
async function expectCode(key, r, ok, hhmm, extra = {}) {
  record(key, r.raw, hhmm, { code: r.code, ...extra });
  if ((r.code === 0) !== ok) throw new Error(`${key}: expected ${ok ? 'success' : 'failure'}, got ${r.code}\n${r.raw.slice(-3000)}`);
}
/** a race test until it shows the race (it is about timing: up to 6 tries) */
async function racy(key, script, args, hhmm) {
  let r, tries = 0;
  do { tries++; r = await npm(script, args); } while (r.code === 0 && tries < 6);
  await expectCode(key, r, false, hhmm, { tries });
}

/* ------------------------------------------------------------------ the spots and the phone's position */
const SPOTS = { 1: [30.0, 140.0], 2: [30.0021, 140.0034], 3: [30.004, 140.0071], 4: [30.0058, 140.0047], 5: [30.0083, 140.0102], 6: [30.0035, 140.0128], 7: [29.9987, 140.015], 8: [30.0124, 140.0196] };
/** a position `m` metres north of a spot, with the given accuracy */
const near = (id, m, accuracy) => ({ latitude: SPOTS[id][0] + m / 111_195, longitude: SPOTS[id][1], accuracy });

async function main() {
  for (const d of ['data']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
  fs.mkdirSync(path.join(WORK, 'data'), { recursive: true });
  ST.apply(0, WORK);

  /* ---- 1 the database (10:52) */
  dbs = await server('db', /listening on/i);
  record('db1', dbs.buf, '10:52');
  await expectCode('dbReset', await npm('db:reset'), true, '10:53');

  /* ---- 2 the position check: the unit tests fail (accuracy ignored), then pass */
  await expectCode('unit0', await npm('test', ['server']), false, '11:00');
  ST.apply(1, WORK);
  await expectCode('unit1', await npm('test', ['server']), true, '11:02');

  /* ---- 3 the API, the app, the phone (11:05–) */
  api = await server('dev:api', /API: http/);
  record('api1', api.buf, '11:05');
  web = await server('dev:web', /ready in/);
  record('web1', web.buf, '11:05');

  const appCap = await MC.start({ id: 'app-stamp-rally', global: 'APP_SNAPSHOT', file: 'app-snapshot.js', assets: 'assets/app', shots: SHOTS });
  const webCap = await MC.start({ id: 'app-stamp-rally', global: 'WEB_SNAPSHOT', file: 'web-snapshot.js', assets: 'assets/web', shots: SHOTS });
  const pg = require(path.join(WORK, 'node_modules/pg'));
  const sql = new pg.Client({ connectionString: 'postgres://postgres@127.0.0.1:4752/postgres' });
  try {
    await clock('11:07');
    const app = await appCap.page({ width: 390, height: 760, now: T('11:07') });
    await app.browserContext().overridePermissions(WEB, ['geolocation']);
    const A = (key) => appCap.capture(app, key, { url: WEB + '/' });
    const count = () => app.$eval('.count b', (e) => e.textContent);
    const note = async (kind) => { await app.waitForSelector(kind ? `.note.${kind}` : '.note', { timeout: 60000 }); await wait(500); };
    const pick = async (code) => { await app.click(`li[data-spot="${code}"]`); await app.waitForSelector('.sheet'); await wait(300); };

    let at = mark();
    await app.setGeolocation(near(1, 12, 15));
    await app.goto(WEB + '/', { waitUntil: 'networkidle0' });
    await app.waitForSelector('.grid li');
    await wait(600);
    await A('book0');
    await pick('S1');
    await A('s1');
    await app.click('.btn.green');
    await note('ok');
    await A('s1ok');
    record('apiS1', apiSince(at), '11:07');

    /* ---- 4 a double tap at 足湯ひろば (stage 1): two stamps */
    await clock('11:15');
    await app.setGeolocation(near(2, 10, 12));
    await pick('S2');
    await A('s2');
    await sql.connect();
    let tries = 0;
    for (;;) {
      tries++;
      at = mark();
      // a double tap: two clicks on the real button in the same moment (on a phone network both requests are in flight together)
      await app.evaluate(() => { const b = document.querySelector('.btn.green'); b.click(); b.click(); });
      await note('ok');
      await app.waitForNetworkIdle({ idleTime: 800 });
      await wait(500);
      const n = (await sql.query("SELECT count(*)::int AS n FROM stamps WHERE user_id = 'U-dev-0001' AND spot_id = 2")).rows[0].n;
      if (n === 2 || tries >= 6) break;
      await sql.query("DELETE FROM stamps WHERE user_id = 'U-dev-0001' AND spot_id = 2"); // the taps did not overlap: again
      await app.reload({ waitUntil: 'networkidle0' });
      await pick('S2');
    }
    await A('s2double');
    record('apiDouble', apiSince(at), '11:15', { tries });
    if ((await count()) !== '3') throw new Error('the double tap did not give two stamps: ' + (await count()));

    await racy('tap1', 'test', ['double'], '11:18');
    at = mark();
    ST.apply(2, WORK);
    await apiRestarted(at);
    await wait(1500);
    record('apiS2', apiSince(at), '11:24');
    record('webS2', webSince(at), '11:24');
    await expectCode('migrate2', await npm('db:migrate'), true, '11:25');
    await expectCode('tap2', await npm('test', ['double']), true, '11:26');
    await clock('11:27');
    at = mark();
    await app.reload({ waitUntil: 'networkidle0' });
    await app.waitForSelector('.grid li');
    await wait(600);
    await A('book2');
    record('apiBook2', apiSince(at), '11:27');

    /* ---- 5 the draw: more winners than the cap when people draw at once (stage 2), then the conditional UPDATE */
    await racy('draw1', 'test', ['draw'], '11:35');
    at = mark();
    ST.apply(3, WORK);
    await apiRestarted(at);
    record('apiS3', apiSince(at), '11:42');
    await expectCode('draw2', await npm('test', ['draw']), true, '11:43');

    /* ---- 6 through the app: indoors → QR, a too-fast move, the rest of the spots, the draw (11:55–12:51) */
    await clock('11:55');
    at = mark();
    await app.setGeolocation(near(3, 5, 650));
    await pick('S3');
    await A('s3');
    await app.click('.btn.green');
    await note('err');
    await A('s3low');
    const { token } = await (await fetch(`${API}/api/dev/qr/3`)).json();
    // LIFF Mock answers scanCode and scanCodeV2 from the same mock value (scanCode)
    await app.evaluate((t) => window.liff.$mock.set((p) => ({ ...p, scanCode: { value: t } })), token);
    await app.click('.btn.line');
    await app.waitForFunction(() => document.querySelector('.note.ok'), { timeout: 60000 });
    await wait(500);
    await A('s3qr');
    record('apiS3qr', apiSince(at), '11:55');

    await clock('11:56');
    at = mark();
    await app.setGeolocation(near(8, 20, 10));
    await pick('S8');
    await app.click('.btn.green');
    await note('err');
    await A('s8fast');
    record('apiFast', apiSince(at), '11:56');

    for (const [id, hhmm] of [[4, '12:05'], [5, '12:15'], [6, '12:25'], [7, '12:35']]) {
      await clock(hhmm);
      await app.setGeolocation(near(id, 10, 10));
      await pick('S' + id);
      await app.click('.btn.green');
      await app.waitForFunction((c) => document.querySelector('.note.ok') && document.querySelector(`li[data-spot="${c}"].on`), { timeout: 60000 }, 'S' + id);
      await wait(400);
    }
    await A('book7');
    await clock('12:50');
    at = mark();
    await app.setGeolocation(near(8, 30, 12));
    await pick('S8');
    await app.click('.btn.green');
    await app.waitForSelector('.btn.gold', { timeout: 60000 });
    await wait(500);
    await A('s8ok');
    await clock('12:51');
    await app.click('.btn.gold');
    await app.waitForSelector('.win, .lose', { timeout: 60000 });
    await wait(500);
    await A('drawn');
    record('apiEnd', apiSince(at), '12:50');

    /* ---- 7 the admin page and the CSV (12:53) */
    await clock('12:53');
    const adm = await webCap.page({ width: 1444, height: 947, now: T('12:53') }); // Chrome docked beside the emulator
    await adm.goto(WEB + '/admin', { waitUntil: 'networkidle0' });
    await wait(600);
    await webCap.capture(adm, 'admin', { url: WEB + '/admin' });
    const csv = await (await fetch(`${API}/admin/stamps.csv`)).text();
    RUNS.csv = { text: csv, bytes: Buffer.byteLength(csv) };
    log('csv', csv.split('\r\n').length, 'lines');
  } finally {
    await sql.end().catch(() => null);
    await appCap.finish().catch((e) => log('appCap.finish', e.message));
    await webCap.finish().catch((e) => log('webCap.finish', e.message));
  }

  await expectCode('testAll', await npm('test'), true, '12:56');
  stop(web);
  stop(api);
  stop(dbs);
  ST.apply(3, WORK);
  fs.mkdirSync(OUT, { recursive: true });
  const head = '/* Auto-generated by tools/snapshots/app-stamp-rally/capture.js from the real project (project/ run at each stage) — do not edit by hand */\n';
  fs.writeFileSync(path.join(OUT, 'runs.js'), `${head}window.RUNS = ${JSON.stringify({ capturedAt: new Date().toISOString(), ...RUNS })};\n`);
  log('done', Object.keys(RUNS).length, 'runs');
}

main().catch((e) => {
  console.error(e);
  try { fs.writeFileSync(path.join(WORK, '..', 'capture-partial.json'), JSON.stringify({ RUNS, api: api && api.buf.slice(-5000), web: web && web.buf.slice(-3000), db: dbs && dbs.buf.slice(-1500) }, null, 1)); } catch (x) { /* ignore */ }
  for (const s of [web, api, dbs]) if (s) stop(s);
  try { ST.apply(3, WORK); } catch (x) { /* ignore */ }
  process.exit(1);
});
