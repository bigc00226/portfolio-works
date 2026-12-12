"""BigQuery への口。ローカルの検証は tools/bq_local.py（.env の BQ_LOCAL=1）、本番は BigQuery のクライアント"""
import datetime as dt
import os

from .config import PROJECT


class LocalWarehouse:
    def __init__(self):
        from tools.bq_local import BQLocal
        self.bq = BQLocal()

    def query(self, sql: str, params: dict | None = None):
        return self.bq.execute(sql, params or {}) or ([], [])

    def insert(self, table: str, columns: list[str], rows: list[tuple]):
        self.bq.load_rows(table, columns, rows)

    def now(self) -> dt.datetime:
        return self.query("SELECT CURRENT_TIMESTAMP() AS now")[1][0][0]

    def close(self):
        self.bq.close()


class BigQueryWarehouse:  # pragma: no cover（Cloud Run 関数のサービスアカウントで動く）
    def __init__(self):
        from google.cloud import bigquery
        self.bigquery = bigquery
        self.client = bigquery.Client(project=PROJECT)

    def query(self, sql: str, params: dict | None = None):
        bq = self.bigquery
        kind = lambda v: "DATE" if isinstance(v, dt.date) else "INT64" if isinstance(v, int) else "STRING"
        cfg = bq.QueryJobConfig(query_parameters=[bq.ScalarQueryParameter(k, kind(v), v) for k, v in (params or {}).items()])
        result = self.client.query(sql, job_config=cfg).result()
        return [f.name for f in result.schema or []], [tuple(r.values()) for r in result]

    def insert(self, table, columns, rows):
        if not rows:
            return
        data = [{c: v.isoformat() if isinstance(v, dt.date) else v for c, v in zip(columns, r)} for r in rows]
        cfg = self.bigquery.LoadJobConfig(write_disposition="WRITE_APPEND")
        self.client.load_table_from_json(data, f"{PROJECT}.{table}", job_config=cfg).result()

    def now(self) -> dt.datetime:
        return dt.datetime.now(dt.timezone.utc)

    def close(self):
        self.client.close()


def warehouse():
    return LocalWarehouse() if os.environ.get("BQ_LOCAL") == "1" else BigQueryWarehouse()
