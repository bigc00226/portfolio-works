import pandas as pd

from churn import features

S = pd.Timestamp("2026-06-01")


def test_only_members_under_contract(tiny):
    f = features.snapshot(tiny, S)
    assert list(f.member_id) == ["A", "B"]  # C は 5/20 に解約済み


def test_label_is_churn_within_30_days(tiny):
    f = features.snapshot(tiny, S).set_index("member_id")
    assert f.churn.to_dict() == {"A": 1, "B": 0}  # A は 6/12 に解約


def test_features_use_only_the_past(tiny):
    """s より後の出来事を消しても特徴量は変わらない（未来の情報が入っていない）"""
    full = features.snapshot(tiny, S)[features.FEATURES]
    past = features.snapshot(tiny.until(S), S)[features.FEATURES]
    pd.testing.assert_frame_equal(full, past)
