"""データの読み込み：data/ の CSV（scripts/make_data.py が作った合成データ）"""
from dataclasses import dataclass, replace
from pathlib import Path

import pandas as pd

DATA = Path(__file__).resolve().parents[1] / "data"


@dataclass(frozen=True)
class Data:
    members: pd.DataFrame   # 会員（入会日・プラン・入会の経路・解約日）
    usage: pd.DataFrame     # 週ごとの視聴（見た週だけ）
    support: pd.DataFrame   # 問い合わせ
    payments: pd.DataFrame  # 請求と支払い（失敗・再試行も）
    web: pd.DataFrame       # ページの閲覧（ヘルプ・料金・解約）

    def until(self, s):
        """s より前に起きたことだけのデータ（s の時点で本当に分かっていたこと）"""
        s = pd.Timestamp(s)
        return replace(
            self,
            usage=self.usage[self.usage.week + pd.Timedelta(days=7) <= s],
            support=self.support[self.support.date < s],
            payments=self.payments[self.payments.date < s],
            web=self.web[self.web.date < s],
        )


def load(path=DATA):
    def read(name, dates):
        return pd.read_csv(path / f"{name}.csv", parse_dates=dates)

    return Data(
        members=read("members", ["signup_date", "cancel_date"]),
        usage=read("usage_weekly", ["week"]),
        support=read("support_tickets", ["date"]),
        payments=read("payments", ["date"]),
        web=read("web_events", ["date"]),
    )
