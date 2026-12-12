"""bq_local — BigQuery の SQL をローカルで確かめる開発用の道具（自作）。

BigQuery の方言の SQL を sqlglot で DuckDB の SQL に変換して実行する。テーブルの作り方（パーティション分割・
クラスタリング・OPTIONS）は BigQuery の DDL のとおりに書き、その設定はカタログ（__bq_tables）に残す。
dry run は BigQuery のオンデマンド料金の数え方で読み取り量を見積もる：参照する列だけ・パーティションのフィルタで
残るパーティションだけを、列の型ごとの論理サイズ（INT64・FLOAT64・DATE・DATETIME・TIMESTAMP は 8 バイト、
NUMERIC は 16、BOOL は 1、STRING は 2 ＋ UTF-8 のバイト数）で足し、テーブルごとに最小 10 MB。
クラスタリングで読み飛ばせる分は、BigQuery でも実行するまで分からないので見積もりに入れない（見積もりは上限）。
主キー・外部キーは BigQuery と同じく NOT ENFORCED（強制しない）で、カタログに残すだけ。NOT NULL の列（REQUIRED）は強制する。

  python tools/bq_local.py apply sql/ddl/*.sql           DDL・ビューを順に実行
  python tools/bq_local.py query FILE.sql [--dry-run]     クエリ（-e "SELECT …" でも）
  python tools/bq_local.py tables                         データセットとテーブル
  python tools/bq_local.py show DATASET.TABLE             スキーマ（モード）・主キーと外部キー・パーティション・クラスタリング
"""
from __future__ import annotations

import argparse
import datetime as dt
import decimal
import glob
import json
import os
import re
import sys
import time
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

import duckdb
import sqlglot
from sqlglot import exp

PROJECT = os.environ.get("BQ_PROJECT", "mihon-dwh-dev")
DB_PATH = os.environ.get("BQ_LOCAL_DB", "data/bq_local.duckdb")
MIN_BILLED = 10 * 1024 * 1024  # オンデマンドはテーブルごとに最小 10 MB

SIZE = {"INT64": 8, "FLOAT64": 8, "NUMERIC": 16, "BIGNUMERIC": 32, "BOOL": 1, "DATE": 8, "DATETIME": 8, "TIME": 8,
        "TIMESTAMP": 8, "GEOGRAPHY": 16, "JSON": 2}


# INFORMATION_SCHEMA.JOBS（ジョブの履歴）。本物の BigQuery では自動で入る。ここでは開発用に load_jobs() で入れる
INFO_JOBS = ("INFORMATION_SCHEMA.JOBS", "INFORMATION_SCHEMA.JOBS_BY_PROJECT")
JOB_COLS = [("creation_time", "TIMESTAMPTZ"), ("project_id", "VARCHAR"), ("user_email", "VARCHAR"), ("job_id", "VARCHAR"),
            ("job_type", "VARCHAR"), ("statement_type", "VARCHAR"), ("parent_job_id", "VARCHAR"), ("state", "VARCHAR"),
            ("total_bytes_processed", "BIGINT"), ("total_bytes_billed", "BIGINT"), ("cache_hit", "BOOLEAN"), ("query", "VARCHAR")]


def _now() -> str | None:
    """開発用の時計：BQ_NOW（固定）か、BQ_NOW_FILE の中身（長く動くサーバー用。読むたびに今の中身）"""
    if os.environ.get("BQ_NOW"):
        return os.environ["BQ_NOW"]
    f = os.environ.get("BQ_NOW_FILE")
    if f and os.path.exists(f):
        return Path(f).read_text(encoding="utf-8").strip() or None
    return None


class BQError(Exception):
    """BigQuery が返すのと同じ文面のエラー"""


# ------------------------------------------------------------------ DuckDB と BigQuery の関数の差を埋める
def _nfkc(s):
    return None if s is None else unicodedata.normalize("NFKC", s)


def _connect(path: str, read_only: bool = False) -> duckdb.DuckDBPyConnection:
    if not read_only:
        Path(path).parent.mkdir(parents=True, exist_ok=True)
    con = duckdb.connect(path, read_only=read_only)
    con.execute("SET TimeZone = 'UTC'")  # BigQuery の TIMESTAMP は UTC
    try:
        con.create_function("bq_nfkc", _nfkc, ["VARCHAR"], "VARCHAR", null_handling="special")
    except Exception:
        pass
    if read_only:  # 読み取り専用（書き込む文は DuckDB がエラーにする）
        return con
    con.execute("""CREATE TABLE IF NOT EXISTS __bq_tables (
      dataset VARCHAR, name VARCHAR, kind VARCHAR, partition_expr VARCHAR, partition_col VARCHAR,
      partition_unit VARCHAR, cluster_cols VARCHAR, require_filter BOOLEAN, options VARCHAR, view_sql VARCHAR,
      created_at TIMESTAMP, PRIMARY KEY (dataset, name))""")
    return con


