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


def test_made_up_number_goes_back_to_the_router(monkeypatch, data, me):
    """回答にツールの結果にない番号があれば、router に戻ってツールを使い直す"""
    answers = iter([{"answer": "チケット番号は T-123456 です"}, {"answer": "依頼しました（HD-20261108-001）"}])
    routes = iter([{"tool": "none", "args": {}}, {"tool": "create_ticket", "args": {"category": "ハードウェア", "title": "トナーの交換"}},
                   {"tool": "none", "args": {}}])

    def fake_chat(messages, schema, max_tokens=256):
        return (next(answers) if "answer" in schema["properties"] else next(routes)), 0.0, 1

    monkeypatch.setattr(llm, "chat", fake_chat)
    s = graph.build().invoke({"question": "トナーの交換", "user": me, "today": TODAY, "steps": []})
    assert [x["tool"] for x in s["steps"]] == ["create_ticket"]
    assert "HD-20261108-001" in s["answer"]
