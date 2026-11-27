import pytest

from roster import data
from roster.solve import solve


@pytest.fixture(scope="session")
def december():
    """12 月の勤務表（data/requests.csv）を 1 回だけ作る（20 秒まで）"""
    p = data.load()
    return p, solve(p, seconds=20)
