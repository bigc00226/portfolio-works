"""権限と個人情報の決まりを確かめる（CI でも実行）

  1. サービスアカウントに基本ロール（owner / editor / viewer）や管理者ロール（*.admin）を付けない
  2. 個人情報の列（policy/classification.yaml）には、スキーマにポリシータグがある
  3. share（分析用）のテーブルは、個人情報の列をそのまま出さない
"""
import re
import sys

import sqlglot
import yaml
from sqlglot import exp

from iam import ROOT, load, schema


def check_roles(b):
    for x in b["bindings"]:
        member = b["principals"][x["who"]]
        if member.startswith("serviceAccount:") and re.fullmatch(r"roles/(owner|editor|viewer|[a-z]+\.admin)", x["role"]):
            yield f"{x['who']}：{x['role']}（{x["at"]}）— サービスアカウントに基本ロール・管理者ロールは付けない"


def check_tags():
    cls = yaml.safe_load((ROOT / "policy/classification.yaml").read_text(encoding="utf-8"))
    for tag, cols in cls.items():
        for fq in cols:
            table, col = fq.rsplit(".", 1)
            f = next((c for c in schema(table) or [] if c["name"] == col), None)
            if not f or tag not in (f.get("policyTags") or {}).get("names", []):
                yield f"{fq}：ポリシータグ {tag} がない"


def check_share():
    cls = yaml.safe_load((ROOT / "policy/classification.yaml").read_text(encoding="utf-8"))
    pii = {fq.rsplit(".", 1)[1] for cols in cls.values() for fq in cols}
    for f in sorted((ROOT / "sql/share").glob("*.sql")):
        q = sqlglot.parse_one(f.read_text(encoding="utf-8"), read="bigquery").find(exp.Select)
        for e in q.expressions:
            if e.alias_or_name in pii or (isinstance(e.unalias(), exp.Column) and e.unalias().name in pii):
                yield f"{f.relative_to(ROOT).as_posix()}：個人情報の列 {e.unalias().sql('bigquery')} をそのまま出している"


def main():
    b, _ = load()
    problems = 0
    for title, items in [("ロール（iam/bindings.yaml）", check_roles(b)), ("ポリシータグ（schemas/）", check_tags()), ("分析用のテーブル（sql/share/）", check_share())]:
        items = list(items)
        print(f"{'NG' if items else 'OK'}  {title}")
        for i in items:
            print(f"    {i}")
        problems += len(items)
    print(f"問題 {problems} 件" if problems else "問題なし")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
