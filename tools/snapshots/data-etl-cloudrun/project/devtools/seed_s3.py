"""開発用：物流会社の S3（moto）にバケットを作り、配送状況の CSV を置く

  python -m devtools.seed_s3                     バケットだけ
  python -m devtools.seed_s3 --put 2026-11-03    その日の CSV を置く（物流会社は毎朝 6 時ごろに置く）
"""
import argparse
import csv
import datetime as dt
import io
import random

import boto3

from etl.config import CARRIER_BUCKET, S3_ENDPOINT

STATUS = ["集荷済み", "輸送中", "配達中", "配達完了", "持ち戻り"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--put", type=dt.date.fromisoformat)
    a = ap.parse_args()
    s3 = boto3.client("s3", endpoint_url=S3_ENDPOINT, region_name="ap-northeast-1")
    try:
        s3.create_bucket(Bucket=CARRIER_BUCKET, CreateBucketConfiguration={"LocationConstraint": "ap-northeast-1"})
    except s3.exceptions.BucketAlreadyOwnedByYou:
        pass
    print(f"バケット：s3://{CARRIER_BUCKET}")
    if a.put:
        r = random.Random(a.put.toordinal() + 7)
        f = io.StringIO()
        w = csv.writer(f)
        w.writerow(["tracking_no", "order_id", "carrier_status", "status_at"])
        n = 640 + r.randint(0, 80)
        for i in range(n):
            at = dt.datetime.combine(a.put, dt.time(8), dt.timezone(dt.timedelta(hours=9))) + dt.timedelta(minutes=r.randint(0, 780))
            w.writerow([f"MS{a.put:%y%m%d}{i:05d}", 2_600_000 + r.randint(0, 1999), r.choices(STATUS, [20, 25, 20, 33, 2])[0], at.isoformat()])
        key = f"status/{a.put.isoformat()}.csv"
        s3.put_object(Bucket=CARRIER_BUCKET, Key=key, Body=f.getvalue().encode("utf-8"))
        print(f"置いた：s3://{CARRIER_BUCKET}/{key}（{n} 件）")


if __name__ == "__main__":
    main()
