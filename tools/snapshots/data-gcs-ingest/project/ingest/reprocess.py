"""隔離した行を、原因を直したあとに取り込み直す

  python -m ingest.reprocess sup-a/asn_20261115.csv    そのファイルの、未解決の隔離
  python -m ingest.reprocess --all                     未解決の隔離をすべて

行ごとの隔離は、いまのスキーマで照らし直して、通った行だけ取り込む（通らない行は隔離のまま）。
ファイル全体の隔離（行番号 0：文字コード・見出し）は、そのファイルを、いまの設定で取り込み直す。
"""
import argparse
import json

from .config import BUCKET, PROJECT, SCHEMAS, source_of
from .load import LOG, LOG_COLS, META, QUARANTINE, ingest_object
from .parse import check_row
from .warehouse import warehouse

GREEN, RED, END = "\033[32m", "\033[31m", "\033[0m"


def open_items(wh, name: str | None):
    where = "" if name is None else "AND STARTS_WITH(_file, @prefix)"
    _, rows = wh.query(f"""
        SELECT _file, _row, raw FROM `{PROJECT}.{QUARANTINE}`
        WHERE resolved_at IS NULL {where}
        ORDER BY _file, _row""", {} if name is None else {"prefix": f"gs://{BUCKET}/{name}#"})
    files = {}
    for file, n, raw in rows:
        files.setdefault(file, []).append((n, raw))
    return files


def resolve(wh, file: str, n: int):
    wh.query(f"UPDATE `{PROJECT}.{QUARANTINE}` SET resolved_at = CURRENT_TIMESTAMP() WHERE _file = @file AND _row = @row",
             {"file": file, "row": n})


def rows_again(file: str, items: list):
    """行ごとの隔離：照らし直して、通った行を取り込む"""
    name, generation = file.removeprefix(f"gs://{BUCKET}/").split("#")
    source, src = source_of(name)
    schema = SCHEMAS[src["table"]]
    cols = [c["name"] for c in schema]
    wh = warehouse()
    try:
        now, ok = wh.now(), []
        for n, raw in items:
            try:
                r = check_row(schema, json.loads(raw))
            except ValueError as e:
                print(f"  {RED}✗{END} {n} 行目  {e}")
                continue
            ok.append((*(r[c] for c in cols), source, file, n, now))
            print(f"  {GREEN}✓{END} {n} 行目 → 取り込み")
        wh.insert(src["table"], cols + META, ok)
        for row in ok:  # 入れてから、解決にする
            resolve(wh, file, row[len(cols) + 2])
        wh.insert(LOG, LOG_COLS, [(now, file, source, None, "再処理", len(ok), len(items) - len(ok))])
    finally:
        wh.close()
    print(f"取り込み {len(ok)} 行・隔離のまま {len(items) - len(ok)} 行")


def file_again(file: str):
    """ファイル全体の隔離：解決にしてから、ファイルをいまの設定で取り込み直す（また読めなければ、新しく隔離される）"""
    wh = warehouse()
    try:
        resolve(wh, file, 0)
    finally:
        wh.close()
    print("  ファイル全体を、いまの設定で取り込み直す")
    name, generation = file.removeprefix(f"gs://{BUCKET}/").split("#")
    ingest_object(BUCKET, name, int(generation), how="再処理")


def main(argv=None):
    ap = argparse.ArgumentParser(prog="python -m ingest.reprocess")
    ap.add_argument("name", nargs="?", help="sup-a/asn_20261115.csv（バケットの中の名前）")
    ap.add_argument("--all", action="store_true")
    args = ap.parse_args(argv)
    if not args.name and not args.all:
        ap.error("ファイルの名前か --all")
    wh = warehouse()
    try:
        files = open_items(wh, None if args.all else args.name)
    finally:
        wh.close()
    if not files:
        print("未解決の隔離はない")
    for file, items in files.items():
        print(f"再処理：{file}（未解決 {len(items)} 行）")
        if items[0][0] == 0:
            file_again(file)
        else:
            rows_again(file, items)


if __name__ == "__main__":
    main()
