"""SQL の決まり（CLAUDE.md「SQL の書き方」の 1）を dry run で確かめる。tools/review_sql.py と Claude Code のフックが使う"""
from tools.bq_local import BQError, BQLocal, human

LIMIT = 1024**3  # 1 回のクエリの読み取り量の上限（1 GB）


def scan(sql: str) -> tuple[int, list[str]]:
    """(見積もった読み取り量, 決まりに合わない点)：パーティション分割したテーブルの全期間を読む・上限を超える"""
    bq = BQLocal(read_only=True)
    try:
        r = bq.dry_run(sql)
    except BQError as e:
        return 0, [f"dry run のエラー：{e}"]
    finally:
        bq.close()
    problems = [f"{t['table']} の全期間を読む（パーティション {t['parts']:,}/{t['parts_total']:,}）"
                for t in r["tables"] if t["partitioned"] and t["parts"] == t["parts_total"]]
    if r["bytes"] > LIMIT:
        problems.append(f"読み取り量 {human(r['bytes'])} が上限 {human(LIMIT)} を超える")
    return r["bytes"], problems
