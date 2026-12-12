"""この人（サービスアカウント・グループ）は、ここでこれができるか（iam/bindings.yaml と iam/roles.json から）

  python tools/iam_sim.py etl-runner bigquery.datasets.delete dataset:raw_ec
  python tools/iam_sim.py analysts bigquery.tables.getData table:raw_ec.members     列の閲覧制限（ポリシータグ）も見る
"""
import sys

from iam import grants, load, schema


def main(who, perm, resource):
    b, roles = load()
    if who not in b["principals"]:
        print(f"知らないプリンシパル：{who}")
        return 2
    hit = grants(b, roles, who, perm, resource)
    print(f"{who} が {perm}（{resource}）→ {'許可' if hit else '拒否'}")
    for x in hit:
        print(f"  {x['role']}（{x["at"]}）")
    if not hit:
        print("  この権限を含むロールが、ここ（またはその上）に付いていない")
        return 1
    if perm == "bigquery.tables.getData" and resource.startswith("table:"):
        cols = schema(resource[6:]) or []
        tagged = [c for c in cols if c.get("policyTags")]
        denied = [c["name"] for c in tagged
                  if not any(grants(b, roles, who, "datacatalog.categories.fineGrainedGet", f"policytag:{t}")
                             for t in c["policyTags"]["names"])]
        if denied:
            print(f"  ただし列 {', '.join(denied)} は読めない（ポリシータグ：{', '.join(sorted({t for c in tagged for t in c['policyTags']['names']}))}）")
        elif tagged:
            print(f"  ポリシータグの列（{', '.join(c['name'] for c in tagged)}）も読める")
    return 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:4]))
