import type { Costs } from './matrix.ts';
import type { Min, Order, Vehicle, Visit } from './types.ts';

export interface Schedule {
  visits: Visit[];
  depart: Min;
  back: Min;
  /** 遅れ（分）の合計 */
  late: Min;
  /** 積むコンテナの数 */
  load: number;
  /** 走行時間（分）・距離（m） */
  drive: Min;
  distance: number;
}

/**
 * 1 台の時刻表：センターを出て route の順に届け、センターに戻る。
 * 出発は、最初の届け先の時間指定に合わせる（早く出て待たない）。
 */
export function schedule(route: Order[], v: Vehicle, m: Costs): Schedule {
  const first = route[0];
  const depart = first ? Math.max(v.start, first.from - m.time[0]![first.idx]!) : v.start;
  const visits: Visit[] = [];
  let t = depart, at = 0, late = 0, load = 0, drive = 0, distance = 0;
  for (const o of route) {
    const arrive = t + m.time[at]![o.idx]!;
    const begin = Math.max(arrive, o.from); // 指定の時間より早く着いたら待つ
    const lateBy = Math.max(0, Math.round(begin - o.to));
    visits.push({ order: o, arrive, begin, wait: begin - arrive, late: lateBy, leave: begin + o.service });
    late += lateBy;
    load += o.containers;
    drive += m.time[at]![o.idx]!;
    distance += m.dist[at]![o.idx]!;
    t = begin + o.service;
    at = o.idx;
  }
  drive += m.time[at]![0]!;
  distance += m.dist[at]![0]!;
  return { visits, depart, back: t + m.time[at]![0]!, late, load, drive, distance };
}

/** 積載量・時間指定・戻る期限を守れているか */
export const feasible = (s: Schedule, v: Vehicle): boolean =>
  s.load <= v.capacity && s.late === 0 && s.back <= v.end;
