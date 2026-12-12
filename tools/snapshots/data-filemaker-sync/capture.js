/*
 * The REAL runs of the data-filemaker-sync video (a self-developed demo with fictional data): the project in project/
 * (Python 3.12, requests) against the development stand-in of the FileMaker Data API (tools/fms_local.py, port 4794 — a
 * self-made server written from Claris's public Data API guide, NOT FileMaker Server) and the local check of BigQuery
 * (tools/bq_local.py), run in a working folder at each stage of the video (stages.js).
 *
 *   node tools/snapshots/data-filemaker-sync/capture.js [working folder]
 *
 * The stand-in's clock: before each command data/fms/now.txt is set to the video's time of that command (the stand-in
 * counts the 15 minutes of a token from it). The working folder (default movie-work/data-filemaker-sync/mihon-fm-sync)
 * holds the project's .venv (uv venv + requirements-dev.txt); its path is shown as C:\dev\mihon-fm-sync.
 * Writes public/videos/data-filemaker-sync/js/runs.js (RUNS.meta.console: the BigQuery tables and a query).
 */
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const L = require('../_data/lib');
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/data-filemaker-sync/mihon-fm-sync');
const PY = path.join(WORK, '.venv', 'Scripts', 'python.exe');
const ENV = { PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1', FORCE_COLOR: '1' };
const run = L.runner({ work: WORK, shown: 'C:\\dev\\mihon-fm-sync', env: ENV });
const CONSOLE = path.join(WORK, 'data', 'console.json');
const NOW = path.join(WORK, 'data', 'fms', 'now.txt');
const clock = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  fs.mkdirSync(path.dirname(NOW), { recursive: true });
  fs.writeFileSync(NOW, `2026-11-12T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:04`);
};
const py = (key, hhmm, args, o = {}) => { clock(hhmm); return run.cmd(key, hhmm, PY, args, o); };
const bq = (key, hhmm, args, o = {}) => py(key, hhmm, ['tools/bq_local.py', ...args], o);
const consoleData = (...args) => run.proc(PY, [path.join(__dirname, '../_data/console_data.py'), CONSOLE, ...args]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* the stand-in in a terminal of its own */
function server() {
  return new Promise((resolve, reject) => {
    const p = spawn(PY, ['tools/fms_local.py'], { cwd: WORK, env: { ...process.env, ...ENV }, windowsHide: true });
    const s = { p, buf: '' };
    p.stdout.on('data', (d) => (s.buf += d));
    p.stderr.on('data', (d) => (s.buf += d));
    const t0 = Date.now();
    const tick = setInterval(() => {
      if (/開発用の代わり/.test(s.buf) && /レイアウト/.test(s.buf)) { clearInterval(tick); setTimeout(() => resolve(s), 300); }
      else if (Date.now() - t0 > 20000) { clearInterval(tick); reject(new Error('fms_local did not start:\n' + s.buf)); }
    }, 150);
  });
}
const stop = (s) => { try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } };
const mark = (s) => s.buf.length;
const since = async (key, s, at, hhmm) => { await wait(300); return run.record(key, s.buf.slice(at), hhmm); };

const FIND = (no, rows, extra = []) => ['-m', 'devtools.fm_get', '見積_API', '--find', `見積番号=${no}`, '--portal-rows', String(rows), ...extra];
const BIG = `-- 明細の多い見積（ポータルは既定で 50 行まで。明細は quote_lines に全件）
SELECT
  q.quote_id,
  c.company,
  q.quote_date,
  q.status,
  q.total,
  COUNT(*) AS n_lines,
  SUM(l.amount) AS line_total
FROM \`mihon-dwh-dev.filemaker_raw.quotes\` AS q
JOIN \`mihon-dwh-dev.filemaker_raw.customers\` AS c USING (customer_id)
JOIN \`mihon-dwh-dev.filemaker_raw.quote_lines\` AS l USING (quote_id)
GROUP BY q.quote_id, c.company, q.quote_date, q.status, q.total
ORDER BY n_lines DESC
LIMIT 10
`;

