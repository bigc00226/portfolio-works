/*
 * The REAL runs of the data-dataform video (a self-developed demo with fictional data): the project in project/ — a
 * Dataform workflow compiled by the real Dataform CLI (@dataform/cli 3.2.1, `dataform compile`) and run on the local
 * stand-in of BigQuery (tools/bq_local.py) by tools/df_local.py, whose SQL comes from the CLI's own Builder
 * (tools/df_plan.js) — run in a working folder at each stage of the video (stages.js).
 *
 *   node tools/snapshots/data-dataform/capture.js [working folder]
 *
 * The working folder (default movie-work/data-dataform/mihon-dataform) holds the project's .venv (uv venv +
 * requirements.txt); its path is shown as C:\dev\mihon-dataform. The CLI is installed next to it
 * (movie-work/data-dataform/cli: npm i @dataform/cli@3.2.1) and put on PATH as `dataform`. The folder is a git
 * repository (git init here; author dev@example.invalid, dates = the video's times). Nothing is pushed: the GitHub
 * Actions screen is a reconstruction showing the logs of the same steps run here (RUNS.meta.ci).
 * Writes public/videos/data-dataform/js/runs.js (RUNS.meta.console: the BigQuery tables and a query).
 */
const fs = require('fs');
const path = require('path');
const L = require('../_data/lib');
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/data-dataform/mihon-dataform');
const CLI_BIN = path.resolve(WORK, '../cli/node_modules/.bin');
const PY = path.join(WORK, '.venv', 'Scripts', 'python.exe');
const PATH_KEY = Object.keys(process.env).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
const ENV = { PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', FORCE_COLOR: '1', [PATH_KEY]: `${CLI_BIN};${process.env[PATH_KEY]}` };
const run = L.runner({ work: WORK, shown: 'C:\\dev\\mihon-dataform', env: ENV });
const CONSOLE = path.join(WORK, 'data', 'console.json');
const DATAFORM = path.join(CLI_BIN, 'dataform.cmd');

const py = (key, hhmm, args, o = {}) => run.cmd(key, hhmm, PY, args, o);
const df = (key, hhmm, args, o = {}) => py(key, hhmm, ['tools/df_local.py', ...args], o);
const compile = (key, hhmm, o = {}) => run.cmd(key, hhmm, DATAFORM, ['compile'], { shell: true, ...o });
const consoleData = (...args) => run.proc(PY, [path.join(__dirname, '../_data/console_data.py'), CONSOLE, ...args]);
const when = (hhmm) => `2026-11-14T${hhmm.padStart(5, '0')}:00+09:00`;
const git = (key, hhmm, args, o = {}) => run.cmd(key, hhmm, 'git', args, { env: { GIT_AUTHOR_DATE: when(hhmm), GIT_COMMITTER_DATE: when(hhmm) }, ...o });
const quiet = (args, hhmm) => run.proc('git', args, { env: { GIT_AUTHOR_DATE: when(hhmm), GIT_COMMITTER_DATE: when(hhmm) } });

const KPI_SQL = `-- 日別の売上（直近 14 日）
SELECT
  order_date,
  orders,
  sales,
  avg_order_value,
  cancelled,
  cancel_rate
FROM \`mihon-dwh-dev.marts.kpi_daily_sales\`
WHERE order_date >= '2026-10-31'
ORDER BY order_date DESC
`;

async function main() {
  fs.rmSync(path.join(WORK, '.git'), { recursive: true, force: true });
  fs.rmSync(path.join(WORK, 'data'), { recursive: true, force: true });
  ST.apply(0, WORK);
  await quiet(['init', '-q', '-b', 'main'], '19:40');
  await quiet(['config', 'user.name', 'mihon-dev'], '19:40');
  await quiet(['config', 'user.email', 'dev@example.invalid'], '19:40');
  await quiet(['config', 'core.autocrlf', 'false'], '19:40');
  await quiet(['add', '-A'], '19:40');
  await quiet(['commit', '-q', '-m', 'Dataform のワークフロー（注文・日別の売上）'], '19:40');

  /* ---- 1 the data, compile */
  await py('seed1', '20:00', ['devtools/make_raw.py'], { ok: true });
  await compile('compile1', '20:01', { ok: true });

  /* ---- 2 the assertions: raw gets an order again on every update */
  await df('run1', '20:03', ['run'], { ok: false });
  await df('planA', '20:04', ['plan', 'staging_stg_orders_assertions_uniqueKey_0'], { ok: true });
  await py('kpi1', '20:05', ['tools/bq_local.py', 'query', 'sql/check/kpi_vs_raw.sql'], { ok: true });
  ST.apply(1, WORK);
  await df('run2', '20:09', ['run'], { ok: false });
  ST.apply(2, WORK);
  await df('run3', '20:13', ['run', '--full-refresh'], { ok: true });
  await py('kpi2', '20:14', ['tools/bq_local.py', 'query', 'sql/check/kpi_vs_raw.sql'], { ok: true });

  /* ---- 3 the incremental table: the next nights */
  await py('night1', '20:20', ['devtools/make_raw.py', '--add-night', '2026-11-13'], { ok: true });
  await df('run4', '20:21', ['run'], { ok: false });
  await df('plan1', '20:23', ['plan', 'fct_orders'], { ok: true });
  ST.apply(3, WORK);
  await df('plan2', '20:27', ['plan', 'fct_orders'], { ok: true });
  await df('run5', '20:28', ['run', '--full-refresh'], { ok: true });
  await py('night2', '20:30', ['devtools/make_raw.py', '--add-night', '2026-11-14'], { ok: true });
  await df('run6', '20:31', ['run'], { ok: true });
  await py('kpi3', '20:32', ['tools/bq_local.py', 'query', 'sql/check/kpi_vs_raw.sql'], { ok: true });
  await quiet(['commit', '-q', '-am', '注文の重複を直す（最新の行・uniqueKey・アサーションを待つ）'], '20:36');

  /* ---- 4 CI: the sales without the shipping fee */
  ST.apply(4, WORK);
  await compile('compile2', '20:44', { ok: true });
  await git('git1', '20:45', ['switch', '-c', 'sales-without-shipping'], { ok: true });
  await git('git2', '20:45', ['commit', '-am', '売上から送料を除く'], { ok: true });
  await compile('ci12', '20:46', { ok: true });
  await df('run7', '20:50', ['run', '--full-refresh'], { ok: false });
  ST.apply(5, WORK);
  await df('empty1', '20:55', ['run', '--empty'], { ok: false });
  await git('git3', '20:56', ['commit', '-am', 'CI：空のテーブルで実行する'], { ok: true });
  await compile('ci13', '20:57', { ok: true });
  await df('ci13e', '20:57', ['run', '--empty'], { ok: false });
  ST.apply(6, WORK);
  await df('empty2', '21:00', ['run', '--empty'], { ok: true });
  await df('run8', '21:01', ['run'], { ok: true });
  await git('git4', '21:02', ['commit', '-am', 'KPI も送料を除いた金額で'], { ok: true });
  await compile('ci14', '21:03', { ok: true });
  await df('ci14e', '21:03', ['run', '--empty'], { ok: true });
  run.META.ci = {
    12: { sha: (await quiet(['rev-parse', '--short', 'HEAD~2'], '21:03')).raw.trim(), at: '20:46', msg: '売上から送料を除く' },
    13: { sha: (await quiet(['rev-parse', '--short', 'HEAD~1'], '21:03')).raw.trim(), at: '20:57', msg: 'CI：空のテーブルで実行する' },
    14: { sha: (await quiet(['rev-parse', '--short', 'HEAD'], '21:03')).raw.trim(), at: '21:03', msg: 'KPI も送料を除いた金額で' },
  };

  /* ---- 5 the console's data */
  fs.writeFileSync(path.join(WORK, 'data', 'kpi.sql'), KPI_SQL);
  await consoleData('query', 'kpi', 'data/kpi.sql');
  await consoleData('tables');
  run.META.console = JSON.parse(fs.readFileSync(CONSOLE, 'utf8'));
  run.META.sql = { kpi: KPI_SQL };
  run.write('data-dataform');
}
main().catch((e) => { console.error(e); process.exit(1); });
