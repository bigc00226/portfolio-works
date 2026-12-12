"""日次の取り込み：全ページ・再実行・失敗のときの終了コードと通知"""
import datetime as dt

import mock_ec_api
from conftest import put_carrier_csv
from etl.main import main
from etl.warehouse import LocalWarehouse

DAY = dt.date(2026, 11, 3)
TOTAL = len(mock_ec_api.orders_updated_on(DAY))  # API の件数（1 ページ 100 件）


def q(sql):
    w = LocalWarehouse()
    try:
        return w.query(sql)[1]
    finally:
        w.close()


def test_all_pages(api, s3, hook, wh):
    put_carrier_csv(s3, DAY)
    assert main(["--date", str(DAY)]) == 0
    assert q("SELECT COUNT(*) FROM `mihon-dwh-dev.raw_ec.orders`")[0][0] == TOTAL


def test_rerun_does_not_duplicate(api, s3, hook, wh):
    put_carrier_csv(s3, DAY)
    assert main(["--date", str(DAY)]) == 0
    assert main(["--date", str(DAY)]) == 0  # Cloud Run の再試行・手での再実行
    n, uniq = q("SELECT COUNT(*), COUNT(DISTINCT order_id) FROM `mihon-dwh-dev.raw_ec.orders`")[0]
    assert (n, uniq) == (TOTAL, TOTAL)


def test_failure_exits_1_and_notifies(api, s3, hook, wh):
    # 物流会社の CSV がまだない
    assert main(["--date", str(DAY)]) == 1
    assert q("SELECT status FROM `mihon-dwh-dev.ops.job_runs`")[0][0] == "FAILED"
    assert len(hook) == 1 and "NoSuchKey" in hook[0]["text"]
