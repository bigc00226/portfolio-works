import type { Costs } from './matrix.ts';
import { feasible, schedule } from './schedule.ts';
import type { Order, Problem } from './types.ts';

/** 車を 1 台増やすときの重み（分）：走行時間が少し増えても、台数を増やさない方を選ぶ */
export const VEHICLE_COST = 60;

/**
 * 初期解（挿入法）：時間指定の早い順（同じならセンターから遠い順）に、
 * 走行時間の増え方がいちばん小さい位置へ 1 件ずつ入れる。
 * 入れてよいのは、積載量・時間指定・戻る期限を守れる位置だけ。
 */
export function construct(p: Problem, m: Costs): { routes: Order[][]; unassigned: Order[] } {
  const routes: Order[][] = p.vehicles.map(() => []);
  const unassigned: Order[] = [];
  const queue = [...p.orders].sort((a, b) => a.from - b.from || a.to - b.to || m.time[0]![b.idx]! - m.time[0]![a.idx]!);
  for (const o of queue) {
    let best: { r: number; i: number; cost: number } | null = null;
    for (let r = 0; r < routes.length; r++) {
      const route = routes[r]!, v = p.vehicles[r]!;
      const base = route.length ? schedule(route, v, m).drive : -VEHICLE_COST;
      for (let i = 0; i <= route.length; i++) {
        const s = schedule([...route.slice(0, i), o, ...route.slice(i)], v, m);
        if (!feasible(s, v)) continue;
        if (!best || s.drive - base < best.cost) best = { r, i, cost: s.drive - base };
      }
    }
    if (best) routes[best.r]!.splice(best.i, 0, o);
    else unassigned.push(o);
  }
  return { routes, unassigned };
}
