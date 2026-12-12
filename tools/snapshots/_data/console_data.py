"""What the video's BigQuery console shows, read from the real local runs (tools/bq_local.py in the project):
tables (rows, partitions, logical bytes), a table's schema and preview, a query's dry run / result / error.

  python console_data.py OUT.json query NAME FILE.sql [param=YYYY-MM-DD]     (appends to OUT.json)
  python console_data.py OUT.json tables
"""
import datetime as dt
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, ".")
from tools.bq_local import BQError, BQLocal, human  # noqa: E402


def load(out):
    p = Path(out)
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def cell(v):
    if v is None:
        return None
    if isinstance(v, dt.datetime):
        return v.astimezone(dt.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC") if v.tzinfo else v.isoformat()
    if isinstance(v, (dt.date,)):
        return v.isoformat()
    if hasattr(v, "as_integer_ratio") and not isinstance(v, (int, float)):
        return str(v)
    return v


def tables(bq):
    out = {}
    for t in bq.tables():
        cols = bq.columns(t.dataset, t.name)
        req = bq.required(t.dataset, t.name) if hasattr(bq, "required") else set()  # 古い bq_local にはない
        info = {"kind": t.kind, "schema": [{"name": c, "type": ty, "mode": "REQUIRED" if c in req else "NULLABLE"} for c, ty in cols], "partition": t.partition_expr,
                "partition_col": t.partition_col, "cluster": t.cluster_cols, "require": t.require_filter,
                "desc": t.options.get("description")}
        if t.kind == "TABLE":
            info["rows"] = bq.con.execute(f'SELECT count(*) FROM "{t.dataset}"."{t.name}"').fetchone()[0]
            sizes = bq._part_sizes(t, [c for c, _ in cols])
            info["bytes"] = sum(b for _, b in sizes)
            info["bytesH"] = human(info["bytes"])
            info["partitions"] = len(sizes) if t.partition_col else None
            order = f' ORDER BY "{t.partition_col}" DESC' if t.partition_col else ""
            cur = bq.con.execute(f'SELECT * FROM "{t.dataset}"."{t.name}"{order} LIMIT 12')
            info["preview"] = {"cols": [d[0] for d in cur.description], "rows": [[cell(v) for v in r] for r in cur.fetchall()]}
        out[t.fq] = info
    return out


def main():
    out, what = sys.argv[1], sys.argv[2]
    data = load(out)
    bq = BQLocal()
    if what == "tables":
        data["tables"] = tables(bq)
    elif what == "query":
        name, file = sys.argv[3], sys.argv[4]
        params = {}
        for p in sys.argv[5:]:
            k, v = p.split("=", 1)
            params[k] = dt.date.fromisoformat(v)
        sql = Path(file).read_text(encoding="utf-8")
        q = {"sql": sql}
        try:
            r = bq.dry_run(sql, params)
            q["dry"] = {"bytes": r["bytes"], "billed": r["billed"], "bytesH": human(r["bytes"]), "billedH": human(r["billed"]), "tables": r["tables"]}
            t0 = time.perf_counter()
            cols, rows = bq.execute(sql, params)
            q["ms"] = int((time.perf_counter() - t0) * 1000)
            q["cols"], q["rows"] = cols, [[cell(v) for v in row] for row in rows]
        except BQError as e:
            q["error"] = str(e)
        data.setdefault("queries", {})[name] = q
    bq.close()
    Path(out).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print("console data:", what, sys.argv[3] if len(sys.argv) > 3 else "")


if __name__ == "__main__":
    main()
