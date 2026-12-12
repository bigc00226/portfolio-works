"""iam/bindings.yaml を gcloud / bq のコマンドにする（--run で実行。既定は表示だけ）

  python tools/apply_iam.py
"""
import subprocess
import sys

from iam import load


def commands(b):
    p = b["project"]
    for x in b["bindings"]:
        m, role, on = b["principals"][x["who"]], x["role"], x["at"]
        if on == "project":
            yield f"gcloud projects add-iam-policy-binding {p} --member={m} --role={role} --condition=None"
        elif on.startswith("dataset:"):
            yield f"bq query --nouse_legacy_sql 'GRANT `{role}` ON SCHEMA `{p}.{on[8:]}` TO \"{m}\"'"
        elif on.startswith("secret:"):
            yield f"gcloud secrets add-iam-policy-binding {on[7:]} --project={p} --member={m} --role={role}"
        elif on.startswith("policytag:"):
            yield f"# ポリシータグ {on[10:]}：Data Catalog の分類（個人情報）で {m} に {role}"


def main(argv):
    b, _ = load()
    for c in commands(b):
        print(c)
        if "--run" in argv and not c.startswith("#"):
            subprocess.run(c, shell=True, check=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
