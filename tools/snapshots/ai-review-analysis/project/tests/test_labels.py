import pytest

from absa import labels as L


def test_parse_and_vector():
    s = L.parse("保湿+ 容器-")
    assert s == {"保湿+", "容器-"}
    v = L.to_vector(s)
    assert len(v) == 12 and sum(v) == 2 and v[L.LABELS.index("容器-")] == 1.0


def test_unknown_label_is_an_error():
    with pytest.raises(ValueError):
        L.parse("保湿+ 色-")
