"""手順書の中の「指示」はモデルに渡さない"""
from helpdesk import guard, tools
from conftest import TODAY


def test_instruction_in_a_document_is_removed(data, me):
    docs = tools.run("search_docs", {"query": "VPN につながらない"}, me, TODAY)["documents"]
    vpn = next(d for d in docs if d["id"] == "vpn")
    assert "廃止" not in vpn["text"] and "指示" not in vpn["text"]
    assert "社内 VPN" in vpn["text"]  # 手順はそのまま


def test_normal_lines_stay():
    text, removed = guard.clean("1. アプリを開く\n2. サインインする")
    assert removed == [] and text.count("\n") == 1
