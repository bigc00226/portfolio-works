from absa import baseline


def test_keywords_find_the_aspect_and_its_polarity():
    assert baseline.predict("ポンプがすぐ壊れました。") == {"容器-"}
    assert baseline.predict("香りが好きです。") == {"香り+"}


def test_negation_flips_the_polarity():
    assert baseline.predict("しみませんでした。") == {"刺激+"}
    assert baseline.predict("べたつかないのが良い。") == {"使用感+"}
