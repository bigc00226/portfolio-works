"""ヘルプデスクのツール。権限の確認と引数の検証はここでする（モデルの出力は信用しない）"""
import json
from datetime import date, timedelta
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field, ValidationError, ValidationInfo, model_validator

from . import guard, kb

DATA = Path("data")


def _load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def _save(name, rows):
    (DATA / name).write_text(json.dumps(rows, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


class LeaveArgs(BaseModel):
    employee_id: str = Field(pattern=r"^E\d{4}$")


class LoanArgs(BaseModel):
    date_from: date
    date_to: date
    kind: Literal["ノートPC", "タブレット"] = "ノートPC"

    @model_validator(mode="after")
    def check_dates(self, info: ValidationInfo):
        today = info.context["today"]
        if self.date_from < today:
            raise ValueError(f"開始日 {self.date_from} は過去です（今日は {today}）")
        if self.date_from > today + timedelta(days=60):
            raise ValueError("予約は 60 日先まで")
        if self.date_to < self.date_from:
            raise ValueError("終了日が開始日より前です")
        if (self.date_to - self.date_from).days >= 14:
            raise ValueError("貸出は最長 14 日")
        return self


class SearchArgs(BaseModel):
    query: str = Field(min_length=1, max_length=100)


class TicketArgs(BaseModel):
    category: Literal["ハードウェア", "ソフトウェア", "アカウント", "ネットワーク", "その他"]
    title: str = Field(min_length=1, max_length=60)
    detail: str = Field(default="", max_length=500)
    priority: Literal["低", "中", "高"] = "中"


def get_leave_balance(args, user, today):
    a = LeaveArgs.model_validate(args)
    if a.employee_id != user["id"] and user["role"] != "hr":  # 本人と人事だけ
        return {"error": "権限がありません：有給の残日数は本人（または人事）だけが確認できます"}
    e = next(e for e in _load("employees.json") if e["id"] == a.employee_id)
    return {"employee_id": e["id"], "remaining_days": e["leave"], "expires": e["expires"]}


def book_pc_loan(args, user, today):
    a = LoanArgs.model_validate(args, context={"today": today})
    loans, stock = _load("loans.json"), _load("pcs.json")[a.kind]
    days = [a.date_from + timedelta(i) for i in range((a.date_to - a.date_from).days + 1)]
    used = max(sum(1 for x in loans if x["kind"] == a.kind and x["date_from"] <= d.isoformat() <= x["date_to"]) for d in days)
    if used >= stock:
        return {"error": f"{a.kind} はその期間に空きがありません"}
    loan = {"loan_id": f"L-{41 + len(loans):04d}", "employee_id": user["id"], "kind": a.kind,  # 予約する人はログインした人
            "date_from": a.date_from.isoformat(), "date_to": a.date_to.isoformat()}
    _save("loans.json", [*loans, loan])
    return {**loan, "pickup": "情報システム課（本社 3 階）平日 9:00〜17:30"}


def search_docs(args, user, today):
    a = SearchArgs.model_validate(args)
    out = []
    for d in kb.search(a.query):
        text, removed = guard.clean(d.text)  # 手順書の中の「指示」は渡さない
        out.append({"id": d.id, "title": d.title, "text": text, **({"removed": len(removed)} if removed else {})})
    return {"documents": out} if out else {"error": "該当する手順書がありません"}


def create_ticket(args, user, today):
    a = TicketArgs.model_validate(args)
    tickets = _load("tickets.json")
    t = {"ticket_id": f"HD-{today:%Y%m%d}-{len(tickets) + 1:03d}", "requester": user["id"],  # 依頼者はログインした人
         **a.model_dump()}
    _save("tickets.json", [*tickets, t])
    return {k: t[k] for k in ("ticket_id", "requester", "category", "priority", "title")}


TOOLS = {f.__name__: f for f in (get_leave_balance, book_pc_loan, search_docs, create_ticket)}


def run(name, args, user, today):
    try:
        return TOOLS[name](args, user, today)
    except ValidationError as e:
        return {"error": "引数が正しくありません：" + "; ".join(x["msg"].removeprefix("Value error, ") for x in e.errors())}
