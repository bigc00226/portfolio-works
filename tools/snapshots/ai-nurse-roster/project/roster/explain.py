"""解けないときの理由：どの制約の組が同時には満たせないか（CP-SAT の仮定 assumptions）"""
from ortools.sat.python import cp_model

from .model import Model


def why(p, seconds=10):
    mm = Model(p, explain=True)  # 名前の付いた制約を、仮定のリテラルで効かせたモデル（目的関数なし）
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = seconds
    solver.parameters.num_workers = 1
    if solver.solve(mm.m) != cp_model.INFEASIBLE:
        return []
    name = {lit.index: k for k, lit in mm.lits.items()}
    core = [name[i] for i in solver.sufficient_assumptions_for_infeasibility()]
    # 1 つずつ外して解き直し、外しても解けないままなら理由から除く（必要な条件だけ残す）
    for k in list(core):
        rest = [c for c in core if c != k]
        mm.m.clear_assumptions()
        mm.m.add_assumptions([mm.lits[c] for c in rest])
        if solver.solve(mm.m) == cp_model.INFEASIBLE:
            core = rest
    return core