def _bq_name(t: exp.Table) -> tuple[str, str]:
    """`project.dataset.table` / dataset.table → (dataset, table)"""
    parts = [p.name for p in t.parts]
    if len(parts) >= 3:
        return parts[-2], parts[-1]
    if len(parts) == 2:
        return parts[0], parts[1]
    raise BQError(f"Table \"{parts[0]}\" must be qualified with a dataset (e.g. dataset.table).")


def _bq_type(t: exp.DataType) -> str:
    s = t.sql(dialect="bigquery").upper()
    return re.sub(r"\(.*\)", "", s)


@dataclass
class Table:
    dataset: str
    name: str
    kind: str = "TABLE"
    partition_expr: str | None = None
    partition_col: str | None = None
    partition_unit: str | None = None
    cluster_cols: list[str] = field(default_factory=list)
    require_filter: bool = False
    options: dict = field(default_factory=dict)
    view_sql: str | None = None

    @property
    def fq(self):
        return f"{self.dataset}.{self.name}"


class BQLocal:
    def __init__(self, path: str | None = None, read_only: bool = False):
        self.path = path or os.environ.get("BQ_LOCAL_DB", DB_PATH)
        self.con = _connect(self.path, read_only)

    # -------------------------------------------------------------- catalog
    def table(self, dataset: str, name: str) -> Table | None:
        r = self.con.execute("SELECT * FROM __bq_tables WHERE dataset=? AND name=?", [dataset, name]).fetchone()
        if not r:
            return None
        return Table(dataset=r[0], name=r[1], kind=r[2], partition_expr=r[3], partition_col=r[4], partition_unit=r[5],
                     cluster_cols=json.loads(r[6] or "[]"), require_filter=bool(r[7]), options=json.loads(r[8] or "{}"),
                     view_sql=r[9])

    def tables(self) -> list[Table]:
        rows = self.con.execute("SELECT dataset, name FROM __bq_tables ORDER BY dataset, name").fetchall()
        return [self.table(d, n) for d, n in rows]

    def columns(self, dataset: str, name: str) -> list[tuple[str, str]]:
        """(列名, BigQuery の型)"""
        rows = self.con.execute(
            "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema=? AND table_name=? ORDER BY ordinal_position",
            [dataset, name]).fetchall()
        return [(c, _duck_to_bq(t)) for c, t in rows]

    def required(self, dataset: str, name: str) -> set[str]:
        """NOT NULL（BigQuery のモード REQUIRED）の列"""
        rows = self.con.execute(
            "SELECT column_name FROM information_schema.columns WHERE table_schema=? AND table_name=? AND is_nullable='NO'",
            [dataset, name]).fetchall()
        return {r[0] for r in rows}

    def _save(self, t: Table):
        self.con.execute("DELETE FROM __bq_tables WHERE dataset=? AND name=?", [t.dataset, t.name])
        self.con.execute("INSERT INTO __bq_tables VALUES (?,?,?,?,?,?,?,?,?,?,now())",
                         [t.dataset, t.name, t.kind, t.partition_expr, t.partition_col, t.partition_unit,
                          json.dumps(t.cluster_cols), t.require_filter, json.dumps(t.options, ensure_ascii=False), t.view_sql])

    # -------------------------------------------------------------- statements
    def execute(self, sql: str, params: dict | None = None):
        """BigQuery の SQL（複数の文も可）を実行し、最後の SELECT の結果（列名, 行）を返す"""
        result = None
        for stmt in sqlglot.parse(sql, read="bigquery"):
            if stmt is None:
                continue
            try:
                result = self._one(stmt, params or {})
            except duckdb.BinderException as e:
                m = re.search(r'Referenced column "([^"]+)" not found', str(e))
                if not m:
                    raise
                raise BQError(f"Unrecognized name: {m.group(1)}") from None
        return result

    def _one(self, stmt: exp.Expression, params: dict):
        if isinstance(stmt, exp.Create):
            return self._create(stmt)
        if isinstance(stmt, exp.Drop):
            ds, name = _bq_name(stmt.this)
            kind = (stmt.args.get("kind") or "TABLE").upper()
            self.con.execute(f'DROP {"VIEW" if kind == "VIEW" else "TABLE"} IF EXISTS "{ds}"."{name}"')
            self.con.execute("DELETE FROM __bq_tables WHERE dataset=? AND name=?", [ds, name])
            return None
        stmt = self._bind(stmt, params)
        if isinstance(stmt, (exp.Select, exp.Union, exp.With)) or stmt.find(exp.Select) is stmt:
            self._check_partition_filters(stmt)
        duck = self._to_duck(stmt)
        cur = self.con.execute(duck)
        if cur.description:
            return [d[0] for d in cur.description], cur.fetchall()
        return None

    def _create(self, stmt: exp.Create):
        kind = (stmt.args.get("kind") or "TABLE").upper()
        if kind == "SCHEMA":
            t = stmt.this
            ds = t.name if not isinstance(t, exp.Table) or not t.db else t.name
            parts = [x.name for x in t.parts] if isinstance(t, exp.Table) else [t.name]
            ds = parts[-1]
            self.con.execute(f'CREATE SCHEMA IF NOT EXISTS "{ds}"')
            return None
        target = stmt.this.this if isinstance(stmt.this, exp.Schema) else stmt.this
        ds, name = _bq_name(target)
        self.con.execute(f'CREATE SCHEMA IF NOT EXISTS "{ds}"')
        replace = bool(stmt.args.get("replace"))
        t = Table(dataset=ds, name=name, kind="VIEW" if kind == "VIEW" else "TABLE")
        props = stmt.args.get("properties")
        if props:
            for p in list(props.expressions):
                if isinstance(p, exp.PartitionedByProperty):
                    pe = p.this
                    t.partition_expr = pe.sql(dialect="bigquery")
                    if isinstance(pe, exp.Identifier):
                        pe = exp.column(pe.name)
                        t.partition_expr = pe.sql(dialect="bigquery")
                    col = pe if isinstance(pe, exp.Column) else pe.find(exp.Column)
                    t.partition_col = col.name if col else None
                    t.partition_unit = "DAY"
                    if isinstance(pe, (exp.TimestampTrunc, exp.DateTrunc, exp.DatetimeTrunc)) or "TRUNC" in t.partition_expr.upper():
                        u = re.search(r"\b(DAY|MONTH|YEAR|HOUR)\b", t.partition_expr.upper())
                        t.partition_unit = u.group(1) if u else "DAY"
                    p.pop()
                elif type(p).__name__ in ("Cluster", "ClusterProperty", "ClusteredByProperty"):
                    t.cluster_cols = [e.name for e in p.expressions]
                    p.pop()
                elif isinstance(p, exp.Property) and p.name.lower() in ("require_partition_filter", "description", "labels", "partition_expiration_days"):
                    v = p.args.get("value")
                    val = v.this if isinstance(v, exp.Boolean) else v.name if isinstance(v, exp.Literal) else v.sql(dialect="bigquery")
                    t.options[p.name.lower()] = val
                    if p.name.lower() == "require_partition_filter":
                        t.require_filter = bool(val is True or str(val).upper() == "TRUE")
                    p.pop()
                elif isinstance(p, exp.OptionsProperty) or p.key == "options":
                    for o in getattr(p, "expressions", []):
                        k = o.this.name.lower() if hasattr(o.this, "name") else str(o.this).lower()
                        v = o.args.get("value") or o.expression
                        val = v.this if isinstance(v, exp.Boolean) else v.name if isinstance(v, exp.Literal) else v.sql(dialect="bigquery")
                        t.options[k] = val
                        if k == "require_partition_filter":
                            t.require_filter = bool(val is True or str(val).upper() == "TRUE")
                    p.pop()
        if t.kind == "VIEW":
            q = stmt.expression
            t.view_sql = q.sql(dialect="bigquery")
            self._check_partition_filters(q)
            self.con.execute(f'CREATE OR REPLACE VIEW "{ds}"."{name}" AS {self._to_duck(q)}')
        else:
            if not replace and self.table(ds, name):
                if stmt.args.get("exists"):  # CREATE TABLE IF NOT EXISTS：あれば何もしない
                    return None
                raise BQError(f"Already Exists: Table {PROJECT}:{ds}.{name}")
            if stmt.expression is not None:  # CREATE TABLE … AS SELECT
                self._check_partition_filters(stmt.expression)
                self.con.execute(f'CREATE OR REPLACE TABLE "{ds}"."{name}" AS {self._to_duck(stmt.expression)}')
            else:
                defs = [c for c in stmt.this.expressions if isinstance(c, exp.ColumnDef)]
                req = lambda c: any(isinstance(k.args.get("kind"), exp.NotNullColumnConstraint) for k in c.args.get("constraints") or [])  # noqa: E731
                cols = ", ".join(f'"{c.name}" {_bq_to_duck(c.args["kind"])}{" NOT NULL" if req(c) else ""}' for c in defs)
                self.con.execute(f'CREATE OR REPLACE TABLE "{ds}"."{name}" ({cols})')
                # 主キー・外部キーは BigQuery と同じく NOT ENFORCED（強制しない）。カタログに残すだけ
                for k in stmt.this.expressions:
                    if isinstance(k, exp.PrimaryKey):
                        t.options["primary_key"] = [e.name for e in k.expressions]
                    elif isinstance(k, exp.ForeignKey):
                        ref = k.args["reference"].this
                        rds, rname = _bq_name(ref.this)
                        t.options.setdefault("foreign_keys", []).append(
                            {"columns": [e.name for e in k.expressions], "references": f"{rds}.{rname}", "ref_columns": [e.name for e in ref.expressions]})
        self._save(t)
        return None

    def _bind(self, stmt: exp.Expression, params: dict) -> exp.Expression:
        if not params:
            return stmt

        def tr(node):
            if isinstance(node, exp.Parameter) or (isinstance(node, exp.Placeholder) and node.name):
                key = node.name
                if key not in params:
                    raise BQError(f"Query parameter '{key}' not found")
                v = params[key]
                if v is None:
                    return exp.null()
                if isinstance(v, dt.datetime):
                    return exp.cast(exp.Literal.string(v.isoformat()), "TIMESTAMP")
                if isinstance(v, dt.date):
                    return exp.cast(exp.Literal.string(v.isoformat()), "DATE")
                if isinstance(v, (int, float)):
                    return exp.Literal.number(v)
                return exp.Literal.string(str(v))
            return node
        return stmt.transform(tr)

    def _to_duck(self, e: exp.Expression) -> str:
        e = e.copy()

        now = _now()  # 開発用：CURRENT_TIMESTAMP() / CURRENT_DATE() の「今」（例 2026-11-15 07:00:00+09:00）

        def tr(node):
            if isinstance(node, exp.Table) and node.parts and node.parts[-1].name.upper() in INFO_JOBS:
                return exp.Table(this=exp.to_identifier("jobs"), db=exp.to_identifier("__info"), alias=node.args.get("alias"))
            if now and isinstance(node, exp.CurrentTimestamp):
                return sqlglot.parse_one(f"TIMESTAMP '{now}'", read="bigquery")
            if now and isinstance(node, exp.CurrentDate):
                tz = node.this.name if node.this else "UTC"
                return sqlglot.parse_one(f"DATE(TIMESTAMP '{now}', '{tz}')", read="bigquery")
            if isinstance(node, exp.Table) and len(node.parts) >= 2:
                ds, name = _bq_name(node)
                return exp.Table(this=exp.to_identifier(name), db=exp.to_identifier(ds), alias=node.args.get("alias"))
            if isinstance(node, exp.Anonymous) and node.name.upper() == "NORMALIZE":
                return exp.Anonymous(this="bq_nfkc", expressions=[node.expressions[0]])
            if isinstance(node, exp.Normalize):
                return exp.Anonymous(this="bq_nfkc", expressions=[node.this])
            # DATE_TRUNC(date, MONTH) は BigQuery では DATE（DuckDB の date_trunc は TIMESTAMP を返す）
            # DATE_ADD / DATE_SUB も BigQuery では DATE（DuckDB では DATE ± INTERVAL が TIMESTAMP になる）
            if isinstance(node, (exp.DateTrunc, exp.DateAdd, exp.DateSub)) and not node.meta.get("bq_date"):
                node.meta["bq_date"] = True  # 中身（CURRENT_DATE など）も変換してから包む
                return exp.Cast(this=node.transform(tr), to=exp.DataType.build("DATE"))
            # PARSE_DATE(fmt, s) / SAFE.PARSE_DATE(fmt, s)：書式に合わなければエラー / NULL（BigQuery と同じ）
            safe = isinstance(node, exp.SafeFunc) and isinstance(node.this, exp.StrToDate)
            if safe or isinstance(node, exp.StrToDate):
                f = node.this if safe else node
                parse = exp.Anonymous(this="TRY_STRPTIME" if safe else "STRPTIME", expressions=[f.this.copy(), f.args["format"].copy()])
                return exp.TryCast(this=parse, to=exp.DataType.build("DATE")) if safe else exp.Cast(this=parse, to=exp.DataType.build("DATE"))
            return node
        e = e.transform(tr)
        return e.sql(dialect="duckdb")

    # -------------------------------------------------------------- partition filters
    def _base_tables(self, q: exp.Expression):
        ctes = {c.alias for c in q.find_all(exp.CTE)}
        for t in q.find_all(exp.Table):
            if len(t.parts) < 2 or t.name in ctes:
                continue
            ds, name = _bq_name(t)
            meta = self.table(ds, name)
            if meta:
                yield t, meta

    def _check_partition_filters(self, q: exp.Expression):
        for t, meta in self._base_tables(q):
            if meta.kind == "VIEW":
                self._check_partition_filters(sqlglot.parse_one(meta.view_sql, read="bigquery"))
                continue
            if meta.require_filter and self._pruning(q, t, meta) is None:
                raise BQError(f"Cannot query over table '{PROJECT}.{meta.fq}' without a filter over column(s) "
                              f"'{meta.partition_col}' that can be used for partition elimination")

    def _pruning(self, q: exp.Expression, t: exp.Table, meta: Table):
        """パーティションの列への、そのまま使える条件（列そのものと定数の比較）→ 範囲 (lo, hi)。使えなければ None"""
        alias = t.alias_or_name
        select = t.find_ancestor(exp.Select)
        where = select.args.get("where") if select else None
        if not where or not meta.partition_col:
            return None
        lo, hi, found = None, None, False

        def is_part(e):
            # 列そのもの、またはパーティションの式と同じ形（DATE(ordered_at, 'Asia/Tokyo') など）
            if isinstance(e, exp.Column) and e.name == meta.partition_col and (not e.table or e.table == alias):
                return True
            if meta.partition_expr and e.sql(dialect="bigquery").replace(f"{alias}.", "") == meta.partition_expr:
                return True
            return False

        def lit(e):
            if not e.find(exp.Column):  # 定数の式（DATE_ADD(DATE '2026-10-01', INTERVAL 1 MONTH) など）は計算する
                try:
                    v = self.con.execute("SELECT " + self._to_duck(e)).fetchone()[0]
                    return v.isoformat() if hasattr(v, "isoformat") else str(v)
                except Exception:
                    pass
            if isinstance(e, exp.Cast) and isinstance(e.this, exp.Literal):
                return e.this.name
            if isinstance(e, exp.Literal):
                return e.name
            if isinstance(e, (exp.Date, exp.Anonymous)) and len(e.expressions) == 1 and isinstance(e.expressions[0], exp.Literal):
                return e.expressions[0].name
            if e.__class__.__name__ in ("DateFromParts",):
                return None
            if isinstance(e, exp.Func) and e.args.get("this") is not None and isinstance(e.this, exp.Literal):
                return e.this.name
            return None

        for cond in where.find_all(exp.Between, exp.GTE, exp.GT, exp.LTE, exp.LT, exp.EQ, exp.In):
            if isinstance(cond, exp.Between) and is_part(cond.this):
                a, b = lit(cond.args["low"]), lit(cond.args["high"])
                if a and b:
                    lo, hi, found = a[:10], b[:10], True
            elif isinstance(cond, exp.In) and is_part(cond.this):
                vals = [lit(v) for v in cond.expressions]
                if all(vals):
                    lo, hi, found = min(vals)[:10], max(vals)[:10], True
            elif isinstance(cond, (exp.GTE, exp.GT, exp.LTE, exp.LT, exp.EQ)):
                l, r = cond.this, cond.expression
                op = type(cond)
                if is_part(r) and not is_part(l):
                    l, r = r, l
                    op = {exp.GTE: exp.LTE, exp.GT: exp.LT, exp.LTE: exp.GTE, exp.LT: exp.GT, exp.EQ: exp.EQ}[op]
                if is_part(l):
                    v = lit(r)
                    if v:
                        found = True
                        v = v[:10]
                        if op in (exp.GTE, exp.GT):
                            lo = v if op is exp.GTE else (dt.date.fromisoformat(v) + dt.timedelta(days=1)).isoformat()
                        elif op in (exp.LTE, exp.LT):
                            hi = v if op is exp.LTE else (dt.date.fromisoformat(v) - dt.timedelta(days=1)).isoformat()
                        else:
                            lo = hi = v
        return (lo, hi) if found else None

    # -------------------------------------------------------------- dry run
    def _part_sizes(self, meta: Table, cols: list[str]):
        """(パーティションの日付, 参照する列の論理バイト数) の一覧"""
        types = dict(self.columns(meta.dataset, meta.name))
        exprs = []
        for c in cols:
            ty = types.get(c)
            if ty is None:
                continue
            if ty == "STRING":
                exprs.append(f'coalesce(sum(2 + octet_length(encode(coalesce("{c}", \'\')))), 0)')
            elif ty == "BYTES":
                exprs.append(f'coalesce(sum(2 + octet_length("{c}")), 0)')
            else:
                exprs.append(f'count("{c}") * {SIZE.get(ty, 8)}')
        total = " + ".join(exprs) or "0"
        src = f'"{meta.dataset}"."{meta.name}"'
        if meta.partition_col:
            pexpr = self._to_duck(sqlglot.parse_one(meta.partition_expr, read="bigquery"))
            rows = self.con.execute(f"SELECT CAST({pexpr} AS DATE) AS p, {total} FROM {src} GROUP BY ALL ORDER BY p").fetchall()
            return [(str(p), int(b)) for p, b in rows]
        return [(None, int(self.con.execute(f"SELECT {total} FROM {src}").fetchone()[0]))]

    def dry_run(self, sql: str, params: dict | None = None) -> dict:
        """読み取り量の見積もり：{bytes, billed, tables: [{table, cols, parts, parts_total, bytes}]}"""
        stmt = self._bind(sqlglot.parse_one(sql, read="bigquery"), params or {})
        self._check_partition_filters(stmt)
        out = []
        for t, meta, q in self._expand(stmt):
            cols = self._used_columns(q, t, meta)
            sizes = self._part_sizes(meta, cols)
            rng = self._pruning(q, t, meta) if meta.partition_col else None
            keep = [(p, b) for p, b in sizes if rng is None or p is None or ((rng[0] is None or p >= rng[0]) and (rng[1] is None or p <= rng[1]))]
            out.append({"table": meta.fq, "cols": cols, "parts": len(keep), "parts_total": len(sizes),
                        "partitioned": bool(meta.partition_col), "bytes": sum(b for _, b in keep)})
        total = sum(x["bytes"] for x in out)
        billed = sum(max(x["bytes"], MIN_BILLED) for x in out)
        return {"bytes": total, "billed": billed, "tables": out}

    def _expand(self, stmt):
        """クエリが読むテーブル（ビューは中身のクエリに展開）"""
        for t, meta in list(self._base_tables(stmt)):
            if meta.kind == "VIEW":
                yield from self._expand(sqlglot.parse_one(meta.view_sql, read="bigquery"))
            else:
                yield t, meta, stmt

    def _used_columns(self, q, t: exp.Table, meta: Table) -> list[str]:
        names = [c for c, _ in self.columns(meta.dataset, meta.name)]
        alias = t.alias_or_name
        select = t.find_ancestor(exp.Select) or q
        # 同じ SELECT の中の別のテーブル
        others = {x.alias_or_name for x in select.find_all(exp.Table) if x is not t}
        used = set()
        if any(isinstance(s, exp.Star) or (isinstance(s, exp.Column) and isinstance(s.this, exp.Star)) for s in select.expressions):
            return names
        for c in select.find_all(exp.Column):
            if c.table and c.table != alias:
                continue
            if not c.table and c.name in names and not (others and any(c.name in [n for n, _ in self._cols_of(o, select)] for o in others)):
                used.add(c.name)
            elif c.table == alias and c.name in names:
                used.add(c.name)
        return [n for n in names if n in used]

    def _cols_of(self, alias, select):
        for x in select.find_all(exp.Table):
            if x.alias_or_name == alias and len(x.parts) >= 2:
                ds, name = _bq_name(x)
                return self.columns(ds, name)
        return []

    # -------------------------------------------------------------- loading
    def load_jobs(self, rows: list[dict]):
        """開発用：INFORMATION_SCHEMA.JOBS の中身を入れ直す（列は JOB_COLS）"""
        self.con.execute("CREATE SCHEMA IF NOT EXISTS __info")
        self.con.execute("CREATE OR REPLACE TABLE __info.jobs (" + ", ".join(f"{c} {t}" for c, t in JOB_COLS) + ")")
        if rows:
            marks = "(" + ", ".join("?" * len(JOB_COLS)) + ")"
            self.con.executemany(f"INSERT INTO __info.jobs VALUES {marks}", [[r.get(c) for c, _ in JOB_COLS] for r in rows])

    def load_rows(self, table: str, columns: list[str], rows: list, mode: str = "WRITE_APPEND"):
        """BigQuery の読み込みジョブと同じく、全部入るか、何も変わらないか（途中で失敗したら元のまま）"""
        ds, name = table.split(".")
        self.con.execute("BEGIN TRANSACTION")
        try:
            if mode == "WRITE_TRUNCATE":
                self.con.execute(f'DELETE FROM "{ds}"."{name}"')
            if rows:
                ph = "(" + ", ".join("?" for _ in columns) + ")"
                cols = ", ".join(f'"{c}"' for c in columns)
                for i in range(0, len(rows), 500):  # 500 行ずつ、1 つの INSERT で
                    chunk = rows[i:i + 500]
                    self.con.execute(f'INSERT INTO "{ds}"."{name}" ({cols}) VALUES {", ".join([ph] * len(chunk))}',
                                     [v for r in chunk for v in r])
            self.con.execute("COMMIT")
        except duckdb.ConstraintException as e:
            self.con.execute("ROLLBACK")
            m = re.search(r"NOT NULL constraint failed: \S+\.(\w+)", str(e))
            raise BQError(f"Required field {m.group(1)} cannot be null" if m else str(e)) from None
        except Exception:
            self.con.execute("ROLLBACK")
            raise

    def load_csv(self, table: str, path: str, replace: bool = False) -> int:
        """CSV（1 行目は列名・空の値は NULL）を読み込む。BigQuery と同じく、時刻の帯がない TIMESTAMP は UTC として読む"""
        ds, name = table.split(".")
        if not self.table(ds, name):
            raise BQError(f"Not found: Table {PROJECT}:{table}")
        cols = self.con.execute(
            "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema=? AND table_name=? ORDER BY ordinal_position",
            [ds, name]).fetchall()
        spec = "{" + ", ".join(f"'{c}': 'VARCHAR'" for c, _ in cols) + "}"
        sel = ", ".join(f'CAST(NULLIF("{c}", \'\') AS {t})' for c, t in cols)
        if replace:
            self.con.execute(f'DELETE FROM "{ds}"."{name}"')
        before = self.con.execute(f'SELECT count(*) FROM "{ds}"."{name}"').fetchone()[0]
        self.con.execute(f'INSERT INTO "{ds}"."{name}" SELECT {sel} FROM read_csv(?, header=true, columns={spec}, quote=\'"\', escape=\'"\', all_varchar=true)', [path])
        return self.con.execute(f'SELECT count(*) FROM "{ds}"."{name}"').fetchone()[0] - before

    def partitions(self, table: str):
        ds, name = table.split(".")
        meta = self.table(ds, name)
        if not meta or not meta.partition_col:
            return []
        pexpr = self._to_duck(sqlglot.parse_one(meta.partition_expr, read="bigquery"))
        return self.con.execute(f'SELECT CAST({pexpr} AS DATE) p, count(*) FROM "{ds}"."{name}" GROUP BY ALL ORDER BY p').fetchall()

    def close(self):
        self.con.close()


