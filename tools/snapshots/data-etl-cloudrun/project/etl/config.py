"""設定（Cloud Run ジョブでは環境変数とシークレットから。ローカルは .env）"""
import os
from zoneinfo import ZoneInfo

from dotenv import load_dotenv

load_dotenv()  # ローカルは .env（Cloud Run ジョブには .env はない）

JST = ZoneInfo("Asia/Tokyo")  # Cloud Run のコンテナは UTC。営業日はいつも日本時間で数える

EC_API_URL = os.environ.get("EC_API_URL", "http://localhost:4791")
EC_API_TOKEN = os.environ.get("EC_API_TOKEN", "")  # 本番は Secret Manager（ec-api-token）
CARRIER_BUCKET = os.environ.get("CARRIER_BUCKET", "mihon-carrier-exchange")  # 物流会社の S3（AWS）
S3_ENDPOINT = os.environ.get("S3_ENDPOINT") or None  # ローカルは moto（http://localhost:4792）
WEBHOOK_URL = os.environ.get("WEBHOOK_URL", "")  # 失敗の通知（Slack の #data-alerts）
EXECUTION = os.environ.get("CLOUD_RUN_EXECUTION", "local")  # Cloud Run ジョブの実行 ID
ATTEMPT = int(os.environ.get("CLOUD_RUN_TASK_ATTEMPT", "0"))
