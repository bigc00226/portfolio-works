"""BigQuery への書き込み口。ローカルの検証は tools/bq_local.py（BQ_LOCAL=1）、本番は BigQuery のクライアント"""
import os

PROJECT = os.environ.get("BQ_PROJECT", "mihon-dwh-dev")


class LocalWarehouse:
    def __init__(self):
        from tools.bq_local import BQLocal
        self.bq = BQLocal()

    def query(self, sql: str, params: dict | None = None):
        return self.bq.execute(sql, params or {})

    def insert(self, table: str, columns: list[str], rows: list[tuple]):
        self.bq.load_rows(table, columns, rows)

    def replace(self, table: str, columns: list[str], rows: list[tuple]):
        self.bq.load_rows(table, columns, rows, mode="WRITE_TRUNCATE")

    def close(self):
        self.bq.close()


class BigQueryWarehouse:  # pragma: no cover（Cloud Run ジョブのサービスアカウントで動く）
    def __init__(self):
        from google.cloud import bigquery
        self.bigquery = bigquery
        self.client = bigquery.Client(project=PROJECT)

    def query(self, sql: str, params: dict | None = None):
        bq = self.bigquery
        cfg = bq.QueryJobConfig(query_parameters=[bq.ScalarQueryParameter(k, "DATE" if hasattr(v, "isoformat") else "STRING", v) for k, v in (params or {}).items()])
        result = self.client.query(sql, job_config=cfg).result()
        return [f.name for f in result.schema], [tuple(r.values()) for r in result]

    def _load(self, table, columns, rows, disposition):
        data = [dict(zip(columns, r)) for r in rows]
        cfg = self.bigquery.LoadJobConfig(write_disposition=disposition)
        self.client.load_table_from_json(data, f"{PROJECT}.{table}", job_config=cfg).result()

    def insert(self, table, columns, rows):
        self._load(table, columns, rows, "WRITE_APPEND")

    def replace(self, table, columns, rows):
        self._load(table, columns, rows, "WRITE_TRUNCATE")

    def close(self):
        self.client.close()


def warehouse():
    return LocalWarehouse() if os.environ.get("BQ_LOCAL") == "1" else BigQueryWarehouse()
