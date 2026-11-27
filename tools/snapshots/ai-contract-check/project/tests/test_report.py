from contract.report import NOTE, build
from contract.split import CONTRACTS


def test_report_hides_pii_and_says_it_is_not_legal_advice():
    html = build(CONTRACTS / "system_hoshu.txt")
    assert NOTE in html and "法的な助言ではありません" in html
    for raw in ("7654321", "金参拾万円"):
        assert raw not in html
