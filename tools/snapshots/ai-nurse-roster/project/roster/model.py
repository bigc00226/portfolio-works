"""勤務表の数理モデル（OR-Tools CP-SAT）

変数 x[人, 日, 勤務] は 0 か 1：その日の勤務が 日勤・夜勤・明け・休み のどれか。
日は 12/1 を 0 として数える。
"""
from ortools.sat.python import cp_model

from . import rules as R
from .data import SHIFTS, A, D, N, O, Problem


class Model:
    def __init__(self, p: Problem, explain=False):
        self.p, self.explain = p, explain
        self.m = cp_model.CpModel()
        self.lits = {}  # 制約の名前と仮定のリテラル
        H = 5  # 11 月の最後の 5 日も含める
        self.T = range(-H, len(p.days))
        self.x = {(n.id, t, k): self.m.new_bool_var(f"x[{n.id},{t},{k}]") for n in p.nurses for t in self.T for k in range(4)}
        self.hard()
        if explain:
            self.m.add_assumptions(self.lits.values())
        else:
            self.soft()

    def need(self, name, ct):
        """制約に名前を付ける（書き出したモデルやログで読めるように）"""
        ct.with_name(name)
        # 解けない理由を探すとき：仮定（assumption）のリテラルが真のときだけ効く制約にする
        if self.explain:
            ct.only_enforce_if(self.lits.setdefault(name, self.m.new_bool_var(name)))

    def hard(self):
        """必ず守る制約"""
        p, m, x = self.p, self.m, self.x
        month = range(len(p.days))
        ids = [n.id for n in p.nurses]
        leaders = [n.id for n in p.nurses if n.leader]
        new = [n.id for n in p.nurses if n.role == "新人"]
        for i in ids:
            for t in self.T:
                m.add_exactly_one(x[i, t, k] for k in range(4))  # 1 日に勤務は 1 つ
        # 11 月の最後の 5 日は、確定した勤務で固定する
        for i in ids:
            for t, s in zip(range(self.T.start, 0), p.last[i]):
                m.add(x[i, t, SHIFTS.index(s)] == 1)

        # 毎日の人数とリーダー
        for t in month:
            day = p.label(t)
            lo, hi = R.DAY_HOLIDAY if p.holiday(t) else (R.DAY_WEEKDAY, len(ids))
            self.need(f"{day} 日勤 {lo}〜{hi} 人", m.add_linear_constraint(sum(x[i, t, D] for i in ids), lo, hi))
            self.need(f"{day} 夜勤 {R.NIGHT} 人", m.add(sum(x[i, t, N] for i in ids) == R.NIGHT))
            self.need(f"{day} 日勤のリーダー", m.add(sum(x[i, t, D] for i in leaders) >= 1))
            self.need(f"{day} 夜勤のリーダー", m.add(sum(x[i, t, N] for i in leaders) >= 1))
            self.need(f"{day} 夜勤の新人は 1 人まで", m.add(sum(x[i, t, N] for i in new) <= 1))

        # 人ごとのルール
        for n in p.nurses:
            i = n.id
            for t in self.T[1:]:
                # 夜勤の翌日は明け（明けの前日は夜勤）、明けの翌日は休み
                m.add(x[i, t, A] == x[i, t - 1, N])
                m.add_implication(x[i, t - 1, A], x[i, t, O])
            # 連続勤務は 5 日まで：どの 6 日にも休みが 1 日以上
            for t in self.T[: len(self.T) - R.MAX_RUN]:
                m.add(sum(x[i, t + k, O] for k in range(R.MAX_RUN + 1)) >= 1)
            self.need(f"{i} 夜勤は月 {n.night_min}〜{n.night_max} 回", m.add_linear_constraint(sum(x[i, t, N] for t in month), n.night_min, n.night_max))
            self.need(f"{i} 公休 {p.offs} 日", m.add(sum(x[i, t, O] for t in month) == p.offs))
        for i, t in sorted(p.fixed):
            self.need(f"{i} {p.label(t)} 指定休", m.add(x[i, t, O] == 1))

    def soft(self):
        """できるだけ守る：目的関数（重みは rules.py）"""
        p, m, x = self.p, self.m, self.x
        month = range(len(p.days))
        missed = [x[i, t, O].Not() for i, t in sorted(p.wishes)]  # 希望休が通らない
        nights = [sum(x[n.id, t, N] for t in month) for n in p.nurses if n.role in ("リーダー", "一般")]
        weekend = [sum(x[n.id, t, D] + x[n.id, t, N] for t in month if p.holiday(t)) for n in p.nurses]
        # 公平さ：いちばん多い人と少ない人の差
        fair_night = self.spread(nights)
        fair_weekend = self.spread(weekend)
        # 新人の夜勤には、指導担当（プリセプター）も同じ夜に
        alone = []
        for n in p.nurses:
            if n.preceptor:
                for t in month:
                    b = m.new_bool_var(f"alone[{n.id},{t}]")
                    m.add(x[n.id, t, N] - x[n.preceptor, t, N] <= b)
                    alone.append(b)
        m.minimize(R.W_WISH * sum(missed) + R.W_NIGHT * fair_night + R.W_WEEKEND * fair_weekend + R.W_PAIR * sum(alone))

    def spread(self, counts):
        """最多と最少の差"""
        hi, lo = self.m.new_int_var(0, 31, ""), self.m.new_int_var(0, 31, "")
        self.m.add_max_equality(hi, counts)
        self.m.add_min_equality(lo, counts)
        return hi - lo
