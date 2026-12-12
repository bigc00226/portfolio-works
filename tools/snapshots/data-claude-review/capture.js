/*
 * The REAL runs of the data-claude-review video (a self-developed demo with fictional data): the project in project/
 * (Python 3.12: the MCP server on the official MCP Python SDK, called over stdio like Claude Code does; the PreToolUse hook
 * given the same JSON on stdin; the SQL review; BigQuery's SQL checked locally by tools/bq_local.py) run in a working folder
 * at each stage of the video (stages.js).
 *
 *   node tools/snapshots/data-claude-review/capture.js [working folder]
 *
 * The working folder (default movie-work/data-claude-review/mihon-analytics) holds the .venv (uv venv + requirements.txt).
 * Its path is shown as C:\dev\mihon-analytics; git's author is "dev <dev@example.invalid>". Writes public/videos/data-claude-review/js/runs.js.
 * Claude Code itself is not run: its screen is a reconstruction; the tool results it shows are these runs.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const L = require('../_data/lib');
const ST = require('./stages');

const WORK = path.resolve(process.argv[2] || 'C:/Users/Administrator/Documents/movie-work/data-claude-review/mihon-analytics');
const PY = path.join(WORK, '.venv', 'Scripts', 'python.exe');
const ENV = { PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PY_COLORS: '1', FORCE_COLOR: '1',
  GIT_AUTHOR_NAME: 'dev', GIT_AUTHOR_EMAIL: 'dev@example.invalid', GIT_COMMITTER_NAME: 'dev', GIT_COMMITTER_EMAIL: 'dev@example.invalid' };
const run = L.runner({ work: WORK, shown: 'C:\\dev\\mihon-analytics', env: ENV });
const CONSOLE = path.join(WORK, 'data', 'console.json');
const py = (key, hhmm, args, o = {}) => run.cmd(key, hhmm, PY, args, o);
const mcp = (key, hhmm, ...args) => py(key, hhmm, ['devtools/mcp_call.py', ...args], { ok: true });
const hook = (key, hhmm, sql, ok) => py(key, hhmm, ['.claude/hooks/sql_guard.py'], {
  ok, input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'mcp__bigquery__run_query', tool_input: { sql } }),
});
const git = (...a) => execFileSync('git', a, { cwd: WORK, env: { ...process.env, ...ENV }, stdio: 'pipe' }).toString();
const consoleData = (...args) => run.proc(PY, [path.join(__dirname, '../_data/console_data.py'), CONSOLE, ...args]);

async function main() {
  ST.apply(-1, WORK);
  for (const d of ['data', 'seed', '.git']) fs.rmSync(path.join(WORK, d), { recursive: true, force: true });
  // the repository as it was before the video (the MCP server's tests are written in the video)
  git('init', '-q', '-b', 'main');
  git('config', 'core.autocrlf', 'false');
  git('add', '-A');
  git('commit', '-q', '-m', '分析用 SQL のリポジトリ：ルール・MCP サーバー・フック・レビュー（最初の版）');
  ST.apply(0, WORK);

  /* ---- 2 the MCP server */
  await py('seed1', '10:50', ['devtools/make_seed.py'], { ok: true });
  await py('build1', '10:51', ['build.py'], { ok: true });
  await mcp('mcp1', '10:53', 'list_tables');
  await mcp('mcp2', '10:53', 'describe_table', 'table=raw_pos.orders');
  await py('t1', '10:55', ['-m', 'pytest', 'tests/test_mcp.py'], { ok: false });
  ST.apply(1, WORK);
  await py('t2', '11:00', ['-m', 'pytest', 'tests/test_mcp.py'], { ok: true });

  /* ---- 3 Claude Code writes the mart (its tool calls: the MCP server and the hook, as they ran) */
  await mcp('cDesc2', '11:06', 'describe_table', 'table=raw_pos.order_items');
  await hook('hook0', '11:07', ST.PREVIEW_Q, true);
  await mcp('cRun1', '11:07', 'run_query', `sql=${ST.PREVIEW_Q}`);
  ST.apply(2, WORK);
  await py('rev1', '11:12', ['tools/review_sql.py', ST.MART], { ok: false });

  /* ---- 4 the hook */
  ST.apply(3, WORK);
  await py('t3', '11:20', ['-m', 'pytest', 'tests/test_guard.py'], { ok: false });
  ST.apply(4, WORK);
  await py('t4', '11:24', ['-m', 'pytest', 'tests/test_guard.py'], { ok: true });

  /* ---- 5 the grain: CLAUDE.md, then Claude Code fixes the mart */
  ST.apply(5, WORK);
  await hook('h1', '11:31', ST.JOIN_Q_BAD, false);
  await hook('h2', '11:31', ST.JOIN_Q_OK, true);
  await mcp('cRun2', '11:31', 'run_query', `sql=${ST.JOIN_Q_OK}`);
  ST.apply(6, WORK);
  await py('rev2', '11:34', ['tools/review_sql.py', ST.MART], { ok: true });
  await py('t5', '11:40', ['-m', 'pytest'], { ok: true });
  /* the person reads the diff and commits (Claude Code may not) */
  await run.cmd('status1', '11:41', 'git', ['status', '--short'], { ok: true });
  git('add', '-A');
  await run.cmd('commit1', '11:41', 'git', ['commit', '-m', ST.COMMIT_MSG], { ok: true });
  await consoleData('tables');
  run.META.console = JSON.parse(fs.readFileSync(CONSOLE, 'utf8'));
  run.write('data-claude-review');
}
main().catch((e) => { console.error(e); process.exit(1); });
