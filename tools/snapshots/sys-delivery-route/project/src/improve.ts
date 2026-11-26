import { VEHICLE_COST } from './construct.ts';
import type { Costs } from './matrix.ts';
import { feasible, schedule } from './schedule.ts';
import type { Order, Problem } from './types.ts';

const EPS = 1e-6;

/** ルートの重み：走行時間（分）＋ 使う車 1 台ごとに VEHICLE_COST */
const weight = (route: Order[], r: number, p: Problem, m: Costs) =>
  route.length ? schedule(route, p.vehicles[r]!, m).drive + VEHICLE_COST : 0;

/** 局所探索：2-opt と移動を、どちらも改善しなくなるまでくり返す */
export function improve(start: Order[][], p: Problem, m: Costs): Order[][] {
  const routes = start.map((r) => [...r]);
  for (let round = 0; round < 1000; round++) {
    let changed = false;
    for (let r = 0; r < routes.length; r++) {
      const better = twoOpt(routes[r]!, r, p, m);
      if (better) {
        routes[r] = better;
        changed = true;
      }
    }
    if (relocate(routes, p, m)) changed = true;
    if (!changed) break;
  }
  return routes;
}

/** 2-opt：ルートの i〜j 番目を逆順にして、走行時間が短くなる並びを探す */
export function twoOpt(route: Order[], r: number, p: Problem, m: Costs): Order[] | null {
  const v = p.vehicles[r]!;
  let best = route, bestDrive = schedule(route, v, m).drive;
  for (let i = 0; i < route.length - 1; i++) {
    for (let j = i + 1; j < route.length; j++) {
      const cand = [...best.slice(0, i), ...best.slice(i, j + 1).reverse(), ...best.slice(j + 1)];
      const s = schedule(cand, v, m);
      if (s.drive < bestDrive - EPS && feasible(s, v)) {
        best = cand;
        bestDrive = s.drive;
      }
    }
  }
  return best === route ? null : best;
}

/** 移動：1 件を別の位置か別の車へ。移した先で守ることを守れて、全体の重みが減るなら採用 */
export function relocate(routes: Order[][], p: Problem, m: Costs): boolean {
  for (let a = 0; a < routes.length; a++) {
    for (let i = 0; i < routes[a]!.length; i++) {
      const o = routes[a]![i]!;
      const rest = routes[a]!.filter((_, k) => k !== i);
      const restWeight = weight(rest, a, p, m);
      for (let b = 0; b < routes.length; b++) {
        const target = a === b ? rest : routes[b]!;
        const before = weight(routes[a]!, a, p, m) + (a === b ? 0 : weight(routes[b]!, b, p, m));
        for (let k = 0; k <= target.length; k++) {
          if (a === b && k === i) continue;
          const cand = [...target.slice(0, k), o, ...target.slice(k)];
          const s = schedule(cand, p.vehicles[b]!, m);
          if (!feasible(s, p.vehicles[b]!)) continue;
          const after = (a === b ? 0 : restWeight) + s.drive + VEHICLE_COST;
          if (after < before - EPS) {
            routes[a] = rest;
            routes[b] = cand;
            return true;
          }
        }
      }
    }
  }
  return false;
}
