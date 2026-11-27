"""カナリアの振り分け：申込者の一部（canary_share）を challenger に

同じ申込者は、何度申し込んでも同じモデル（申込者 ID のハッシュで 0〜99 の番号を決める）
"""
import hashlib

SALT = "canary-2026-11"  # 振り分けをやり直すときだけ変える


def bucket(customer_id: str) -> int:
    h = hashlib.sha256(f"{SALT}:{customer_id}".encode()).hexdigest()
    return int(h[:8], 16) % 100


def use_challenger(customer_id: str, share: float) -> bool:
    return bucket(customer_id) < round(share * 100)
