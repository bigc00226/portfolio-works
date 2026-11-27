"""12 月の勤務表を作る

python -m roster.solve [--requests data/requests.csv] [--time 20]
"""
import argparse
import json
from pathlib import Path

from ortools.sat.python import cp_model

from . import data, explain, report
from . import rules as R
from .data import SHIFTS
from .model import Model

OUT = Path("out") / "roster_2026-12.json"


def solve(p, seconds=R.TIME_LIMIT):
    mm = Model(p)
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = seconds
    solver.parameters.num_workers = R.WORKERS
    status = solver.solve(mm.m)
    res = {"source": p.source, "status": solver.status_name(status), "seconds": round(solver.wall_time, 1),
           "vars": len(mm.m.proto.variables), "constraints": len(mm.m.proto.constraints)}
    if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        if mm.m.has_objective():
            res["objective"], res["bound"] = round(solver.objective_value), round(solver.best_objective_bound)
        month = range(len(p.days))
        res["roster"] = {n.id: "".join(SHIFTS[k] for t in month for k in range(4) if solver.value(mm.x[n.id, t, k])) for n in p.nurses}
    else:
        res["why"] = explain.why(p)
    return res


def main():
    ap = argparse.ArgumentParser(description="12 月の勤務表を作る（OR-Tools CP-SAT）")
    ap.add_argument("--requests", default="data/requests.csv")
    ap.add_argument("--time", type=float, default=R.TIME_LIMIT, help="時間の上限（秒）")
    a = ap.parse_args()
    p = data.load(a.requests)
    print(f"12 月の勤務表：{len(p.nurses)} 人 × {len(p.days)} 日（{p.source}：希望休 {len(p.wishes)} 件・指定休 {len(p.fixed)} 件）")
    res = solve(p, a.time)
    print("\n".join(report.lines(p, res)))
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"保存：{OUT.as_posix()}")


if __name__ == "__main__":
    main()
