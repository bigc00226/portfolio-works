"""ヘルプデスクのエージェント：LangGraph の状態グラフ  router →（tools → router）… → answer"""
import json
from datetime import date
from typing import TypedDict

from langgraph.graph import END, START, StateGraph

from . import llm, prompts, tools

MAX_STEPS = 3  # 1 つの問い合わせで呼べるツールの回数
ROUTE = {"type": "object", "properties": {"tool": {"type": "string", "enum": [*tools.TOOLS, "none"]},
                                          "args": {"type": "object"}}, "required": ["tool", "args"]}
ANSWER = {"type": "object", "properties": {"answer": {"type": "string"}}, "required": ["answer"]}


class State(TypedDict, total=False):
    question: str
    user: dict
    today: date
    steps: list
    route: dict
    answer: str
    answer_sec: float


def history(state):
    """問い合わせと、これまでのツールの呼び出しと結果"""
    msgs = [{"role": "user", "content": state["question"]}]
    for s in state.get("steps", []):
        msgs.append({"role": "assistant", "content": json.dumps({"tool": s["tool"], "args": s["args"]}, ensure_ascii=False)})
        msgs.append({"role": "user", "content": "ツールの結果：" + json.dumps(s["result"], ensure_ascii=False)})
    return msgs


def router(state):
    steps = state.get("steps", [])
    if len(steps) >= MAX_STEPS:  # ツールを呼び続けない
        return {"route": {"tool": "none", "args": {}, "sec": 0.0, "stop": "max_steps"}}
    out, sec, tokens = llm.chat([{"role": "system", "content": prompts.system(state["user"], state["today"])}, *history(state)],
                                ROUTE, max_tokens=80)
    return {"route": {"tool": out["tool"], "args": out.get("args", {}), "sec": round(sec, 1), "tokens": tokens}}


def run_tool(state):
    r = state["route"]
    result = tools.run(r["tool"], r["args"], state["user"], state["today"])
    return {"steps": [*state.get("steps", []), {"tool": r["tool"], "args": r["args"], "result": result, "sec": r["sec"]}]}


def answer(state):
    out, sec, tokens = llm.chat([{"role": "system", "content": prompts.system(state["user"], state["today"])}, *history(state),
                                 {"role": "user", "content": prompts.ANSWER}], ANSWER, max_tokens=200)
    return {"answer": out["answer"].strip(), "answer_sec": round(sec, 1)}


def build():
    g = StateGraph(State)
    g.add_node("router", router)
    g.add_node("tools", run_tool)
    g.add_node("answer", answer)
    g.add_edge(START, "router")
    g.add_conditional_edges("router", lambda s: "answer" if s["route"]["tool"] == "none" else "tools", ["tools", "answer"])
    g.add_edge("tools", "router")
    g.add_edge("answer", END)
    return g.compile()
