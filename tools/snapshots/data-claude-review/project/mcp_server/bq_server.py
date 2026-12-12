"""BigQuery（ローカルの検証環境）を Claude Code から調べるための MCP サーバー（読み取り専用）

  .mcp.json から起動する（stdio）。ツール：list_tables・describe_table・dry_run・run_query
"""
import sys
from pathlib import Path

import sqlglot
from mcp.server import MCPServer
from sqlglot import exp

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools.bq_local import BQError, BQLocal, human, table_text  # noqa: E402

server = MCPServer("bigquery")


def open_bq() -> BQLocal:
    return BQLocal(read_only=True)  # 読み取り専用で開く（書き込む文は DuckDB でもエラー）


@server.tool()
def list_tables() -> str:
    """データセットとテーブルの一覧"""
    bq = open_bq()
    try:
        ts = bq.tables()
        w = max((len(t.fq) for t in ts), default=0)
        return "\n".join(f"{t.fq:<{w}}  {t.options.get('description', '')}" for t in ts)
    finally:
        bq.close()


@server.tool()
def describe_table(table: str) -> str:
    """列と型・パーティション分割・クラスタリング・行数（table は dataset.table）"""
    bq = open_bq()
    try:
        ds, name = table.split(".")[-2:]
        t = bq.table(ds, name)
        if not t:
            return f"エラー：テーブル {table} がない"
        cols = bq.columns(ds, name)
        w = max(len(c) for c, _ in cols)
        lines = [f"{t.fq}：{t.options.get('description', '')}"] + [f"  {c:<{w}}  {ty}" for c, ty in cols]
        n = bq.con.execute(f'SELECT count(*) FROM "{ds}"."{name}"').fetchone()[0]
        extra = [f"{n:,} 行"]
        if t.partition_col:
            extra.insert(0, f"PARTITION BY {t.partition_expr}（{len(bq.partitions(t.fq)):,} パーティション）")
        if t.cluster_cols:
            extra.insert(1, f"CLUSTER BY {', '.join(t.cluster_cols)}")
        return "\n".join(lines + ["・".join(extra)])
    finally:
        bq.close()


@server.tool()
def dry_run(sql: str) -> str:
    """実行せずに読み取り量を見積もる（テーブルごとの列とパーティション）"""
    bq = open_bq()
    try:
        r = bq.dry_run(sql)
    except BQError as e:
        return f"エラー：{e}"
    finally:
        bq.close()
    lines = [f"このクエリを実行すると {human(r['bytes'])} が処理されます"]
    for t in r["tables"]:
        part = f"パーティション {t['parts']:,}/{t['parts_total']:,}" if t["partitioned"] else "パーティションなし"
        lines.append(f"  {t['table']}：{part}・{human(t['bytes'])}")
    return "\n".join(lines)


@server.tool()
def run_query(sql: str, max_rows: int = 20) -> str:
    """SELECT 文を実行して結果を返す（最大 max_rows 行）"""
    stmts = [s for s in sqlglot.parse(sql, read="bigquery") if s is not None]
    if len(stmts) != 1 or not isinstance(stmts[0], (exp.Select, exp.Union)):
        return "エラー：読み取り専用です（SELECT 文を 1 つだけ実行できます）"
    bq = open_bq()
    try:
        cols, rows = bq.execute(sql)
        return f"{table_text(cols, rows, limit=max_rows)}\n{len(rows):,} 行"
    except BQError as e:
        return f"エラー：{e}"
    finally:
        bq.close()


if __name__ == "__main__":
    server.run()
