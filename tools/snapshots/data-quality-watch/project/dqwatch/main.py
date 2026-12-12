"""データ品質の監視（Cloud Run ジョブ mihon-dq-watch・Cloud Scheduler が毎朝 7:00 に起動）

  python -m dqwatch.main                         チェックと費用（ジョブはこれ）
  python -m dqwatch.main checks                  チェックだけ
  python -m dqwatch.main cost                    クエリの費用だけ
  python -m dqwatch.main backtest raw_ec.orders --to 2026-11-14 --days 28
                                                 件数のチェックを過去の日に当てはめる（失敗した日を出す）
"""
import argparse
import datetime as dt
import sys

from . import checks, cost
from .config import CONF, JST
from .notify import notify
from .warehouse import warehouse

G, R, X = "\x1b[32m", "\x1b[31m", "\x1b[0m"
WD = "月火水木金土日"
COLS = ["run_at", "target_date", "check_name", "table_name", "ok", "detail"]


def clock(wh):
    """今の時刻と、確かめる日（checks.yaml の day を BigQuery で計算する）"""
    _, rows = wh.query(f"SELECT CURRENT_TIMESTAMP() AS now, {CONF['day']} AS day")
    now, day = rows[0]
    return now.astimezone(JST), day


def run_checks(wh, now: dt.datetime, day: dt.date) -> list[str]:
    print(f"データ品質のチェック：{now:%Y-%m-%d %H:%M}（日本時間）・対象日 {day}")
    results, failed = [], []
    for table, conf in CONF["tables"].items():
        for name, (fn, key) in checks.CHECKS.items():
            if key not in conf:
                continue
            ok, detail = fn(wh, table, conf, day)
            print(f"  {G + '✓' if ok else R + '✗'}{X} {name}  {table:22} {detail}")
            results.append((now, day, name, table, ok, detail))
            if not ok:
                failed.append(f"{name} {table}：{detail}")
    wh.insert("ops.dq_results", COLS, results)
    print(f"成功 {len(results) - len(failed)}・失敗 {len(failed)} → ops.dq_results に {len(results)} 行")
    return failed


def backtest(wh, table: str, to: dt.date, days: int) -> None:
    conf = CONF["tables"][table]
    first = to - dt.timedelta(days=days - 1)
    print(f"バックテスト：件数 {table}（{first:%m/%d}〜{to:%m/%d} の {days} 日・±{conf['volume']:.0%}）")
    failed = 0
    for i in range(days):
        d = first + dt.timedelta(days=i)
        ok, detail = checks.volume(wh, table, conf, d)
        if not ok:
            failed += 1
            print(f"  {R}✗{X} {d:%m/%d}（{WD[d.weekday()]}）{detail}")
    print(f"{days} 日のうち、失敗 {failed} 日")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="dqwatch")
    sub = ap.add_subparsers(dest="cmd")
    sub.add_parser("checks")
    sub.add_parser("cost")
    b = sub.add_parser("backtest")
    b.add_argument("table")
    b.add_argument("--to", type=dt.date.fromisoformat, required=True)
    b.add_argument("--days", type=int, default=28)
    args = ap.parse_args(argv)
    wh = warehouse()
    try:
        if args.cmd == "backtest":
            backtest(wh, args.table, args.to, args.days)
            return 0
        now, day = clock(wh)
        alerts = []
        if args.cmd in (None, "checks"):
            alerts += run_checks(wh, now, day)
        if args.cmd in (None, "cost"):
            alerts += cost.report(wh, day)
        if alerts:
            notify(f"データ品質の監視：{day} の分で {len(alerts)} 件", alerts)
        return 0
    finally:
        wh.close()


if __name__ == "__main__":
    sys.exit(main())
