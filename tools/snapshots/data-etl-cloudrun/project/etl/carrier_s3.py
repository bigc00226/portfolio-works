"""物流会社が AWS の S3 に置く配送状況の CSV（status/<日付>.csv）"""
import csv
import datetime as dt
import io

import boto3

from .config import CARRIER_BUCKET, S3_ENDPOINT


def fetch_shipments(day: dt.date) -> list[dict]:
    s3 = boto3.client("s3", endpoint_url=S3_ENDPOINT, region_name="ap-northeast-1")
    obj = s3.get_object(Bucket=CARRIER_BUCKET, Key=f"status/{day.isoformat()}.csv")
    text = obj["Body"].read().decode("utf-8")
    return list(csv.DictReader(io.StringIO(text)))