# ------------------------------------------------------------------ types
def _bq_to_duck(t: exp.DataType) -> str:
    s = _bq_type(t)
    return {"INT64": "BIGINT", "INTEGER": "BIGINT", "FLOAT64": "DOUBLE", "NUMERIC": "DECIMAL(38,9)", "BIGNUMERIC": "DECIMAL(38,9)",
            "BOOL": "BOOLEAN", "BOOLEAN": "BOOLEAN", "STRING": "VARCHAR", "BYTES": "BLOB", "DATE": "DATE", "DATETIME": "TIMESTAMP",
            "TIMESTAMP": "TIMESTAMPTZ", "TIME": "TIME", "JSON": "JSON"}.get(s, t.sql(dialect="duckdb"))


def _duck_to_bq(t: str) -> str:
    t = t.upper()
    if t.startswith("DECIMAL"):
        return "NUMERIC"
    return {"BIGINT": "INT64", "INTEGER": "INT64", "HUGEINT": "INT64", "DOUBLE": "FLOAT64", "FLOAT": "FLOAT64", "BOOLEAN": "BOOL",
            "VARCHAR": "STRING", "BLOB": "BYTES", "DATE": "DATE", "TIMESTAMP": "DATETIME", "TIMESTAMP WITH TIME ZONE": "TIMESTAMP",
            "TIME": "TIME", "JSON": "JSON"}.get(t, t)


