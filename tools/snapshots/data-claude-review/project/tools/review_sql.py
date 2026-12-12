"""AI が書いた SQL のレビュー（人が差分を読む前に、機械で確かめられることを確かめる）

  python tools/review_sql.py sql/mart/store_sales_monthly.sql

  1. 書式：sqlfluff（BigQuery の方言。RULES の決まりだけ）
  2. 読み取り量：dry run（tools/sql_rules.py。Claude Code のフックと同じ決まり）
  3. 粒度：ファイルの -- grain: の列で 1 行ずつか（ローカルの検証環境に作って数える）
  4. 突き合わせ：-- check: の左辺（作ったテーブルの合計）と右辺（元のテーブルから数えた値）が同じか
"""
import re
import sys
from pathlib import Path

import sqlfluff
import sqlglot
from sqlglot import exp

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools.bq_local import BQError, BQLocal, human  # noqa: E402
from tools.sql_rules import scan  # noqa: E402

RULES = ["AM04", "RF02", "CP01"]  # 列の数があいまい（SELECT *）・複数のテーブルで列を修飾しない・キーワードの大文字小文字


def review(path: str) -> list[tuple[bool, str, list[str]]]:
    sql = Path(path).read_text(encoding="utf-8")
    out = []
    lint = sqlfluff.lint(sql, dialect="bigquery", rules=RULES)
    out.append((not lint, f"書式（sqlfluff：{'・'.join(RULES)}）", [f"{v['start_line_no']} 行目 {v['code']}：{v['description']}" for v in lint]))

    stmt = sqlglot.parse_one(sql, read="bigquery")
    query = stmt.expression if isinstance(stmt, exp.Create) else stmt
    n, problems = scan(query.sql(dialect="bigquery"))
    out.append((not problems, f"読み取り量（dry run）：{human(n)}", problems))

    target = stmt.find(exp.Table) if isinstance(stmt, exp.Create) else None  # 作るテーブル
    fq = ".".join(p.name for p in target.parts[-2:]) if target is not None else None
    bq = BQLocal()
    try:
        bq.execute(sql)
        grain = re.search(r"^-- grain: (.+)$", sql, re.M)
        if grain and fq:
            cols = grain.group(1).strip()
            rows = bq.execute(f"SELECT COUNT(*) AS n, COUNT(DISTINCT TO_JSON_STRING(STRUCT({cols}))) AS k FROM {fq}")[1][0]
            out.append((rows[0] == rows[1], f"粒度（{cols}）：{rows[0]:,} 行", [] if rows[0] == rows[1] else [f"同じ {cols} の行が {rows[0] - rows[1]:,} 行ある"]))
        for m in re.finditer(r"^-- check: (.+?) = (SELECT .+)$", sql, re.M):
            left = bq.execute(f"SELECT {m.group(1)} FROM {fq}")[1][0][0]
            right = bq.execute(m.group(2))[1][0][0]
            ok = left == right
            detail = [] if ok else [f"{m.group(1)} が {left:,}、元のテーブルからは {right:,}（{left / right:.2f} 倍）"]
            out.append((ok, f"突き合わせ：{m.group(1)} = {right:,}" if ok else f"突き合わせ：{m.group(1)}", detail))
    except BQError as e:
        out.append((False, "実行", [str(e)]))
    finally:
        bq.close()
    return out


def main(paths):
    problems = 0
    for path in paths:
        print(f"レビュー：{path}")
        for ok, title, details in review(path):
            print(f"{'OK' if ok else 'NG'}  {title}")
            for d in details:
                print(f"    {d}")
            problems += 0 if ok else 1
    print(f"問題 {problems} 件" if problems else "問題なし")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
