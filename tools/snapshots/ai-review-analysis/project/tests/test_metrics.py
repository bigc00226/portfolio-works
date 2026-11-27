from absa import metrics


def test_wrong_polarity_is_a_false_positive_and_a_miss():
    gold, pred = [{"香り+"}, {"容器-"}], [{"香り-"}, {"容器-"}]
    assert metrics.counts(gold, pred) == (1, 1, 1)
    r = metrics.report(gold, pred)
    assert r["香り"]["f1"] == 0.0 and r["容器"]["f1"] == 1.0


def test_threshold_is_chosen_on_the_given_data():
    gold = [{"保湿+"}, set()]
    probs = [[0.3] + [0.0] * 11, [0.1] + [0.0] * 11]
    assert metrics.tune(gold, probs) == 0.3