def human(n: float) -> str:
    for u in ("B", "KB", "MB", "GB", "TB"):
        if n < 1024 or u == "TB":
            return f"{n:.0f} {u}" if u == "B" else f"{n:.2f} {u}"
        n /= 1024


def table_text(cols, rows, limit=20) -> str:
    """bq コマンドと同じ +---+ の表"""
    shown = rows[:limit]
    cells = [[_fmt(v) for v in r] for r in shown]
    w = [max([_w(c)] + [_w(r[i]) for r in cells]) for i, c in enumerate(cols)]
    line = "+" + "+".join("-" * (x + 2) for x in w) + "+"
    out = [line, "|" + "|".join(" " + _pad(c, w[i]) + " " for i, c in enumerate(cols)) + "|", line]
    for raw, r in zip(shown, cells):  # 数値の列だけ右寄せ（文字列は数字だけでも左寄せ）
        out.append("|" + "|".join(" " + _pad(v, w[i], right=_num(raw[i])) + " " for i, v in enumerate(r)) + "|")
    out.append(line)
    if len(rows) > limit:
        out.append(f"（{len(rows)} 行のうち {limit} 行）")
    return "\n".join(out)


def _fmt(v):
    if v is None:
        return "NULL"
    if isinstance(v, float):
        return f"{v:.2f}" if abs(v) < 1e15 else str(v)
    if isinstance(v, dt.datetime):
        if v.tzinfo:
            v = v.astimezone(dt.timezone.utc)
            return v.strftime("%Y-%m-%d %H:%M:%S UTC")
        return v.strftime("%Y-%m-%dT%H:%M:%S")
    return str(v)


