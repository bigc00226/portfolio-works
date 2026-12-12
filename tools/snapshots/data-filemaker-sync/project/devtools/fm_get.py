"""Data API の応答をそのまま見る（開発用）

  python -m devtools.fm_get <レイアウト> [--find フィールド=値] [--portal-rows N] [--dateformats N]

--find：その値のレコードを検索（_find・完全一致）。ない場合は先頭の 1 件
--portal-rows：ポータルの行は先頭の N 行だけを表示する（表示だけ。応答はそのまま）
"""
import argparse
import json

from fmsync.fm_client import FileMakerClient


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("layout")
    ap.add_argument("--find")
    ap.add_argument("--portal-rows", type=int, default=3)
    ap.add_argument("--dateformats", type=int)
    a = ap.parse_args()
    fmt = {} if a.dateformats is None else {"dateformats": a.dateformats}
    with FileMakerClient() as fm:
        if a.find:
            field, value = a.find.split("=", 1)
            r = fm.http.post(f"{fm.base}/layouts/{a.layout}/_find", json={"query": [{field: "==" + value}], **fmt},
                             headers={"Authorization": f"Bearer {fm.token}"})
            res = fm._check(r)
        else:
            res = fm._get(f"/layouts/{a.layout}/records", {"_limit": 1, **fmt})
    hidden = {}
    for rec in res["data"]:
        for name, rows in rec.get("portalData", {}).items():
            if len(rows) > a.portal_rows:
                hidden[name] = len(rows) - a.portal_rows
                rec["portalData"][name] = rows[: a.portal_rows]
    print(json.dumps(res, ensure_ascii=False, indent=2))
    for name, n in hidden.items():
        print(f"（ポータル「{name}」の残り {n} 行は表示を省略）")


if __name__ == "__main__":
    main()
