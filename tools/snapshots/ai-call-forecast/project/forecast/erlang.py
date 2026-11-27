"""アーラン C：30 分ごとの入電数から、サービスレベル（20 秒以内に 80%）に必要なオペレーターの人数"""
import math

INTERVAL_SEC = 30 * 60  # 1 コマ（30 分）の秒数


def traffic(calls, aht_sec):
    """呼量（アーラン）＝ 入電数 × 平均処理時間 ÷ コマの長さ（単位をそろえる）"""
    return calls * aht_sec / INTERVAL_SEC


def erlang_c(n, a):
    """n 人・呼量 a のとき、待たされる確率（アーラン B の漸化式から）"""
    if n <= a:
        return 1.0
    b = 1.0
    for k in range(1, n + 1):
        b = a * b / (k + a * b)
    return n * b / (n - a * (1 - b))


def service_level(n, a, aht_sec, target_sec=20):
    """target_sec 秒以内に出られる割合"""
    if n <= a:
        return 0.0
    return 1 - erlang_c(n, a) * math.exp(-(n - a) * target_sec / aht_sec)


def agents(calls, aht_sec, sl=0.8, target_sec=20):
    """サービスレベルを満たす最小の人数"""
    if calls <= 0:
        return 0
    a = traffic(calls, aht_sec)
    n = math.floor(a) + 1
    while service_level(n, a, aht_sec, target_sec) < sl:
        n += 1
    return n
