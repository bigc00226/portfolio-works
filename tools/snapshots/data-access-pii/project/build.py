"""ローカルの検証環境（tools/bq_local.py）に作る：データセット → raw_ec（seed）→ pii → share

  python build.py
"""
import sys
from pathlib import Path

from tools.bq_local import BQError, BQLocal

STEPS = ["sql/ddl/00_datasets.sql", "sql/ddl/10_raw_ec.sql", "seed", "sql/pii/member_tokens.sql", "sql/share/members.sql"]


def main():
    bq = BQLocal()
    try:
        for s in STEPS:
            if s == "seed":
                n = bq.load_csv("raw_ec.members", "seed/members.csv", replace=True)
                print(f"raw_ec.members      {n:>7,} 行  ← seed/members.csv")
                continue
            bq.execute(Path(s).read_text(encoding="utf-8"))
            if "/ddl/" not in s:
                t = f"{Path(s).parent.name}.{Path(s).stem}"
                n = bq.execute(f"SELECT COUNT(*) FROM `mihon-dwh-dev.{t}`")[1][0][0]
                print(f"{t:<20}{n:>7,} 行  ← {s}")
    except BQError as e:
        print(f"エラー：{e}", file=sys.stderr)
        return 1
    finally:
        bq.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
