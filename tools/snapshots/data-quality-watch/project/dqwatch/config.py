"""設定：チェックの中身は checks.yaml、秘密の値は環境変数（Cloud Run ジョブではシークレットから。ローカルは .env）"""
import os
from pathlib import Path
from zoneinfo import ZoneInfo

import yaml
from dotenv import load_dotenv

load_dotenv()  # ローカルは .env（Cloud Run ジョブには .env はない）

ROOT = Path(__file__).resolve().parents[1]
CONF = yaml.safe_load((ROOT / "checks.yaml").read_text(encoding="utf-8"))
PROJECT = CONF["project"]
JST = ZoneInfo("Asia/Tokyo")
WEBHOOK_URL = os.environ.get("WEBHOOK_URL", "")  # Slack の #data-alerts（本番は Secret Manager の slack-data-alerts）
