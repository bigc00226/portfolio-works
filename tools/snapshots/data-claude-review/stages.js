/*
 * The stages of the data-claude-review project (project/ = the finished code) — the mistakes as first written, then fixed
 * in the order of the video. Used by capture.js (runs the real project at each stage) and build-files.js.
 *
 *  -1  before the video (the repository's first commit): tests/test_mcp.py without its fixture and tests (typed in the
 *      video before the first run)
 *   0  as first written: the MCP server's run_query runs any statement on a read-write database (a DELETE goes through);
 *      the hook only looks for "WHERE" and "order_date" in the text
 *   1  the MCP server is read-only (one SELECT only; the database opened read-only)
 *   2  Claude Code's first version of sql/mart/store_sales_monthly.sql: the month filter wrapped in FORMAT_DATE (all
 *      partitions read) and the orders joined to their lines before SUM(total) (sales 3.76 times the orders')
 *   3  the hook's test gets the FORMAT_DATE case (fails: the hook let it through)
 *   4  the hook checks with the same dry run as tools/review_sql.py (tools/sql_rules.py)
 *   5  CLAUDE.md rule 4: sum an amount at its own table's grain; aggregate before joining a finer table
 *   6  Claude Code's fix of the mart: the lines aggregated per order first, order_date filtered as is
 */
const path = require('path');
const L = require('../_data/lib');

const MCP = 'mcp_server/bq_server.py', HOOK = '.claude/hooks/sql_guard.py', MART = 'sql/mart/store_sales_monthly.sql';
const GTEST = 'tests/test_guard.py', RULES = 'CLAUDE.md', MTEST = 'tests/test_mcp.py';

const OPEN_OK = '    return BQLocal(read_only=True)  # 読み取り専用で開く（書き込む文は DuckDB でもエラー）\n';
const OPEN_BAD = '    return BQLocal()\n';
const GUARD_OK = '    stmts = [s for s in sqlglot.parse(sql, read="bigquery") if s is not None]\n' +
  '    if len(stmts) != 1 or not isinstance(stmts[0], (exp.Select, exp.Union)):\n' +
  '        return "エラー：読み取り専用です（SELECT 文を 1 つだけ実行できます）"\n';

const HOOK_IMP_OK = 'import json\nimport sys\nfrom pathlib import Path\n\nsys.path.insert(0, str(Path(__file__).resolve().parents[2]))\nfrom tools.sql_rules import scan  # noqa: E402\n';
const HOOK_IMP_BAD = 'import json\nimport sys\n';
const HOOK_BODY_OK = '    """決まりに合わない点（なければ空）：tools/review_sql.py と同じく dry run で確かめる"""\n    return scan(sql)[1]\n';
const HOOK_BODY_BAD = '    """決まりに合わない点（なければ空）"""\n' +
  '    if "WHERE" in sql.upper() and "order_date" in sql:  # パーティションの列で絞っている\n' +
  '        return []\n' +
  '    return ["パーティションの列（order_date）で絞っていない"]\n';

const CASE_OK = '    f"SELECT store_code, SUM(total) AS sales FROM {ORDERS} WHERE FORMAT_DATE(\'%Y-%m\', order_date) = \'2026-10\' GROUP BY store_code",\n';
const RULE4 = '4. 金額は、その金額を持つテーブルの粒度で合計する。粒度の違うテーブルと結合するときは、先に集計してから結合する\n';

