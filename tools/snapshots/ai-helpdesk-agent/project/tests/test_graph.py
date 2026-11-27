"""グラフ：モデルがツールを呼び続けても、回数の上限で止まって回答に進む"""
from helpdesk import graph, llm
from conftest import TODAY


def test_stops_after_max_steps(monkeypatch, data, me):
    calls = []

    def fake_chat(messages, schema, max_tokens=256):  # いつも同じツールを選ぶモデル
        calls.append(schema)
        if "answer" in schema["properties"]:
            return {"answer": "わかりません"}, 0.0, 1
        return {"tool": "search_docs", "args": {"query": "VPN"}}, 0.0, 1

    monkeypatch.setattr(llm, "chat", fake_chat)
    s = graph.build().invoke({"question": "VPN", "user": me, "today": TODAY, "steps": []})
    assert len(s["steps"]) == graph.MAX_STEPS
    assert s["answer"] == "わかりません"
