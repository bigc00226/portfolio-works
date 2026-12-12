/*
 * The REAL runs of the data-quality-watch video (a self-developed demo with fictional data): the checks in project/
 * (Python 3.12) against the local check of BigQuery (tools/bq_local.py) with a fictional DWH and job history
 * (devtools/make_dwh.py), Slack's webhook = devtools/mock_webhook.py (4795), run in a working folder at each stage of the
 * video (stages.js).
 *
 *   node tools/snapshots/data-quality-watch/capture.js [working folder]
 *
 * The clock: bq_local's CURRENT_TIMESTAMP() / CURRENT_DATE() are the video's time of each command (BQ_NOW, Japan time) —
 * what BigQuery returns at that moment. The working folder's path → C:\dev\mihon-dq-watch.
 * Writes public/videos/data-quality-watch/js/runs.js (RUNS.meta.console: the tables and three queries for the console).
 */
const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');
const L = require('../_data/lib');
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/data-quality-watch/mihon-dq-watch');
const PY = path.join(WORK, '.venv', 'Scripts', 'python.exe');
const CONSOLE = path.join(WORK, 'data', 'console.json');
const ENV = { PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1' };
const run = L.runner({ work: WORK, shown: 'C:\\dev\\mihon-dq-watch', env: ENV });
const now = (hhmm) => `2026-11-15 ${hhmm.padStart(5, '0')}:20+09:00`;
const py = (key, hhmm, args, o = {}) => run.cmd(key, hhmm, PY, args, { ...o, env: { BQ_NOW: now(hhmm) } });
const dq = (key, hhmm, args, o = {}) => py(key, hhmm, ['-m', 'dqwatch.main', ...args], o);
const consoleData = (...args) => run.proc(PY, [path.join(__dirname, '../_data/console_data.py'), CONSOLE, ...args]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* the webhook's receiver in a terminal of its own */
function server(exe, args, ready) {
  return new Promise((resolve, reject) => {
    const p = spawn(exe, args, { cwd: WORK, env: { ...process.env, ...ENV }, windowsHide: true });
    const s = { p, buf: '' };
    p.stdout.on('data', (d) => (s.buf += d));
    p.stderr.on('data', (d) => (s.buf += d));
    const t0 = Date.now();
    const tick = setInterval(() => {
      if (ready.test(s.buf)) { clearInterval(tick); setTimeout(() => resolve(s), 400); } else if (Date.now() - t0 > 30000) { clearInterval(tick); reject(new Error('did not start:\n' + s.buf)); }
    }, 200);
  });
}
const stop = (s) => { try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } };
const since = async (key, s, at, hhmm) => { await wait(500); return run.record(key, s.buf.slice(at), hhmm); };

const JOBS = 'FROM `region-asia-northeast1`.INFORMATION_SCHEMA.JOBS';

async function main() {
  ST.apply(0, WORK);
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  fs.copyFileSync(path.join(WORK, '.env.example'), path.join(WORK, '.env'));
  const hook = await server(PY, ['devtools/mock_webhook.py'], /受け口/);
  try {
    run.record('hookStart', hook.buf, '7:13');

    /* ---- 1 the fictional DWH, the results' table */
    await py('make1', '7:14', ['-m', 'devtools.make_dwh'], { ok: true });
    await py('ddl1', '7:14', ['tools/bq_local.py', 'apply', 'sql/ddl/ops.sql'], { ok: true });

    /* ---- 2 the volume check: day before vs the same weekday */
    await dq('back1', '7:24', ['backtest', 'raw_ec.orders', '--to', '2026-11-14', '--days', '28'], { ok: true });
    ST.apply(1, WORK);
    await dq('back2', '7:31', ['backtest', 'raw_ec.orders', '--to', '2026-11-14', '--days', '28'], { ok: true });
    await dq('back3', '7:32', ['backtest', 'raw_carrier.shipments', '--to', '2026-11-14', '--days', '28'], { ok: true });

    /* ---- 3 the arrival: the day in UTC */
    let at = hook.buf.length;
    await dq('chk1', '7:38', ['checks'], { ok: true });
    await py('skip1', '7:42', ['-m', 'devtools.make_dwh', '--skip-load', '2026-11-15'], { ok: true });
    await dq('chk2', '7:43', ['checks'], { ok: true });
    await since('hook2', hook, at, '7:43');
    ST.apply(2, WORK);
    at = hook.buf.length;
    await dq('chk3', '7:50', ['checks'], { ok: true });
    await since('hook3', hook, at, '7:50');
    await py('make2', '7:53', ['-m', 'devtools.make_dwh'], { ok: true });
    await dq('chk4', '7:54', ['checks'], { ok: true });

    /* ---- 4 the cost by user */
    at = hook.buf.length;
    await dq('cost1', '8:10', ['cost'], { ok: true });
    await since('hook4', hook, at, '8:10');
    ST.apply(3, WORK);
    at = hook.buf.length;
    await dq('cost2', '8:21', ['cost'], { ok: true });
    await since('hook5', hook, at, '8:21');
    at = hook.buf.length;
    await dq('all1', '8:24', [], { ok: true });
    await since('hook6', hook, at, '8:24');
    if (run.RUNS.hook2.html.length) throw new Error('chk2 should not notify (the day is 11/13 in UTC)');

    /* ---- 5 the console's data */
    fs.writeFileSync(path.join(WORK, 'data', 'results.sql'), [
      '-- 今朝のチェックの結果（実行ごと）',
      'SELECT',
      '  DATETIME(run_at, "Asia/Tokyo") AS run_at_jst,',
      '  target_date,',
      '  COUNTIF(ok) AS ok,',
      '  COUNTIF(NOT ok) AS failed,',
      '  STRING_AGG(IF(ok, NULL, CONCAT(check_name, " ", table_name)), "、") AS failures',
      'FROM `mihon-dwh-dev.ops.dq_results`',
      'GROUP BY run_at_jst, target_date',
      'ORDER BY run_at_jst',
      '',
    ].join('\n'));
    fs.writeFileSync(path.join(WORK, 'data', 'etl.sql'), [
      '-- 取り込みのジョブ（11/14）',
      'SELECT',
      '  job_id,',
      '  statement_type,',
      '  parent_job_id,',
      '  ROUND(total_bytes_billed / POW(1024, 3), 2) AS gib',
      JOBS,
      'WHERE user_email = "etl-runner@mihon-dwh-dev.iam.gserviceaccount.com"',
      '  AND DATE(creation_time, "Asia/Tokyo") = "2026-11-14"',
      'ORDER BY creation_time',
      '',
    ].join('\n'));
    fs.writeFileSync(path.join(WORK, 'data', 'promo.sql'), [
      '-- 販促ダッシュボードのクエリ（11/14・課金の多い順）',
      'SELECT',
      '  creation_time,',
      '  ROUND(total_bytes_billed / POW(1024, 3), 2) AS gib,',
      '  query',
      JOBS,
      'WHERE user_email = "looker-promo@mihon-dwh-dev.iam.gserviceaccount.com"',
      '  AND DATE(creation_time, "Asia/Tokyo") = "2026-11-14"',
      '  AND total_bytes_billed > 0',
      'ORDER BY total_bytes_billed DESC',
      'LIMIT 5',
      '',
    ].join('\n'));
    fs.rmSync(CONSOLE, { force: true });
    for (const q of ['etl', 'results', 'promo']) {
      const r = await consoleData('query', q, `data/${q}.sql`);
      if (r.code !== 0) throw new Error(q + '\n' + r.raw);
    }
    const t = await consoleData('tables');
    if (t.code !== 0) throw new Error(t.raw);
    run.META.console = JSON.parse(fs.readFileSync(CONSOLE, 'utf8'));
  } finally {
    stop(hook);
  }
  run.write('data-quality-watch');
}
main().catch((e) => { console.error(e); process.exit(1); });
