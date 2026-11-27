from satei import features


def test_range_is_in_order(trained, cars):
    p, lo, hi = trained.predict(features.frame(cars))
    assert (lo <= p).all() and (p <= hi).all()


def test_range_covers_about_80_percent_of_new_cars(trained, test_set):
    """学習に出てこない車で、10〜90% の範囲に入る割合は 80% 前後（75〜85%）"""
    _, lo, hi = trained.predict(features.frame(test_set))
    cover = ((lo <= test_set.price) & (test_set.price <= hi)).mean()
    assert 0.75 <= cover <= 0.85, f"範囲に入った割合 {cover:.1%}"
