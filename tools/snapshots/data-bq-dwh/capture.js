/*
 * The REAL runs of the data-bq-dwh video (a self-developed demo with fictional data): the project in project/ (Python 3.12,
 * the local check of BigQuery's SQL = tools/bq_local.py: sqlglot → DuckDB, dry run by BigQuery's byte counting) run in a
 * working folder at each stage of the video (stages.js). Every command's output in the video and every number its BigQuery
 * console shows (rows, partitions, bytes, the report's result and error) comes from these runs.
 *
 *   node tools/snapshots/data-bq-dwh/capture.js [working folder]
 *
 * The working folder (default movie-work/data-bq-dwh/mihon-dwh) holds the project's .venv (uv venv + requirements.txt) and
 * the dump (make_dump.py → dumps/mihon_core_20261101.sql, 63 MB, fictional). Its path is shown as C:\dev\mihon-dwh.
 * pytest runs with PY_COLORS=1 (the colours VS Code's terminal shows).
 *
 * Writes public/videos/data-bq-dwh/js/runs.js (window.RUNS, with RUNS.meta.console = the console's data).
 */
const fs = require('fs');
const path = require('path');
const L = require('../_data/lib');
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/data-bq-dwh/mihon-dwh');
const PY = path.join(WORK, '.venv', 'Scripts', 'python.exe');
const run = L.runner({ work: WORK, shown: 'C:\\dev\\mihon-dwh', env: { PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1', FORCE_COLOR: '1' } });
const CONSOLE = path.join(WORK, 'data', 'console.json');
const py = (key, hhmm, args, o = {}) => run.cmd(key, hhmm, PY, args, o);
const bq = (key, hhmm, args, o = {}) => py(key, hhmm, ['tools/bq_local.py', ...args], o);
const consoleData = (...args) => run.proc(PY, [path.join(__dirname, 'console_data.py'), CONSOLE, ...args]);
const DUMP = 'dumps/mihon_core_20261101.sql';

async function main() {
  if (!fs.existsSync(path.join(WORK, DUMP))) throw new Error('no dump: python make_dump.py ' + path.join(WORK, DUMP));
  ST.apply(0, WORK);
  for (const d of ['data', 'out']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });

  /* ---- 2 the dump into raw_mysql: the zero date, then Japan time */
  await bq('apply1', '7:10', ['apply', 'sql/ddl/00_datasets.sql', 'sql/ddl/10_raw_mysql.sql'], { ok: true });
  await py('load0', '7:16', ['-m', 'loader.load_core', DUMP, '--local'], { ok: false });
  ST.apply(1, WORK);
  await py('load1', '7:19', ['-m', 'loader.load_core', DUMP, '--local'], { ok: true });
  await bq('apply2', '7:21', ['apply', 'sql/ddl/20_stg.sql'], { ok: true });
  await py('test1', '7:22', ['-m', 'pytest', 'tests/test_raw.py'], { ok: false });
  const csv = fs.readFileSync(path.join(WORK, 'out/orders.csv'), 'utf8');
  run.record('csv1', csv.match(/^1406273,.*$/m)[0].replace(/\r$/, ''), '7:25', { code: 0 }); // Select-String … | % Line
  await bq('q1', '7:26', ['query', '-e', 'SELECT order_id, store_code, ordered_at, order_date FROM `mihon-dwh-dev.stg.orders` WHERE order_id = 1406273'], { ok: true });
  ST.apply(2, WORK);
  await py('load2', '7:31', ['-m', 'loader.load_core', DUMP, '--local'], { ok: true });
  await bq('apply3', '7:33', ['apply', 'sql/ddl/20_stg.sql'], { ok: true });
  await py('test2', '7:34', ['-m', 'pytest', 'tests/test_raw.py'], { ok: true });
  await bq('q2', '7:35', ['query', '-e', 'SELECT order_id, store_code, ordered_at, order_date FROM `mihon-dwh-dev.stg.orders` WHERE order_id = 1406273'], { ok: true });

  /* ---- 3 the mart: partitions and clustering */
  await bq('apply4', '7:52', ['apply', 'sql/ddl/30_mart.sql'], { ok: true });
  await bq('show1', '7:53', ['show', 'mart.sales_daily'], { ok: true });
  await consoleData('tables');

  /* ---- 4 the monthly report: no partition elimination, then a date range */
  await bq('rep0', '8:05', ['query', ST.REPORT, '--param', 'month_start:DATE:2026-10-01'], { ok: false });
  fs.writeFileSync(path.join(WORK, 'data', 'report0.sql'), ST.text(ST.REPORT, 2).replace(/@month_start/g, "DATE '2026-10-01'"));
  await consoleData('query', 'report0', 'data/report0.sql');
  ST.apply(3, WORK);
  await bq('rep1dry', '8:11', ['query', ST.REPORT, '--param', 'month_start:DATE:2026-10-01', '--dry-run'], { ok: true });
  await bq('rep1', '8:11', ['query', ST.REPORT, '--param', 'month_start:DATE:2026-10-01'], { ok: true });
  fs.writeFileSync(path.join(WORK, 'data', 'report1.sql'), ST.text(ST.REPORT, 3).replace(/@month_start/g, "DATE '2026-10-01'"));
  await consoleData('query', 'report1', 'data/report1.sql');
  // the same month from stg.orders (no partition filter required there): FORMAT_DATE() reads every day, a range 31
  await bq('cmp0', '8:14', ['query', '-e', "SELECT store_code, SUM(total_amount) AS amount FROM `mihon-dwh-dev.stg.orders` WHERE FORMAT_DATE('%Y-%m', order_date) = '2026-10' GROUP BY store_code", '--dry-run'], { ok: true });
  await bq('cmp1', '8:14', ['query', '-e', "SELECT store_code, SUM(total_amount) AS amount FROM `mihon-dwh-dev.stg.orders` WHERE order_date BETWEEN '2026-10-01' AND '2026-10-31' GROUP BY store_code", '--dry-run'], { ok: true });
  const cdata = JSON.parse(fs.readFileSync(CONSOLE, 'utf8'));

  /* ---- 5 from scratch: datasets, the dump, stg and mart, the tests */
  for (const d of ['data', 'out']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
  await bq('all1', '8:24', ['apply', 'sql/ddl/00_datasets.sql', 'sql/ddl/10_raw_mysql.sql'], { ok: true });
  await py('all2', '8:24', ['-m', 'loader.load_core', DUMP, '--local'], { ok: true });
  await bq('all3', '8:25', ['apply', 'sql/ddl/20_stg.sql', 'sql/ddl/30_mart.sql'], { ok: true });
  await py('all4', '8:26', ['-m', 'pytest'], { ok: true });
  await bq('all5', '8:27', ['tables'], { ok: true });

  run.META.console = cdata;
  run.write('data-bq-dwh');
}
main().catch((e) => { console.error(e); process.exit(1); });
