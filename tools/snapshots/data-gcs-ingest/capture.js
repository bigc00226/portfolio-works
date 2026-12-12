/*
 * The REAL runs of the data-gcs-ingest video (a self-developed demo with fictional data): the Cloud Run function in project/
 * (Python 3.12, functions-framework 3.10.3 — the real local server of Cloud Run functions) receiving CloudEvents from the
 * stand-in of Cloud Storage + Eventarc (devtools/gcs_local.py), loading into the local check of BigQuery (tools/bq_local.py),
 * run in a working folder at each stage of the video (stages.js). The suppliers' files: make_samples.py (fictional).
 *
 *   node tools/snapshots/data-gcs-ingest/capture.js [working folder]
 *
 * The clock: bq_local's CURRENT_TIMESTAMP() and gcs_local's generations are the video's time of each command (data/now.txt
 * through BQ_NOW_FILE, Japan time — the function's server runs the whole evening, so it reads the file each time). The
 * server's own log lines (werkzeug / Flask) carry the real time: replaced with the video's. The working folder's path →
 * C:\dev\mihon-supplier-ingest. Writes public/videos/data-gcs-ingest/js/runs.js (RUNS.meta.console: tables and queries).
 */
const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');
const L = require('../_data/lib');
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/data-gcs-ingest/mihon-supplier-ingest');
const PY = path.join(WORK, '.venv', 'Scripts', 'python.exe');
const FF = path.join(WORK, '.venv', 'Scripts', 'functions-framework.exe');
const NOW = path.join(WORK, 'data', 'now.txt');
const CONSOLE = path.join(WORK, 'data', 'console.json');
const ENV = { PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', BQ_NOW_FILE: NOW };
const run = L.runner({ work: WORK, shown: 'C:\\dev\\mihon-supplier-ingest', env: ENV });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pad = (hhmm) => hhmm.padStart(5, '0');
const at = (hhmm) => fs.writeFileSync(NOW, `2026-11-15 ${pad(hhmm)}:20+09:00\n`);
const py = (key, hhmm, args, o = {}) => { at(hhmm); return run.cmd(key, hhmm, PY, args, o); };
const consoleData = (...args) => run.proc(PY, [path.join(__dirname, '../_data/console_data.py'), CONSOLE, ...args]);
const SERVE = ['--target', 'on_finalize', '--signature-type', 'cloudevent', '--host', '127.0.0.1'];

/* the function's local server in a terminal of its own */
function server() {
  return new Promise((resolve, reject) => {
    const p = spawn(FF, SERVE, { cwd: WORK, env: { ...process.env, ...ENV }, windowsHide: true });
    const s = { p, buf: '' };
    p.stdout.on('data', (d) => (s.buf += d));
    p.stderr.on('data', (d) => (s.buf += d));
    const t0 = Date.now();
    const tick = setInterval(() => {
      if (/Press CTRL\+C to quit/.test(s.buf)) { clearInterval(tick); setTimeout(() => resolve(s), 300); } else if (Date.now() - t0 > 30000) { clearInterval(tick); reject(new Error('did not start:\n' + s.buf)); }
    }, 200);
  });
}
const stop = (s) => { try { execSync(`taskkill /pid ${s.p.pid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* gone */ } };
/** the server's log lines carry the real clock → the video's (the seconds of the command's time) */
const clock = (text, hhmm) => {
  const [h, m] = pad(hhmm).split(':');
  return text
    .replace(/\[\d\d\/\w{3}\/\d{4} \d\d:\d\d:\d\d\]/g, `[15/Nov/2026 ${h}:${m}:20]`)
    .replace(/\[\d{4}-\d\d-\d\d \d\d:\d\d:\d\d,(\d+)\]/g, (_, ms) => `[2026-11-15 ${h}:${m}:20,${ms}]`);
};
const since = async (key, s, from, hhmm) => { await wait(600); return run.record(key, clock(s.buf.slice(from), hhmm), hhmm); };
async function restart(s, key, hhmm) {
  stop(s);
  await wait(800);
  at(hhmm);
  const n = await server();
  run.record(key, clock(n.buf, hhmm), hhmm);
  return n;
}
const UP = (f) => ['-m', 'devtools.gcs_local', 'upload', `samples/${f}`];
const GCS = (what) => ['-m', 'devtools.gcs_local', what];
const QUERY = (f) => ['tools/bq_local.py', 'query', `sql/check/${f}.sql`];
const REPROCESS = (name) => ['-m', 'ingest.reprocess', name];

async function main() {
  ST.apply(0, WORK);
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  fs.mkdirSync(path.join(WORK, 'data'), { recursive: true });
  fs.copyFileSync(path.join(WORK, '.env.example'), path.join(WORK, '.env'));
  fs.rmSync(path.join(WORK, 'samples'), { recursive: true, force: true });
  fs.cpSync(path.join(__dirname, 'samples'), path.join(WORK, 'samples'), { recursive: true });
  at('19:14');
  let srv = await server();
  try {
    run.record('srvStart', clock(srv.buf, '19:14'), '19:14');

    /* ---- 1 the tables, the first file */
    await py('ddl1', '19:15', ['tools/bq_local.py', 'apply', 'sql/ddl/*.sql'], { ok: true });
    let m = srv.buf.length;
    await py('up1', '19:16', UP('sup-a/asn_20261114.csv'), { ok: true });
    await since('srv1', srv, m, '19:16');
    await py('byfile1', '19:17', QUERY('by_file'), { ok: true });

    /* ---- 2 a bad row: the whole file fails (500) → quarantine; the dates Excel writes → reprocess */
    m = srv.buf.length;
    await py('up2', '19:24', UP('sup-a/asn_20261115.csv'), { ok: true });
    await since('srv2', srv, m, '19:24');
    m = srv.buf.length;
    await py('retry1', '19:27', GCS('retry'), { ok: true });
    await since('srv3', srv, m, '19:27');
    ST.apply(1, WORK);
    srv = await restart(srv, 'srvRestart1', '19:31');
    m = srv.buf.length;
    await py('retry2', '19:32', GCS('retry'), { ok: true });
    await since('srv4', srv, m, '19:32');
    await py('quar1', '19:33', QUERY('quarantine'), { ok: true });
    ST.apply(2, WORK);
    srv = await restart(srv, 'srvRestart2', '19:38');
    await py('rep1', '19:39', REPROCESS('sup-a/asn_20261115.csv'), { ok: true });

    /* ---- 3 Shift_JIS */
    m = srv.buf.length;
    await py('up3', '19:48', UP('sup-b/asn_20261115.csv'), { ok: true });
    await since('srv5', srv, m, '19:48');
    await py('quar2', '19:49', QUERY('quarantine'), { ok: true });
    ST.apply(3, WORK);
    srv = await restart(srv, 'srvRestart3', '19:56');
    await py('rep2', '19:57', REPROCESS('sup-b/asn_20261115.csv'), { ok: true });
    await py('byfile2', '19:58', QUERY('by_file'), { ok: true });

    /* ---- 4 the same event twice */
    m = srv.buf.length;
    await py('redeliver1', '20:05', GCS('redeliver'), { ok: true });
    await since('srv6', srv, m, '20:05');
    await py('byfile3', '20:06', QUERY('by_file'), { ok: true });
    ST.apply(4, WORK);
    srv = await restart(srv, 'srvRestart4', '20:12');
    m = srv.buf.length;
    await py('redeliver2', '20:13', GCS('redeliver'), { ok: true });
    await since('srv7', srv, m, '20:13');
    await py('byfile4', '20:14', QUERY('by_file'), { ok: true });

    /* ---- 5 the console's data */
    at('20:20');
    const q = {
      log: [
        '-- 取り込みの記録（今夜の分）',
        'SELECT',
        '  DATETIME(processed_at, "Asia/Tokyo") AS processed_at_jst,',
        '  REPLACE(_file, "gs://mihon-supplier-inbox/", "") AS file,',
        '  how,',
        '  event_id,',
        '  rows_loaded,',
        '  rows_quarantined',
        'FROM `mihon-dwh-dev.ops.ingest_log`',
        'ORDER BY processed_at',
      ],
      supb: [
        '-- 取引先 B の納品予定（Shift_JIS のファイルから）',
        'SELECT po_no, jan, item_name, qty, delivery_date, store_code',
        'FROM `mihon-dwh-dev.raw_supplier.asn`',
        'WHERE _source = "sup-b"',
        'ORDER BY _row',
        'LIMIT 8',
      ],
      open: [
        '-- 未解決の隔離',
        'SELECT',
        '  REPLACE(_file, "gs://mihon-supplier-inbox/", "") AS file,',
        '  _row,',
        '  reason,',
        '  raw',
        'FROM `mihon-dwh-dev.raw_supplier.quarantine`',
        'WHERE resolved_at IS NULL',
      ],
    };
    fs.rmSync(CONSOLE, { force: true });
    for (const [name, sql] of Object.entries(q)) {
      fs.writeFileSync(path.join(WORK, 'data', `${name}.sql`), sql.join('\n') + '\n');
      const r = await consoleData('query', name, `data/${name}.sql`);
      if (r.code !== 0) throw new Error(name + '\n' + r.raw);
    }
    const t = await consoleData('tables');
    if (t.code !== 0) throw new Error(t.raw);
    run.META.console = JSON.parse(fs.readFileSync(CONSOLE, 'utf8'));
  } finally {
    stop(srv);
  }
  run.write('data-gcs-ingest');
}
main().catch((e) => { console.error(e); process.exit(1); });