def _w(s):
    return sum(2 if unicodedata.east_asian_width(ch) in "WF" else 1 for ch in s)


def _pad(s, n, right=False):
    sp = " " * (n - _w(s))
    return sp + s if right else s + sp


def _num(v):
    return isinstance(v, (int, float, decimal.Decimal)) and not isinstance(v, bool)


# ------------------------------------------------------------------ CLI
def main(argv=None):
    ap = argparse.ArgumentParser(prog="bq_local")
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("apply"); a.add_argument("files", nargs="+")
    q = sub.add_parser("query"); q.add_argument("file", nargs="?"); q.add_argument("-e"); q.add_argument("--dry-run", action="store_true")
    q.add_argument("--param", action="append", default=[]); q.add_argument("--max-rows", type=int, default=20)
    l = sub.add_parser("load"); l.add_argument("table"); l.add_argument("file"); l.add_argument("--replace", action="store_true")
    sub.add_parser("tables")
    s = sub.add_parser("show"); s.add_argument("table")
    args = ap.parse_args(argv)
    bq = BQLocal()
    try:
        if args.cmd == "apply":
            files = sorted(f for g in args.files for f in glob.glob(g)) or args.files
            for f in files:
                bq.execute(Path(f).read_text(encoding="utf-8"))
                print(f"適用：{f.replace(os.sep, '/')}")
        elif args.cmd == "query":
            sql = args.e or Path(args.file).read_text(encoding="utf-8")
            params = {}
            for p in args.param:  # bq と同じ name:TYPE:value（name=value も可）
                if "=" in p and ":" not in p.split("=", 1)[0]:
                    k, v = p.split("=", 1); params[k] = v
                else:
                    k, ty, v = p.split(":", 2)
                    params[k] = dt.date.fromisoformat(v) if ty.upper() == "DATE" else int(v) if ty.upper() == "INT64" else v
            if args.dry_run:
                r = bq.dry_run(sql, params)
                print(f"見積もり（dry run）：このクエリを実行すると {human(r['bytes'])} が処理されます（課金 {human(r['billed'])}）")
                for t in r["tables"]:
                    part = f"パーティション {t['parts']}/{t['parts_total']}" if t["partitioned"] else "パーティションなし"
                    print(f"  {t['table']}：列 {len(t['cols'])}（{', '.join(t['cols'])}）・{part}・{human(t['bytes'])}")
            else:
                t0 = time.perf_counter()
                res = bq.execute(sql, params)
                last = [x for x in sqlglot.parse(sql, read="bigquery") if x is not None][-1]
                if res and not isinstance(last, (exp.Select, exp.Union, exp.With)) and last.find(exp.Select) is not last:
                    print(f"{res[1][0][0]:,} 行を変更しました（{time.perf_counter() - t0:.2f} 秒）" if res[1] and isinstance(res[1][0][0], int) else "完了")
                elif res:
                    cols, rows = res
                    print(table_text(cols, rows, args.max_rows))
                    print(f"{len(rows)} 行（{time.perf_counter() - t0:.2f} 秒）")
        elif args.cmd == "load":
            n = bq.load_csv(args.table, args.file, replace=args.replace)
            print(f"{args.table}：{n:,} 行を読み込みました（{args.file.replace(os.sep, '/')}）")
        elif args.cmd == "tables":
            for t in bq.tables():
                n = "" if t.kind == "VIEW" else f"{bq.con.execute(f'SELECT count(*) FROM \"{t.dataset}\".\"{t.name}\"').fetchone()[0]:,} 行"
                print(f"{t.fq:40} {t.kind:5} {n}")
        elif args.cmd == "show":
            ds, name = args.table.split(".")
            t = bq.table(ds, name)
            if not t:
                raise BQError(f"Not found: Table {PROJECT}:{args.table}")
            req = bq.required(ds, name)
            for c, ty in bq.columns(ds, name):
                print(f"  {c:24} {ty:10} {'REQUIRED' if c in req else 'NULLABLE'}")
            if t.options.get("primary_key"):
                print(f"主キー（NOT ENFORCED）：{', '.join(t.options['primary_key'])}")
            for fk in t.options.get("foreign_keys", []):
                print(f"外部キー（NOT ENFORCED）：{', '.join(fk['columns'])} → {fk['references']}({', '.join(fk['ref_columns'])})")
            if t.partition_expr:
                print(f"パーティション分割：{t.partition_expr}（{t.partition_unit}）" + ("・フィルタ必須" if t.require_filter else ""))
            if t.cluster_cols:
                print(f"クラスタリング：{', '.join(t.cluster_cols)}")
    except BQError as e:
        print(f"エラー：{e}", file=sys.stderr)
        return 1
    finally:
        bq.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
