/*
 * The REAL runs of the data-access-pii video (a self-developed demo with fictional data): the project in project/ (Python
 * 3.12: the access checker, the permission simulator, detect-secrets through pre-commit in a real git repository, the
 * local check of BigQuery's SQL = tools/bq_local.py) run in a working folder at each stage of the video (stages.js).
 *
 *   node tools/snapshots/data-access-pii/capture.js [working folder]
 *
 * The working folder (default movie-work/data-access-pii/mihon-platform) holds the .venv (uv venv + requirements.txt).
 * Its path is shown as C:\dev\mihon-platform. git runs with the venv's Scripts on PATH (as in the activated terminal);
 * the repository's author is "dev <dev@example.invalid>". Writes public/videos/data-access-pii/js/runs.js.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const L = require('../_data/lib');
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/data-access-pii/mihon-platform');
const PY = path.join(WORK, '.venv', 'Scripts', 'python.exe');
const ENV = {
  PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1', FORCE_COLOR: '1', PRE_COMMIT_COLOR: 'always',
  PRE_COMMIT_HOME: path.join(WORK, '..', 'pre-commit-cache'),
  GIT_AUTHOR_NAME: 'dev', GIT_AUTHOR_EMAIL: 'dev@example.invalid', GIT_COMMITTER_NAME: 'dev', GIT_COMMITTER_EMAIL: 'dev@example.invalid',
};
const PATH_KEY = Object.keys(process.env).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
ENV[PATH_KEY] = path.join(WORK, '.venv', 'Scripts') + ';' + process.env[PATH_KEY];
const run = L.runner({ work: WORK, shown: 'C:\\dev\\mihon-platform', env: ENV });
const CONSOLE = path.join(WORK, 'data', 'console.json');
const py = (key, hhmm, args, o = {}) => run.cmd(key, hhmm, PY, args, o);
const sim = (key, hhmm, ...a) => py(key, hhmm, ['tools/iam_sim.py', ...a], { ok: null });
const git = (...a) => execFileSync('git', a, { cwd: WORK, env: { ...process.env, ...ENV }, stdio: 'pipe' }).toString();
const consoleData = (...args) => run.proc(PY, [path.join(__dirname, '../_data/console_data.py'), CONSOLE, ...args]);
async function commit(key, hhmm, msg, ok) {
  git('add', '-A');
  await run.cmd(key, hhmm, 'git', ['commit', '-m', msg], { ok });
}

async function main() {
  ST.apply(0, WORK);
  for (const d of ['data', 'seed', '.git', '.env']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
  // the repository as it was before the video: everything but the ETL's settings (new work), then the hook
  git('init', '-q', '-b', 'main');
  git('config', 'core.autocrlf', 'false');
  git('add', '-A', '--', '.', ':!etl');
  git('commit', '-q', '-m', '権限と個人情報の設定（最初の版）');
  await run.proc(path.join(WORK, '.venv', 'Scripts', 'pre-commit.exe'), ['install']);

  /* ---- 2 least privilege */
  await sim('sim1', '7:06', 'etl-runner', 'bigquery.datasets.delete', 'dataset:raw_ec');
  await sim('sim2', '7:07', 'etl-runner', 'bigquery.tables.delete', 'table:share.members');
  await py('chk1', '7:08', ['tools/check_access.py'], { ok: false });
  ST.apply(1, WORK);
  await sim('sim3', '7:14', 'etl-runner', 'bigquery.jobs.create', 'project');
  await sim('sim4', '7:14', 'etl-runner', 'bigquery.datasets.delete', 'dataset:raw_ec');
  await py('chk2', '7:15', ['tools/check_access.py'], { ok: true });

  /* ---- 3 the password */
  await commit('commit1', '7:23', '取り込みのサービスアカウントを最小権限に・基幹の接続設定', false);
  ST.apply(2, WORK);
  fs.writeFileSync(path.join(WORK, '.env'), 'MYSQL_HOST=127.0.0.1\nSECRET_MYSQL_ETL_PASSWORD=dev-only-password\n');
  await py('cfg1', '7:31', ['-c', "import etl.config as c; print(c.MYSQL_HOST, c.MYSQL_USER, '*' * len(c.MYSQL_PASSWORD))"], { ok: true });
  await commit('commit2', '7:32', '取り込みのサービスアカウントを最小権限に・基幹のパスワードは Secret Manager から', true);
  await run.cmd('status1', '7:33', 'git', ['status', '--short', '--ignored'], { ok: true });

  /* ---- 4 the personal data's columns */
  await py('seed1', '7:40', ['devtools/make_seed.py'], { ok: true });
  await py('build1', '7:41', ['build.py'], { ok: true });
  await sim('sim5', '7:43', 'analysts', 'bigquery.tables.getData', 'table:raw_ec.members');
  await sim('sim6', '7:43', 'pii-readers', 'bigquery.tables.getData', 'table:raw_ec.members');
  await py('q0', '7:44', ['tools/bq_local.py', 'query', '-e', 'SELECT * FROM `mihon-dwh-dev.share.members` ORDER BY registered_on LIMIT 3'], { ok: true });
  await py('t1', '7:45', ['-m', 'pytest', 'tests/test_reidentification.py'], { ok: false });
  ST.apply(3, WORK);
  await py('build2', '7:53', ['build.py'], { ok: true });
  await py('t2', '7:54', ['-m', 'pytest', 'tests/test_reidentification.py'], { ok: true });
  await py('q1', '7:54', ['tools/bq_local.py', 'query', '-e', 'SELECT * FROM `mihon-dwh-dev.share.members` ORDER BY registered_on LIMIT 3'], { ok: true });
  await consoleData('tables');
  const cdata = JSON.parse(fs.readFileSync(CONSOLE, 'utf8'));

  /* ---- 5 all checks, the commands, the commit */
  await py('t3', '8:00', ['-m', 'pytest'], { ok: true });
  await py('chk3', '8:01', ['tools/check_access.py'], { ok: true });
  await py('apply1', '8:01', ['tools/apply_iam.py'], { ok: true });
  await commit('commit3', '8:02', '分析用の会員の鍵を乱数のトークンに（メールアドレスのハッシュをやめる）', true);

  run.META.console = cdata;
  run.write('data-access-pii');
}
main().catch((e) => { console.error(e); process.exit(1); });
