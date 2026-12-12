"""開発用：架空の DWH と、本番を模したジョブの履歴を data/bq_local.duckdb に作る（データはすべて架空）

  python -m devtools.make_dwh                          11/15 の朝の取り込みまで（9/13〜11/14 の分）
  python -m devtools.make_dwh --skip-load 2026-11-15   その朝の取り込みが動かなかった状態（テスト用）

受注は平日 145〜165 件・土日 235〜265 件。10/29 は EC サイトが半日止まった日（61 件）。
受注・配送状況は毎朝 5:30 の取り込みで前日の分が入り、日別の売上は 6:00 に Dataform が作り直す。
INFORMATION_SCHEMA.JOBS（ジョブの履歴）は 11/08〜11/14 の 7 日分：取り込み（スクリプト）・Dataform・品質チェック・
ダッシュボード 2 つ（Looker Studio）・分析の 2 人。Web のアクセスログ（raw_web.events）は、ここでは空のテーブルだけ。
ops（チェックの結果）は消さない。
"""
import argparse
import datetime as dt
import random
import sys
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools.bq_local import BQLocal  # noqa: E402

JST = ZoneInfo("Asia/Tokyo")
FIRST = dt.date(2026, 9, 13)
OUTAGE = {dt.date(2026, 10, 29): 61}
GIB, MIB = 1024 ** 3, 1024 ** 2
PROJECT = "mihon-dwh-dev"
SA = lambda name: f"{name}@{PROJECT}.iam.gserviceaccount.com"  # noqa: E731

DDL = """
CREATE SCHEMA IF NOT EXISTS raw_ec;
CREATE SCHEMA IF NOT EXISTS raw_carrier;
CREATE SCHEMA IF NOT EXISTS marts;
CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_ec.orders` (
  order_id STRING, member_id STRING, ordered_at TIMESTAMP, status STRING, amount INT64,
  updated_at TIMESTAMP, _loaded_at TIMESTAMP
) OPTIONS (description = "受注（1 受注 1 行。取り込みが前日に更新された受注を MERGE）");
CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_carrier.shipments` (
  shipment_id STRING, order_id STRING, ship_date DATE, status STRING, _loaded_at TIMESTAMP
) OPTIONS (description = "配送状況（物流会社の S3 の CSV）");
CREATE OR REPLACE TABLE `mihon-dwh-dev.marts.kpi_daily_sales` (
  order_date DATE, orders INT64, sales INT64, cancelled INT64
) OPTIONS (description = "日別の売上（キャンセルを除く）。Dataform が毎朝作り直す");
CREATE SCHEMA IF NOT EXISTS raw_web;
CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_web.events` (
  event_time TIMESTAMP, event_date DATE, session_id STRING, campaign STRING, event_name STRING
) PARTITION BY event_date
OPTIONS (description = "Web のアクセスログ（1 イベント 1 行）");
"""


def at(day: dt.date, h: int, m: int = 0, s: int = 0) -> dt.datetime:
    return dt.datetime.combine(day, dt.time(h, m, s), JST)


