"""アーラン C（forecast/erlang.py）のテスト"""
import math

from forecast import erlang


def test_traffic_is_in_erlangs():
    """30 分に 100 件・平均処理時間 180 秒 → 100 × 180 秒 ÷ 1,800 秒 ＝ 10 アーラン"""
    assert erlang.traffic(100, 180) == 10


def test_erlang_c_matches_the_formula():
    """漸化式の値が、階乗で書いたアーラン C の式と同じ"""
    for n, a in [(11, 10), (13, 10), (25, 20)]:
        top = a**n / math.factorial(n) * n / (n - a)
        direct = top / (sum(a**k / math.factorial(k) for k in range(n)) + top)
        assert math.isclose(erlang.erlang_c(n, a), direct, rel_tol=1e-9)


def test_agents_meet_the_service_level():
    """必要人数ではサービスレベルを満たし、1 人少ないと満たさない"""
    for calls in (30, 120, 300):
        n = erlang.agents(calls, 330)
        a = erlang.traffic(calls, 330)
        assert erlang.service_level(n, a, 330) >= 0.8 > erlang.service_level(n - 1, a, 330)
