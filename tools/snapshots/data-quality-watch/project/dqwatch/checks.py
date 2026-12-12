"""チェックの中身。どれも (ok, 詳細) を返す。読むのは、確かめる日と比べる日の分だけ"""
import datetime as dt
import statistics

from .config import PROJECT

WEEK = dt.timedelta(weeks=1)


def counts(wh, table: str, date: str, days: list[dt.date]) -> dict:
    """日ごとの行数"""
    _, rows = wh.query(f"""
        SELECT {date} AS d, COUNT(*) AS n
        FROM `{PROJECT}.{table}`
        WHERE {date} IN ({", ".join(f"DATE '{d}'" for d in days)})
        GROUP BY d""")
    return dict(rows)


def arrival(wh, table: str, conf: dict, day: dt.date):
    """到着：その日の行がある"""
    n = counts(wh, table, conf["date"], [day]).get(day, 0)
    return n > 0, f"{day} の行 {n:,} 件" if n else f"{day} の行がない"


def volume(wh, table: str, conf: dict, day: dt.date):
    """件数：同じ曜日の過去 4 週の中央値と比べる（週末は平日より多い）"""
    weeks = [day - WEEK * w for w in range(1, 5)]
    c = counts(wh, table, conf["date"], [day, *weeks])
    n, base = c.get(day, 0), statistics.median(c.get(d, 0) for d in weeks)
    change = n / base - 1 if base else 0
    return abs(change) <= conf["volume"], f"{n:,} 件（基準 {base:,.0f}・{change:+.0%}）"


def unique(wh, table: str, conf: dict, day: dt.date):
    """重複：キーが同じ行がない"""
    keys = ", ".join(conf["unique"])
    _, rows = wh.query(f"""
        SELECT COUNT(*) FROM (
          SELECT {keys} FROM `{PROJECT}.{table}`
          WHERE {conf["date"]} = DATE '{day}'
          GROUP BY {keys} HAVING COUNT(*) > 1
        )""")
    n = rows[0][0]
    return n == 0, f"{keys} の重複 {n:,} 件" if n else keys


def not_null(wh, table: str, conf: dict, day: dt.date):
    """NULL：必須の列に NULL がない"""
    cols = conf["not_null"]
    _, rows = wh.query(f"""
        SELECT {", ".join(f"COUNTIF({c} IS NULL)" for c in cols)}
        FROM `{PROJECT}.{table}`
        WHERE {conf["date"]} = DATE '{day}'""")
    bad = [f"{c} {n:,} 件" for c, n in zip(cols, rows[0]) if n]
    return not bad, "、".join(bad) or ", ".join(cols)


# 名前 → (関数, checks.yaml のキー)。到着はどのテーブルにも
CHECKS = {"到着": (arrival, "date"), "件数": (volume, "volume"), "重複": (unique, "unique"), "NULL": (not_null, "not_null")}
