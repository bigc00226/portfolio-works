"""クエリの費用：INFORMATION_SCHEMA.JOBS（ジョブの履歴）から、利用者ごと・日ごとの課金バイト"""
import datetime as dt
import unicodedata

from .config import CONF, ROOT

SQL = (ROOT / "sql" / "cost_by_user.sql").read_text(encoding="utf-8")
GIB = 1024 ** 3
R, X = "\x1b[31m", "\x1b[0m"


def width(s: str) -> int:
    return sum(2 if unicodedata.east_asian_width(ch) in "WF" else 1 for ch in s)


def pad(s: str, n: int) -> str:
    return s + " " * (n - width(s))


def report(wh, day: dt.date) -> list[str]:
    """直近の日数分の表を出し、確かめる日の分が上限を超えた利用者を返す"""
    conf = CONF["cost"]
    since = day - dt.timedelta(days=conf["days"] - 1)
    _, rows = wh.query(SQL, {"since": since, "day": day})
    users = {}
    for user, d, jobs, billed in rows:
        u = users.setdefault(user, {"jobs": 0, "days": {}})
        u["jobs"] += jobs
        u["days"][d] = billed / GIB
    limit = conf["limit_gib_per_day"]
    print(f"クエリの費用：{since:%m/%d}〜{day:%m/%d}（{conf['days']} 日）・課金バイト・上限 {limit} GiB/日（{day:%m/%d} の分で判定）")
    print(f"  {pad('利用者', 36)}  ジョブ    {conf['days']} 日の合計   {day:%m/%d} の分    概算")
    alerts = []
    for user, u in sorted(users.items(), key=lambda kv: -sum(kv[1]["days"].values())):
        total, today = sum(u["days"].values()), u["days"].get(day, 0)
        name = f"{conf['names'][user]}（{user.split('@')[0]}）" if user in conf["names"] else user
        usd = f"${total / 1024 * conf['usd_per_tib']:,.2f}"
        over = today > limit
        mark = f"  {R}✗ 上限を超えた{X}" if over else ""
        print(f"  {pad(name, 36)}  {u['jobs']:>6,}  {total:>9,.0f} GiB  {today:>7,.0f} GiB  {usd:>7}{mark}")
        if over:
            alerts.append(f"費用 {name}：{day} は {today:,.0f} GiB（上限 {limit} GiB/日）")
    return alerts
