"""設定：今日の日付（動作確認のために環境変数で固定できる）と、問い合わせる人"""
import os
from datetime import date

TODAY = date.fromisoformat(os.environ.get("HELPDESK_TODAY", date.today().isoformat()))
USER_ID = os.environ.get("HELPDESK_USER", "E1001")
