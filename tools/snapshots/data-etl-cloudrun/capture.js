/*
 * The REAL runs of the data-etl-cloudrun video (a self-developed demo with fictional data): the job in project/ (Python 3.12,
 * requests, boto3) against the development mocks — the EC API's mock (devtools/mock_ec_api.py, 4791), S3 = moto_server
 * (4792), Slack's webhook = devtools/mock_webhook.py (4793) — writing to the local check of BigQuery (tools/bq_local.py),
 * run in a working folder at each stage of the video (stages.js).
 *
 *   node tools/snapshots/data-etl-cloudrun/capture.js [working folder]
 *
 * Changed for the video: the clock in the outputs (the log's HH:MM:SS, the mock's request log) is moved to the video's time
 * of each command, keeping the seconds between lines; the working folder's path → C:\dev\mihon-etl.
 * Writes public/videos/data-etl-cloudrun/js/runs.js (RUNS.meta.console: ops.job_runs, the job's JSON logs).
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const L = require('../_data/lib');
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/data-etl-cloudrun/mihon-etl');
const PY = path.join(WORK, '.venv', 'Scripts', 'python.exe');
const MOTO = path.join(WORK, '.venv', 'Scripts', 'moto_server.exe');
let clockBase = null; // the video's time of the command being recorded
const toClock = (s) => {
  if (!clockBase) return s;
  let first = null;
  return s.replace(/\b(\d{2}):(\d{2}):(\d{2})\b/g, (m, h, mi, se) => {
    const t = +h * 3600 + +mi * 60 + +se;
    if (first == null) first = t;
    const [bh, bm] = clockBase.split(':').map(Number);
    const v = bh * 3600 + bm * 60 + 5 + (t - first);
    return [Math.floor(v / 3600), Math.floor(v / 60) % 60, v % 60].map((x) => String(x).padStart(2, '0')).join(':');
  });
};
const run = L.runner({ work: WORK, shown: 'C:\\dev\\mihon-etl', env: { PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1' }, filter: toClock });
const py = (key, hhmm, args, o = {}) => { clockBase = hhmm; return run.cmd(key, hhmm, PY, args, o); };
const bq = (key, hhmm, args, o = {}) => py(key, hhmm, ['tools/bq_local.py', ...args], o);
const etl = (key, hhmm, day, o = {}) => py(key, hhmm, ['-m', 'etl.main', '--date', day], o);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* long-running servers in their own terminals */
const { spawn } = require('child_process');
function server(name, exe, args, ready) {
  return new Promise((resolve, reject) => {
    const p = spawn(exe, args, { cwd: WORK, env: { ...process.env, PYTHONUTF8: '1', PYTHONUNBUFFERED: '1' }, windowsHide: true });
    const s = { p, buf: '' };
    p.stdout.on('data', (d) => (s.buf += d));
    p.stderr.on('data', (d) => (s.buf += d));
    const t0 = Date.now();
    const tick = setInterval(() => {
      if (ready.test(s.buf)) { clearInterval(tick); setTimeout(() => resolve(s), 400); } else if (Date.now() - t0 > 30000) { clearInterval(tick); reject(new Error(name + ' did not start:\n' + s.buf)); }
    }, 200);
  });
}
const stop = (s) => { try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } };
const mark = (s) => s.buf.length;
const since = (key, s, at, hhmm) => { clockBase = hhmm; return run.record(key, s.buf.slice(at), hhmm); };

