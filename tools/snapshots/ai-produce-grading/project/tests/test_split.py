from grading import data, split


def test_views_of_a_fruit_stay_together():
    """同じ果実の 4 枚が、学習と検証の両方に入らない"""
    train, val = split.split(data.load_labels(split.TRAIN_DAYS))
    both = {r["fruit_id"] for r in train} & {r["fruit_id"] for r in val}
    assert not both, f"両方に入った果実 {len(both)} 果"