/** Claude Code's first version of the mart (what it wrote at stage 2) */
const MART_V1 = `-- 店舗ごと・月ごとの売上・客数・客単価・点数（2026 年 8〜10 月）
-- grain: store_code, month
-- check: SUM(sales) = SELECT SUM(total) FROM \`mihon-dwh-dev.raw_pos.orders\` WHERE order_date BETWEEN '2026-08-01' AND '2026-10-31'
CREATE OR REPLACE TABLE \`mihon-dwh-dev.mart.store_sales_monthly\` AS
SELECT
  o.store_code,
  s.store_name,
  DATE_TRUNC(o.order_date, MONTH) AS month,
  COUNT(DISTINCT o.order_id) AS orders,
  SUM(o.total) AS sales,
  SUM(i.quantity) AS items,
  ROUND(SUM(o.total) / COUNT(DISTINCT o.order_id)) AS avg_order_value
FROM \`mihon-dwh-dev.raw_pos.orders\` AS o
JOIN \`mihon-dwh-dev.raw_pos.order_items\` AS i ON i.order_id = o.order_id
JOIN \`mihon-dwh-dev.raw_pos.stores\` AS s ON s.store_code = o.store_code
WHERE FORMAT_DATE('%Y-%m', o.order_date) BETWEEN '2026-08' AND '2026-10'
GROUP BY o.store_code, s.store_name, month;
`;

/** the queries Claude Code runs through the MCP server (the first one = the mart's SELECT, to look at the result) */
const PREVIEW_Q = MART_V1.split('\n').slice(4).join('\n').replace(/;\n$/, '\nORDER BY month, o.store_code\nLIMIT 5');
const JOIN_Q_BAD = `SELECT COUNT(*) AS joined_rows, COUNT(DISTINCT o.order_id) AS orders, SUM(o.total) AS sales_after_join
FROM \`mihon-dwh-dev.raw_pos.orders\` AS o
JOIN \`mihon-dwh-dev.raw_pos.order_items\` AS i ON i.order_id = o.order_id
WHERE FORMAT_DATE('%Y-%m', o.order_date) BETWEEN '2026-08' AND '2026-10'`;
const JOIN_Q_OK = `SELECT COUNT(*) AS joined_rows, COUNT(DISTINCT o.order_id) AS orders, SUM(o.total) AS sales_after_join
FROM \`mihon-dwh-dev.raw_pos.orders\` AS o
JOIN \`mihon-dwh-dev.raw_pos.order_items\` AS i ON i.order_id = o.order_id
WHERE o.order_date BETWEEN '2026-08-01' AND '2026-10-31'
  AND i.order_date BETWEEN '2026-08-01' AND '2026-10-31'`;

/** the MCP server's tests after call(): the copy of the database, the SELECT and the writes (typed in the video) */
const MTEST_FULL = require('fs').readFileSync(path.join(__dirname, 'project', MTEST), 'utf8').replace(/\r\n/g, '\n');
const MTEST_OK = MTEST_FULL.slice(MTEST_FULL.indexOf('\n\n\n@pytest.fixture'));

/** the person's commit at the end */
const COMMIT_MSG = '店舗・月ごとの売上の mart を追加・MCP を読み取り専用に・フックを dry run で確かめる';

const FINISHED_MART = require('fs').readFileSync(path.join(__dirname, 'project', MART), 'utf8').replace(/\r\n/g, '\n');
const VARIANTS = {
  [MCP]: [[1, OPEN_OK, OPEN_BAD], [1, GUARD_OK, '']],
  [MART]: [[6, FINISHED_MART, MART_V1]],
  [GTEST]: [[3, CASE_OK, '']],
  [HOOK]: [[4, HOOK_IMP_OK, HOOK_IMP_BAD], [4, HOOK_BODY_OK, HOOK_BODY_BAD]],
  [RULES]: [[5, RULE4, '']],
  [MTEST]: [[0, MTEST_OK, '\n']],
};

module.exports = {
  ...L.stages(path.join(__dirname, 'project'), VARIANTS, { absent: [[MART, 1]] }),
  MCP, HOOK, MART, GTEST, RULES, MTEST, MTEST_OK, OPEN_OK, GUARD_OK, HOOK_IMP_OK, HOOK_BODY_OK, HOOK_BODY_BAD, CASE_OK, RULE4, MART_V1,
  PREVIEW_Q, JOIN_Q_BAD, JOIN_Q_OK, COMMIT_MSG,
};
