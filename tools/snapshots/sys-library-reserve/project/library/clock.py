"""図書館の業務日（きょう）。開発中は環境変数 APP_TODAY で日付を固定できる（確認・録画用）"""
import os
from datetime import date

from django.utils import timezone


def today() -> date:
    fixed = os.environ.get("APP_TODAY")
    return date.fromisoformat(fixed) if fixed else timezone.localdate()
