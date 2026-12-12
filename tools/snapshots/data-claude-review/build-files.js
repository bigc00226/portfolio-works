/*
 * public/videos/data-claude-review/js/files.js — what VS Code shows and types in the video, from the real project
 * (project/ + stages.js): the code on screen is the code that ran (capture.js).
 *
 *   node tools/snapshots/data-claude-review/build-files.js
 *
 * Stage 0 (as first written): the MCP server that writes, the hook that only reads the text; tests/test_mcp.py as
 * committed before the video (stage -1: call() only). The person types the MCP server's tests, then the fixes (the MCP server, the hook's test and the hook, CLAUDE.md's rule 4); sql/mart/store_sales_monthly.sql is written and then
 * edited by Claude Code (typed.martV1 / martV2, and the line diff Claude Code shows for its edit). seed/ (git-ignored)
 * appears when devtools/make_seed.py runs.
 */
const fs = require('fs');
const L = require('../_data/lib');
const ST = require('./stages');

const lines = (s) => s.replace(/\n$/, '').split('\n');
const SEED = 'C:/Users/Administrator/Documents/movie-work/data-claude-review/mihon-analytics/seed/';
const head = (f, n) => fs.readFileSync(SEED + f, 'utf8').replace(/\r\n/g, '\n').split('\n').slice(0, n).join('\n') + '\n';

/** a line diff (LCS) of a → b: [{ t: ' ' | '-' | '+', a, b, s }] with 1-based line numbers */
function diff(a, b) {
  const A = lines(a), B = lines(b);
  const n = A.length, m = B.length;
  const T = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = A[i] === B[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) { out.push({ t: ' ', a: i + 1, b: j + 1, s: A[i] }); i++; j++; }
    else if (i < n && (j >= m || T[i + 1][j] >= T[i][j + 1])) { out.push({ t: '-', a: i + 1, s: A[i] }); i++; }
    else { out.push({ t: '+', b: j + 1, s: B[j] }); j++; }
  }
  return out;
}

const MART_V2 = ST.finished(ST.MART);
L.buildFiles('data-claude-review', ST, {
  skip: [/^tools\/bq_local\.py$/, /^sql\/mart\//, /^tests\/test_mcp\.py$/],
  extraFiles: {
    'tools/bq_local.py': ST.text('tools/bq_local.py', 0),
    [ST.MTEST]: ST.text(ST.MTEST, -1),
  },
  typed: {
    mcpTest: lines(ST.MTEST_OK.slice(1)),
    openOk: lines(ST.OPEN_OK),
    guard: lines(ST.GUARD_OK),
    caseOk: lines(ST.CASE_OK),
    hookImp: lines(ST.HOOK_IMP_OK).slice(2),
    hookBody: lines(ST.HOOK_BODY_OK),
    rule4: lines(ST.RULE4),
    martV1: ST.MART_V1,
    martV2: MART_V2,
    martDiff: diff(ST.MART_V1, MART_V2),
    previewQ: ST.PREVIEW_Q,
    joinBad: ST.JOIN_Q_BAD,
    joinOk: ST.JOIN_Q_OK,
    seedOrders: head('orders.csv', 40),
    commitMsg: ST.COMMIT_MSG,
  },
  want: {
    [ST.MTEST]: ST.text(ST.MTEST, 0),
    [ST.MCP]: ST.text(ST.MCP, 1),
    [ST.GTEST]: ST.text(ST.GTEST, 3),
    [ST.HOOK]: ST.text(ST.HOOK, 4),
    [ST.RULES]: ST.text(ST.RULES, 5),
  },
  openDirs: ['.claude', '.claude/hooks', 'mcp_server', 'tests'],
  extraDirs: ['.venv'],
});
