import { construct } from './construct.ts';
import type { Graph } from './graph.ts';
import { improve } from './improve.ts';
import { buildMatrix, type Costs, type Matrix } from './matrix.ts';
import { schedule, type Schedule } from './schedule.ts';
import type { Min, Order, Problem, Vehicle } from './types.ts';

export interface RoutePlan extends Schedule {
  vehicle: Vehicle;
  stops: Order[];
}

export interface Plan {
  /** 使う車のルート（届け先のない車は入れない） */
  routes: RoutePlan[];
  unassigned: Order[];
  vehicles: number;
  distance: number;
  drive: Min;
  late: Min;
  lateStops: number;
  load: number;
  /** いちばん遅くセンターに戻る時刻 */
  finish: Min;
}

export function summarize(routes: Order[][], p: Problem, m: Costs, unassigned: Order[] = []): Plan {
  const rs: RoutePlan[] = routes
    .map((stops, i) => ({ vehicle: p.vehicles[i]!, stops, ...schedule(stops, p.vehicles[i]!, m) }))
    .filter((r) => r.stops.length > 0);
  const sum = (f: (r: RoutePlan) => number) => rs.reduce((a, r) => a + f(r), 0);
  return {
    routes: rs,
    unassigned,
    vehicles: rs.length,
    distance: sum((r) => r.distance),
    drive: sum((r) => r.drive),
    late: sum((r) => r.late),
    lateStops: sum((r) => r.visits.filter((v) => v.late > 0).length),
    load: sum((r) => r.load),
    finish: Math.max(0, ...rs.map((r) => r.back)),
  };
}

/** 今の配車（手作業）：町ごとに担当の車が決まっていて、時間指定の早い順、同じ指定の中は近い順に回る */
export function manual(p: Problem, m: Costs): Order[][] {
  return p.vehicles.map((v) => {
    const mine = p.orders.filter((o) => v.areas.includes(o.area));
    const route: Order[] = [];
    for (let at = 0; mine.length > 0; ) {
      const from = Math.min(...mine.map((o) => o.from));
      const next = mine.filter((o) => o.from === from).sort((a, b) => m.time[at]![a.idx]! - m.time[at]![b.idx]!)[0]!;
      route.push(next);
      mine.splice(mine.indexOf(next), 1);
      at = next.idx;
    }
    return route;
  });
}

export interface Plans {
  m: Matrix;
  manual: Plan;
  initial: Plan;
  improved: Plan;
  /** 計算にかかった時間（ms） */
  ms: number;
}

/** 距離・時間の表 → 今の配車・初期解（挿入法）・改善後（2-opt と移動） */
export function makePlans(p: Problem, g: Graph): Plans {
  const t0 = performance.now();
  const m = buildMatrix(g, [p.depot.node, ...p.orders.map((o) => o.node)]);
  const init = construct(p, m);
  const routes = improve(init.routes, p, m);
  const ms = performance.now() - t0;
  return {
    m,
    manual: summarize(manual(p, m), p, m),
    initial: summarize(init.routes, p, m, init.unassigned),
    improved: summarize(routes, p, m, init.unassigned),
    ms,
  };
}
