"""テスト用：EC 基盤の API のモック・S3（moto）・Webhook の受け口・ローカルの検証環境を、テストごとに別々に用意する"""
import json
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import boto3
import pytest
from moto import mock_aws

sys.path.insert(0, str(Path(__file__).parent.parent / "devtools"))
import mock_ec_api  # noqa: E402
import seed_s3  # noqa: E402,F401


def _serve(handler):
    srv = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}"


@pytest.fixture
def api(monkeypatch):
    mock_ec_api.H.log_message = lambda *a: None
    srv, url = _serve(mock_ec_api.H)
    monkeypatch.setattr("etl.ec_api.EC_API_URL", url)
    yield url
    srv.shutdown()


@pytest.fixture
def hook(monkeypatch):
    got = []

    class H(BaseHTTPRequestHandler):
        def do_POST(self):
            got.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
            self.send_response(200)
            self.end_headers()

        def log_message(self, *a):
            pass
    srv, url = _serve(H)
    monkeypatch.setattr("etl.runlog.WEBHOOK_URL", url)
    yield got
    srv.shutdown()


@pytest.fixture
def s3(monkeypatch):
    with mock_aws():
        monkeypatch.setattr("etl.carrier_s3.S3_ENDPOINT", None)
        c = boto3.client("s3", region_name="ap-northeast-1")
        c.create_bucket(Bucket="mihon-carrier-exchange", CreateBucketConfiguration={"LocationConstraint": "ap-northeast-1"})
        yield c


@pytest.fixture
def wh(monkeypatch, tmp_path):
    monkeypatch.setenv("BQ_LOCAL", "1")
    monkeypatch.setenv("BQ_LOCAL_DB", str(tmp_path / "bq.duckdb"))
    from etl.warehouse import LocalWarehouse
    w = LocalWarehouse()
    w.query(Path("sql/ddl/00_tables.sql").read_text(encoding="utf-8"))
    w.close()
    yield


def put_carrier_csv(s3, day, rows=3):
    body = "tracking_no,order_id,carrier_status,status_at\n" + "".join(
        f"MS{i:05d},{2_600_000 + i},配達完了,{day}T10:00:00+09:00\n" for i in range(rows))
    s3.put_object(Bucket="mihon-carrier-exchange", Key=f"status/{day}.csv", Body=body.encode())