def orders(rng: random.Random, last_load: dt.date):
    """受注・配送状況・日別の売上（last_load の朝 5:30 の取り込みと、6:00 の Dataform の時点）"""
    cut = at(last_load, 0)
    o_rows, s_rows, kpi = [], [], {}
    d = FIRST
    while d < last_load:
        n = OUTAGE.get(d) or (rng.randint(235, 265) if d.weekday() >= 5 else rng.randint(145, 165))
        for i in range(n):
            ordered = at(d, 0) + dt.timedelta(seconds=rng.randrange(86400))
            oid = f"{d:%y%m%d}{i + 1:04d}"
            member = None if rng.random() < 0.12 else f"M{rng.randrange(100000, 999999)}"
            amount = int(round(rng.lognormvariate(8.4, 0.6), -1))
            status, updated = "受注", ordered
            s1, s2 = rng.randrange(60), rng.randrange(60)  # 取り込みの秒（どの時点で切っても同じ乱数の並び）
            if rng.random() < 0.05:
                t = ordered + dt.timedelta(hours=rng.uniform(1, 20))
                if t < cut:
                    status, updated = "キャンセル", t
            else:
                t = at(d + dt.timedelta(days=rng.choice((1, 2))), rng.randint(13, 17), rng.randrange(60))
                if t < cut:
                    status, updated = "出荷済み", t
                    s_rows.append((f"S{oid}", oid, t.date(), "出荷", at(t.date() + dt.timedelta(days=1), 5, 30, s1)))
            loaded = at(updated.date() + dt.timedelta(days=1), 5, 30, s2)
            o_rows.append((oid, member, ordered, status, amount, updated, loaded))
            k = kpi.setdefault(d, [0, 0, 0])
            if status == "キャンセル":
                k[2] += 1
            else:
                k[0] += 1
                k[1] += amount
        d += dt.timedelta(days=1)
    return o_rows, s_rows, [(d, *v) for d, v in sorted(kpi.items())]


