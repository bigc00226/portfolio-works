"""1 つのファイル（の世代）を取り込む：読む → スキーマと照らす → 正しい行は取り込み先、不正な行は隔離へ → 記録"""
import json

from . import storage
from .config import PROJECT, SCHEMAS, source_of
from .parse import FileError, parse
from .warehouse import warehouse

QUARANTINE = "raw_supplier.quarantine"
LOG = "ops.ingest_log"
META = ["_source", "_file", "_row", "_loaded_at"]
Q_COLS = ["_file", "_row", "reason", "raw", "_source", "_loaded_at"]
LOG_COLS = ["processed_at", "_file", "_source", "event_id", "how", "rows_loaded", "rows_quarantined"]


def write(wh, table: str, file: str, columns: list[str], rows: list[tuple]):
    """同じファイル（世代）の行を消してから入れる：同じイベントが何回届いても、結果は同じ"""
    wh.query(f"DELETE FROM `{PROJECT}.{table}` WHERE _file = @file", {"file": file})
    wh.insert(table, columns, rows)


def ingest_object(bucket: str, name: str, generation: int, event_id: str | None = None, how: str = "イベント"):
    source, src = source_of(name)
    file = f"gs://{bucket}/{name}#{generation}"
    data = storage.read(bucket, name, generation)
    try:
        good, bad = parse(data, src["table"], src.get("encoding", "utf-8-sig"))
    except FileError as e:  # 文字コード・見出し：ファイル全体を隔離（行番号 0）
        good, bad = [], [(0, str(e), None)]
    cols = [c["name"] for c in SCHEMAS[src["table"]]]
    wh = warehouse()
    try:
        now = wh.now()
        write(wh, src["table"], file, cols + META, [(*(r[c] for c in cols), source, file, r["_row"], now) for r in good])
        write(wh, QUARANTINE, file, Q_COLS, [(file, n, why, raw and json.dumps(raw, ensure_ascii=False), source, now) for n, why, raw in bad])
        wh.insert(LOG, LOG_COLS, [(now, file, source, event_id, how, len(good), len(bad))])
    finally:
        wh.close()
    tag = f"{how} {event_id}" if event_id else how
    print(f"[{tag}] {name}（世代 {generation}）→ 取り込み {len(good)} 行・隔離 {len(bad)} 行", flush=True)
    return good, bad
