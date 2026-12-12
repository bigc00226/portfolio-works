/*
 * The REAL runs of the data-sql-modeling video (a self-developed demo with fictional data): the project in project/ (Python
 * 3.12, the local check of BigQuery's SQL = tools/bq_local.py: sqlglot → DuckDB) run in a working folder at each stage of
 * the video (stages.js). Every command's output and every number its BigQuery console shows comes from these runs.
 *
 *   node tools/snapshots/data-sql-modeling/capture.js [working folder]
 *
 * The working folder (default movie-work/data-sql-modeling/mihon-customer) holds the project's .venv (uv venv +
 * requirements.txt). Its path is shown as C:\dev\mihon-customer. Writes public/videos/data-sql-modeling/js/runs.js.
 */
const fs = require('fs');
const path = require('path');
const L = require('../_data/lib');
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/data-sql-modeling/mihon-customer');
const PY = path.join(WORK, '.venv', 'Scripts', 'python.exe');
const run = L.runner({ work: WORK, shown: 'C:\\dev\\mihon-customer', env: { PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1', FORCE_COLOR: '1' } });
const CONSOLE = path.join(WORK, 'data', 'console.json');
const py = (key, hhmm, args, o = {}) => run.cmd(key, hhmm, PY, args, o);
const bq = (key, hhmm, args, o = {}) => py(key, hhmm, ['tools/bq_local.py', ...args], o);
const consoleData = (...args) => run.proc(PY, [path.join(__dirname, '../_data/console_data.py'), CONSOLE, ...args]);

const DATES = "SELECT store_code, MIN(issued_on) AS example, COUNT(*) AS cards FROM `mihon-dwh-dev.raw_pos.cards` WHERE SAFE.PARSE_DATE('%Y-%m-%d', issued_on) IS NULL GROUP BY store_code ORDER BY store_code";
const KPI = 'SELECT * FROM `mihon-dwh-dev.mart.customer_kpi_monthly` ORDER BY month';
const ONE = `-- 名寄せの例：EC の会員とカード 2 枚が 1 人の顧客に
SELECT source, source_id, customer_id, kana_norm, phone_norm, registered_on
FROM \`mihon-dwh-dev.int.customer_map\`
WHERE customer_id = (
  SELECT customer_id FROM \`mihon-dwh-dev.int.customer_map\`
  GROUP BY customer_id
  HAVING COUNT(*) = 3 AND COUNTIF(source = 'EC') = 1
  ORDER BY customer_id
  LIMIT 1
)
ORDER BY registered_on
`;
const KPI_CON = '-- 顧客の KPI（月次）\nSELECT *\nFROM `mihon-dwh-dev.mart.customer_kpi_monthly`\nORDER BY month\n';

async function main() {
  ST.apply(0, WORK);
  for (const d of ['data', 'seed']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });

  /* ---- 2 stg: the issue date */
  await py('seed1', '20:45', ['devtools/make_seed.py'], { ok: true });
  await py('raw1', '20:46', ['build.py', 'raw'], { ok: true });
  await py('stg0', '20:50', ['build.py', 'stg'], { ok: true });
  await py('t1', '20:51', ['-m', 'pytest', 'tests/test_stg.py'], { ok: false });
  await bq('d1', '20:53', ['query', '-e', DATES], { ok: true });
  ST.apply(1, WORK);
  await py('stg1', '20:57', ['build.py', 'stg'], { ok: true });
  await py('t2', '20:58', ['-m', 'pytest', 'tests/test_stg.py'], { ok: true });

  /* ---- 3 名寄せ: the phone number and kana */
  await py('int0', '21:06', ['build.py', 'int'], { ok: true });
  await py('t3', '21:07', ['-m', 'pytest', 'tests/test_identity.py'], { ok: false });
  await bq('mis1', '21:09', ['query', 'sql/checks/link_mismatch.sql'], { ok: true });
  ST.apply(2, WORK);
  await py('int1', '21:15', ['build.py', 'stg', 'int'], { ok: true });
  await py('t4', '21:16', ['-m', 'pytest', 'tests/test_identity.py'], { ok: true });
  await bq('mis2', '21:17', ['query', 'sql/checks/link_mismatch.sql'], { ok: true });
  fs.mkdirSync(path.join(WORK, 'data'), { recursive: true });
  fs.writeFileSync(path.join(WORK, 'data', 'one.sql'), ONE);
  await consoleData('query', 'one', 'data/one.sql');

  /* ---- 4 the KPI: the fan-out */
  await py('mart0', '21:28', ['build.py', 'mart'], { ok: true });
  await bq('k0', '21:29', ['query', '-e', KPI], { ok: true });
  await py('t5', '21:30', ['-m', 'pytest', 'tests/test_kpi.py'], { ok: false });
  await bq('acc1', '21:32', ['query', 'sql/checks/accounts_per_customer.sql'], { ok: true });
  ST.apply(3, WORK);
  await py('mart1', '21:37', ['build.py', 'mart'], { ok: true });
  await py('t6', '21:38', ['-m', 'pytest', 'tests/test_kpi.py'], { ok: true });
  await bq('k1', '21:39', ['query', '-e', KPI], { ok: true });
  fs.writeFileSync(path.join(WORK, 'data', 'kpi.sql'), KPI_CON);
  await consoleData('query', 'kpi', 'data/kpi.sql');
  await consoleData('tables');
  const cdata = JSON.parse(fs.readFileSync(CONSOLE, 'utf8'));

  /* ---- 5 from scratch */
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  await py('all1', '21:45', ['build.py'], { ok: true });
  await py('all2', '21:46', ['-m', 'pytest'], { ok: true });
  await bq('all3', '21:46', ['tables'], { ok: true });

  run.META.console = cdata;
  run.META.sql = { one: ONE, kpi: KPI_CON };
  run.write('data-sql-modeling');
}
main().catch((e) => { console.error(e); process.exit(1); });
