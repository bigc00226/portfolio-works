from contract.split import CONTRACTS, split, to_int


def test_articles_paragraphs_items():
    arts = split((CONTRACTS / "web_seisaku.txt").read_text(encoding="utf-8"))
    assert [a.no for a in arts] == list(range(1, 10))
    assert [p.no for p in arts[1].paragraphs] == [1, 2] and len(arts[1].paragraphs[1].items) == 2


def test_kanji_numbers():
    assert [to_int(s) for s in ["1", "１２", "十", "十二", "二十一"]] == [1, 12, 10, 12, 21]
    arts = split((CONTRACTS / "himitsu_hoji.txt").read_text(encoding="utf-8"))
    assert [a.no for a in arts] == list(range(1, 13))
