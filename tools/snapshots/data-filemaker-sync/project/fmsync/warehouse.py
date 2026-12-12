"""BigQuery への書き込み口。ローカルの検証は tools/bq_local.py（BQ_LOCAL=1）、本番は BigQuery のクライアント"""
import os

PROJECT = os.environ.get("BQ_PROJECT", "mihon-dwh-dev")


class LocalWarehouse:
    def __init__(self):
        from tools.bq_local import BQLocal
        self.bq = BQLocal()

    def query(self, sql: str):
        return self.bq.execute(sql)

    def replace(self, table: str, columns: list[str], rows: list[tuple]):
        self.bq.load_rows(table, columns, rows, mode="WRITE_TRUNCATE")

    def close(self):
        self.bq.close()


class BigQueryWarehouse:  # pragma: no cover（Cloud Run ジョブのサービスアカウントで動く）
    def __init__(self):
        from google.cloud import bigquery
        self.bigquery = bigquery
        self.client = bigquery.Client(project=PROJECT)

    def query(self, sql: str):
        result = self.client.query(sql).result()
        return [f.name for f in result.schema], [tuple(r.values()) for r in result]

    def replace(self, table: str, columns: list[str], rows: list[tuple]):
        data = [{c: v.isoformat() if hasattr(v, "isoformat") else v for c, v in zip(columns, r)} for r in rows]
        cfg = self.bigquery.LoadJobConfig(write_disposition="WRITE_TRUNCATE")
        self.client.load_table_from_json(data, f"{PROJECT}.{table}", job_config=cfg).result()

    def close(self):
        self.client.close()


def warehouse():
    return LocalWarehouse() if os.environ.get("BQ_LOCAL") == "1" else BigQueryWarehouse()
