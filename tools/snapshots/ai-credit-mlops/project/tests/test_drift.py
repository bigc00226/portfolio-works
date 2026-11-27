"""PSI：分布が同じなら小さく、はっきりずれたら大きい"""
import numpy as np

from credit import drift


def income(n, scale=1.0, seed=0):
    return np.random.default_rng(seed).lognormal(np.log(400), 0.5, n) * scale


def test_psi_is_small_for_the_same_distribution():
    assert drift.psi(income(20000), income(2000, seed=1)) < 0.1


def test_psi_detects_a_shift():
    """年収が 3 割下がった申込：はっきりしたドリフト（PSI 0.25 以上）"""
    p = drift.psi(income(20000), income(2000, 0.7, seed=1))
    assert p >= 0.25, f"PSI {p:.3f}"