async function main() {
  ST.apply(0, WORK);
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  fs.copyFileSync(path.join(WORK, '.env.example'), path.join(WORK, '.env'));

  /* ---- 1 the data, the stand-in, the tables */
  await py('seed1', '7:05', ['devtools/make_fm_data.py'], { ok: true });
  clock('7:06');
  const fms = await server();
  try {
    run.record('fmsStart', fms.buf, '7:06');
    await bq('ddl1', '7:07', ['apply', 'sql/ddl/filemaker_raw.sql'], { ok: true });
    await bq('show1', '7:07', ['show', 'filemaker_raw.quote_lines'], { ok: true });

    /* ---- 2 the lines from the portal: 50 rows */
    let at = mark(fms);
    await py('sync1', '7:12', ['-m', 'fmsync.sync'], { ok: true });
    await since('fmsSync1', fms, at, '7:12');
    await py('check1', '7:13', ['-m', 'tools.check_load'], { ok: false });
    const bad = run.RUNS.check1.html.map((l) => l.replace(/<[^>]+>/g, '')).find((l) => /^\s+Q\d{4}-\d{3}\s+total/.test(l));
    const no = bad.trim().split(/\s+/)[0];
    run.META.bigQuote = no;
    at = mark(fms);
    await py('fmget1', '7:15', FIND(no, 2), { ok: true });
    await since('fmsGet1', fms, at, '7:15');
    ST.apply(1, WORK);
    at = mark(fms);
    await py('sync2', '7:23', ['-m', 'fmsync.sync'], { ok: true });
    await since('fmsSync2', fms, at, '7:23');
    await py('check2', '7:24', ['-m', 'tools.check_load'], { ok: true });

    /* ---- 3 dates: MM/DD/YYYY by default */
    await bq('month1', '7:30', ['query', 'sql/report/quotes_by_month.sql'], { ok: true });
    await py('fmget2', '7:32', FIND(no, 0), { ok: true });
    await py('fmget3', '7:34', FIND(no, 0, ['--dateformats', '2']), { ok: true });
    ST.apply(2, WORK);
    await py('test1', '7:40', ['-m', 'pytest'], { ok: false });
    ST.apply(3, WORK);
    await py('test2', '7:45', ['-m', 'pytest'], { ok: true });
    await py('sync3', '7:46', ['-m', 'fmsync.sync'], { ok: true });
    await bq('month2', '7:47', ['query', 'sql/report/quotes_by_month.sql'], { ok: true });
    await py('check3', '7:48', ['-m', 'tools.check_load'], { ok: true });

    /* ---- 4 the saved token: 952 after 15 minutes */
    at = mark(fms);
    await py('sync4', '8:05', ['-m', 'fmsync.sync'], { ok: false });
    await since('fmsSync4', fms, at, '8:05');
    ST.apply(4, WORK);
    await py('test3', '8:12', ['-m', 'pytest', 'tests/test_fm_client.py'], { ok: false });
    ST.apply(5, WORK);
    await py('test4', '8:18', ['-m', 'pytest'], { ok: true });
    fs.rmSync(path.join(WORK, 'data', '.fm_token'), { force: true });
    at = mark(fms);
    await py('sync5', '8:20', ['-m', 'fmsync.sync'], { ok: true });
    await since('fmsSync5', fms, at, '8:20');
    await py('check4', '8:21', ['-m', 'tools.check_load'], { ok: true });

    /* ---- 5 the console's data */
    await bq('tables1', '8:24', ['tables'], { ok: true });
    fs.writeFileSync(path.join(WORK, 'data', 'big.sql'), BIG);
    await consoleData('query', 'big', 'data/big.sql');
    await consoleData('tables');
    run.META.console = JSON.parse(fs.readFileSync(CONSOLE, 'utf8'));
    run.META.sql = { big: BIG };
  } finally {
    stop(fms);
  }
  run.write('data-filemaker-sync');
}
main().catch((e) => { console.error(e); process.exit(1); });