async function main() {
  ST.apply(0, WORK);
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  fs.copyFileSync(path.join(WORK, '.env.example'), path.join(WORK, '.env'));
  const api = await server('api', PY, ['devtools/mock_ec_api.py'], /モック/);
  const s3 = await server('s3', MOTO, ['-p', '4792'], /Running on/);
  const hook = await server('hook', PY, ['devtools/mock_webhook.py'], /受け口/);
  try {
    run.record('apiStart', api.buf, '7:08');
    run.record('s3Start', s3.buf.split('\n').filter((l) => !/WARNING: This is a development server|Press CTRL\+C/.test(l)).join('\n'), '7:08');
    run.record('hookStart', hook.buf, '7:08');

    /* ---- 2 extract and load: the last page */
    await py('seed1', '7:09', ['-m', 'devtools.seed_s3', '--put', '2026-11-03'], { ok: true });
    await bq('ddl1', '7:10', ['apply', 'sql/ddl/00_tables.sql'], { ok: true });
    let at = mark(api);
    await etl('run1', '7:16', '2026-11-03', { ok: true });
    since('apiRun1', api, at, '7:16');
    ST.apply(1, WORK);
    at = mark(api);
    await etl('run2', '7:20', '2026-11-03', { ok: true });
    since('apiRun2', api, at, '7:20');
    await bq('tables1', '7:21', ['tables'], { ok: true });

    /* ---- 3 run again: duplicates, then MERGE */
    await etl('run3', '7:30', '2026-11-03', { ok: true });
    await bq('dup1', '7:31', ['query', '-e', 'SELECT COUNT(*) AS n, COUNT(DISTINCT order_id) AS orders FROM `mihon-dwh-dev.raw_ec.orders`'], { ok: true });
    ST.apply(2, WORK);
    await bq('trunc', '7:40', ['query', '-e', 'TRUNCATE TABLE `mihon-dwh-dev.raw_ec.orders`'], { ok: true });
    await etl('run4', '7:41', '2026-11-03', { ok: true });
    await etl('run5', '7:41', '2026-11-03', { ok: true });
    await bq('dup2', '7:42', ['query', '-e', 'SELECT COUNT(*) AS n, COUNT(DISTINCT order_id) AS orders FROM `mihon-dwh-dev.raw_ec.orders`'], { ok: true });
    await py('test1', '7:43', ['-m', 'pytest', 'tests/test_daily.py', '-k', 'pages or rerun'], { ok: true });

    /* ---- 4 a failure: the carrier's file for 11/2 is not there */
    at = mark(hook);
    await etl('run6', '7:50', '2026-11-02', { ok: true });
    run.record('code6', '0', '7:50', { code: 0 });
    since('hook6', hook, at, '7:50');
    await py('test2', '7:51', ['-m', 'pytest', 'tests/test_daily.py'], { ok: false });
    ST.apply(3, WORK);
    at = mark(hook);
    await etl('run7', '7:58', '2026-11-02', { ok: false });
    run.record('code7', '1', '7:58', { code: 0 });
    await wait(500);
    since('hook7', hook, at, '7:58');
    await bq('runs1', '7:59', ['query', '-e', 'SELECT target_date, status, orders, shipments, error FROM `mihon-dwh-dev.ops.job_runs` ORDER BY started_at'], { ok: true });
    await py('seed2', '8:02', ['-m', 'devtools.seed_s3', '--put', '2026-11-02'], { ok: true });
    await etl('run8', '8:03', '2026-11-02', { ok: true });
    await py('test3', '8:04', ['-m', 'pytest'], { ok: true });

    /* ---- 5 on Cloud Run: the same container's code with the job's variables (JSON logs), the run log */
    clockBase = '8:16';
    const cr = await run.proc(PY, ['-m', 'etl.main', '--date', '2026-11-03'], { env: { CLOUD_RUN_JOB: 'mihon-etl-daily', CLOUD_RUN_EXECUTION: 'mihon-etl-daily-6q8vz', CLOUD_RUN_TASK_ATTEMPT: '0' } });
    if (cr.code !== 0) throw new Error('cloud run style run failed\n' + cr.raw);
    const json = cr.raw.split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
    const jr = await run.proc(PY, ['-c', [
      'import json, sys; sys.path.insert(0, ".")',
      'from tools.bq_local import BQLocal',
      'b = BQLocal()',
      'cols, rows = b.execute("SELECT run_id, execution, target_date, status, orders, shipments, error FROM `mihon-dwh-dev.ops.job_runs` ORDER BY started_at")',
      'print(json.dumps({"cols": cols, "rows": [[str(v) if v is not None else None for v in r] for r in rows]}, ensure_ascii=False))',
    ].join('\n')]);
    run.META.console = { logs: json, runs: JSON.parse(jr.raw), ms: cr.ms };
    await bq('runs2', '8:20', ['query', '-e', 'SELECT execution, target_date, status, orders, shipments FROM `mihon-dwh-dev.ops.job_runs` ORDER BY started_at'], { ok: true });
  } finally {
    stop(api); stop(s3); stop(hook);
  }
  run.write('data-etl-cloudrun');
}
main().catch((e) => { console.error(e); process.exit(1); });
