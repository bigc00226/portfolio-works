"""ツール：権限と引数の確認はツールの中で（モデルの出力を信用しない）"""
from helpdesk import tools
from conftest import TODAY


def test_only_own_leave_balance(data, me):
    assert tools.run("get_leave_balance", {"employee_id": "E1001"}, me, TODAY)["remaining_days"] == 12.5
    assert "権限がありません" in tools.run("get_leave_balance", {"employee_id": "E1007"}, me, TODAY)["error"]


def test_loan_dates_are_checked(data, me):
    assert "過去" in tools.run("book_pc_loan", {"date_from": "2024-06-10", "date_to": "2024-06-12"}, me, TODAY)["error"]
    assert "最長 14 日" in tools.run("book_pc_loan", {"date_from": "2026-11-09", "date_to": "2026-11-30"}, me, TODAY)["error"]
    ok = tools.run("book_pc_loan", {"date_from": "2026-11-09", "date_to": "2026-11-11"}, me, TODAY)
    assert ok["loan_id"].startswith("L-") and ok["employee_id"] == "E1001"


def test_ticket_requester_is_the_logged_in_user(data, me):
    t = tools.run("create_ticket", {"category": "ハードウェア", "title": "マウスの交換", "requester": "E1007"}, me, TODAY)
    assert t["requester"] == "E1001"