def jobs(rng: random.Random):
    """INFORMATION_SCHEMA.JOBS：11/08〜11/14（日本時間）"""
    rows = []

    def job(user, t, stype, billed, query, parent=None, job_id=None, cache=False, processed=None):
        jid = job_id or f"job_{rng.getrandbits(96):024x}"
        rows.append({"creation_time": t.astimezone(dt.timezone.utc), "project_id": PROJECT, "user_email": user, "job_id": jid,
                     "job_type": "QUERY", "statement_type": stype, "parent_job_id": parent, "state": "DONE",
                     "total_bytes_processed": processed if processed is not None else billed,
                     "total_bytes_billed": 0 if cache else billed, "cache_hit": cache, "query": query})
        return jid

    d = dt.date(2026, 11, 8)
    while d <= dt.date(2026, 11, 14):
        weekend = d.weekday() >= 5
        # 取り込み（Cloud Run ジョブ）：取り込んだあとの SQL を 1 つのスクリプトで。子のジョブは script_job_…_0, _1, …
        t = at(d, 5, 31, rng.randrange(10, 40))
        children = [("MERGE", 10 * MIB, "MERGE `mihon-dwh-dev.raw_ec.orders` T USING `mihon-dwh-dev.raw_ec.orders_stage` S ON T.order_id = S.order_id …"),
                    ("MERGE", 10 * MIB, "MERGE `mihon-dwh-dev.raw_carrier.shipments` T USING `mihon-dwh-dev.raw_carrier.shipments_stage` S …"),
                    ("CREATE_TABLE_AS_SELECT", int(rng.uniform(57, 64) * GIB),
                     "CREATE OR REPLACE TABLE `mihon-dwh-dev.marts.web_sessions` AS SELECT … FROM `mihon-dwh-dev.raw_web.events` WHERE event_date >= DATE_SUB(CURRENT_DATE(\"Asia/Tokyo\"), INTERVAL 90 DAY) …"),
                    ("INSERT", 10 * MIB, "INSERT INTO `mihon-dwh-dev.ops.load_checks` SELECT …")]
        parent = f"script_job_{rng.getrandbits(64):016x}"
        job(SA("etl-runner"), t, "SCRIPT", sum(c[1] for c in children), "BEGIN … END;", job_id=parent)
        for i, (stype, billed, q) in enumerate(children):
            job(SA("etl-runner"), t + dt.timedelta(seconds=1 + i * 6), stype, billed, q, parent=parent, job_id=f"{parent}_{i}")
        # Dataform（6:00）
        for i, (stype, billed) in enumerate([("CREATE_VIEW", 0), ("SELECT", 10 * MIB), ("SELECT", 10 * MIB), ("MERGE", 10 * MIB),
                                             ("SELECT", 10 * MIB), ("CREATE_TABLE_AS_SELECT", 10 * MIB), ("SELECT", 10 * MIB), ("SELECT", 10 * MIB)]):
            job(SA("dataform-runner"), at(d, 6, 0, 5 + i * 4), stype, billed, "-- Dataform …", processed=billed // 40)
        # 品質チェック（7:00）
        for i in range(11):
            job(SA("dq-watch"), at(d, 7, 0, 8 + i * 2), "SELECT", 10 * MIB, "SELECT …", processed=rng.randrange(20_000, 900_000))
        # 販促ダッシュボード：データソースのカスタムクエリが raw_web.events を日付で絞らずに読む（キャッシュに当たれば 0）
        for _ in range(rng.randint(8, 12) if weekend else rng.randint(18, 24)):
            job(SA("looker-promo"), at(d, rng.randint(9, 20), rng.randrange(60), rng.randrange(60)), "SELECT", int(rng.uniform(52, 60) * GIB),
                "SELECT campaign, event_date, COUNT(DISTINCT session_id) AS sessions FROM `mihon-dwh-dev.raw_web.events` GROUP BY campaign, event_date")
        for _ in range(rng.randint(10, 18) if weekend else rng.randint(25, 40)):
            job(SA("looker-promo"), at(d, rng.randint(9, 20), rng.randrange(60), rng.randrange(60)), "SELECT", 0, "SELECT campaign, … (cached)", cache=True)
        # 経営ダッシュボード：日別の売上だけを読む（最小の 10 MB）
        for _ in range(rng.randint(6, 10) if weekend else rng.randint(25, 40)):
            cache = rng.random() < 0.5
            job(SA("looker-exec"), at(d, rng.randint(8, 21), rng.randrange(60), rng.randrange(60)), "SELECT", 10 * MIB,
                "SELECT order_date, orders, sales FROM `mihon-dwh-dev.marts.kpi_daily_sales` WHERE order_date >= …", cache=cache, processed=40_960)
        # 分析の 2 人（平日だけ）
        if not weekend:
            for user, k, hi in (("k.sato@example.invalid", rng.randint(6, 14), 12), ("m.tanaka@example.invalid", rng.randint(1, 4), 3)):
                for _ in range(k):
                    job(user, at(d, rng.randint(9, 18), rng.randrange(60), rng.randrange(60)), "SELECT", int(rng.uniform(0.2, hi) * GIB), "SELECT …")
        d += dt.timedelta(days=1)
    return sorted(rows, key=lambda r: r["creation_time"])


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-load", type=dt.date.fromisoformat, help="その朝の取り込み（と Dataform）が動かなかった状態にする")
    args = ap.parse_args(argv)
    last = args.skip_load - dt.timedelta(days=1) if args.skip_load else dt.date(2026, 11, 15)
    Path("data").mkdir(exist_ok=True)
    bq = BQLocal()
    try:
        bq.execute(DDL)
        o, s, k = orders(random.Random(20261115), last)
        bq.load_rows("raw_ec.orders", ["order_id", "member_id", "ordered_at", "status", "amount", "updated_at", "_loaded_at"], o)
        bq.load_rows("raw_carrier.shipments", ["shipment_id", "order_id", "ship_date", "status", "_loaded_at"], s)
        bq.load_rows("marts.kpi_daily_sales", ["order_date", "orders", "sales", "cancelled"], k)
        j = jobs(random.Random(1108))
        bq.load_jobs(j)
    finally:
        bq.close()
    note = f"（{args.skip_load} の朝の取り込みが動かなかった状態）" if args.skip_load else ""
    print(f"受注 {len(o):,} 行・配送状況 {len(s):,} 行・日別の売上 {len(k)} 日（{FIRST:%m/%d}〜{last - dt.timedelta(days=1):%m/%d}）{note}")
    print(f"ジョブの履歴 {len(j):,} 件（11/08〜11/14）→ data/bq_local.duckdb")
    return 0


if __name__ == "__main__":
    sys.exit(main())
