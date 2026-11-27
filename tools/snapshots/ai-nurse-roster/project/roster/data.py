"""入力データ（data/ の CSV）と 12 月のカレンダー"""
import csv
from dataclasses import dataclass, field
from datetime import date, timedelta
from pathlib import Path

from . import rules as R

SHIFTS = "日夜明休"       # 日勤・夜勤（16 時間）・明け・休み
D, N, A, O = range(4)
WEEK = "月火水木金土日"


@dataclass
class Nurse:
    id: str
    role: str             # リーダー / 一般 / 新人 / 日勤のみ
    night_min: int        # 夜勤の回数（月）の下限と上限
    night_max: int
    preceptor: str = ""   # 新人の指導担当（プリセプター）

    @property
    def leader(self):
        return self.role == "リーダー"


@dataclass
class Problem:
    days: list[date]
    nurses: list[Nurse]
    last: dict[str, str]                                       # 11 月の最後の 5 日（"日夜明休日" など）
    wishes: set[tuple[str, int]] = field(default_factory=set)  # 希望休（人, 日）：できれば休み
    fixed: set[tuple[str, int]] = field(default_factory=set)   # 指定休（人, 日）：必ず休み
    offs: int = R.OFFS
    source: str = ""

    def holiday(self, t):
        """土日・年末（休日の体制）"""
        d = self.days[t]
        return d.weekday() >= 5 or d.day in R.YEAR_END

    def label(self, t):
        d = self.days[0] + timedelta(days=t)
        return f"{d.month}/{d.day:02d}（{WEEK[d.weekday()]}）"

    def nurse(self, sid):
        return next(n for n in self.nurses if n.id == sid)


def load(requests="data/requests.csv", month=(2026, 12), data=Path("data")):
    y, m = month
    days = [date(y, m, 1) + timedelta(days=i) for i in range(31) if (date(y, m, 1) + timedelta(days=i)).month == m]
    with open(data / "staff.csv", encoding="utf-8") as f:
        nurses = [Nurse(r["id"], r["role"], int(r["night_min"]), int(r["night_max"]), r["preceptor"]) for r in csv.DictReader(f)]
    with open(data / "last_month.csv", encoding="utf-8") as f:
        last = {r[0]: "".join(r[1:]) for r in list(csv.reader(f))[1:]}
    p = Problem(days, nurses, last, source=str(requests).replace("\\", "/"))
    with open(requests, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            t = date.fromisoformat(r["date"]).day - 1
            (p.fixed if r["kind"] == "指定" else p.wishes).add((r["id"], t))
    return p
