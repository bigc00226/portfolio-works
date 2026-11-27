import pandas as pd

from churn import targeting


def test_value_is_expected_loss_times_save_rate_minus_cost():
    df = pd.DataFrame({"member_id": ["a", "b", "c"], "plan": ["basic", "premium", "basic"]})
    months = {"basic": 20, "premium": 20, "annual": 30}
    t = targeting.choose(df, [0.5, 0.05, 0.01], months, save_rate=0.3, cost=500)
    # a: 0.5 × (1480 × 0.7 × 20) × 0.3 − 500 = 2,608  b: 0.05 × (3280 × 0.7 × 20) × 0.3 − 500 = 188.8  c: マイナス
    assert list(t.member_id) == ["a", "b"]
    assert t.value.round(1).tolist() == [2608.0, 188.8]
