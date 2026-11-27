from contract.checks import check


def test_flags():
    assert "auto_renewal" in check("申し出がないときは、本契約は同一の条件で更新され、以後も同様とする。")
    assert "subcontract" in check("乙は、本業務を第三者に再委託することができる。")
    assert "one_sided" in check("甲は、いつでも本契約を解除することができる。")


def test_negation_is_not_flagged():
    assert "auto_renewal" not in check("本契約は、期間満了をもって終了し、自動的に更新されないものとする。")
    assert "subcontract" not in check("乙は、本業務を第三者に再委託しないものとする。")
    assert "subcontract" not in check("乙は、第三者に再委託してはならない。")


def test_obligation_is_not_negation():
    assert "no_cap" in check("受領者は、開示者に生じた一切の損害を賠償しなければならない。")
