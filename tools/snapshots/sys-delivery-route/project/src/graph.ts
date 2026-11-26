import type { Node, Road } from './types.ts';

/** 走る速さ（km/h）：幹線 30・生活道路 18 */
export const SPEED = { main: 30, street: 18 } as const;

export interface Edge {
  to: number;
  /** m */
  length: number;
  /** 分 */
  time: number;
}

/** 交差点・届け先ごとの「そこから出ていく道」 */
export type Graph = Edge[][];

export function buildGraph(nodes: Node[], roads: Road[]): Graph {
  const g: Graph = nodes.map(() => []);
  const add = (from: number, to: number, r: Road) =>
    g[from]!.push({ to, length: r.length, time: (r.length / 1000 / SPEED[r.kind]) * 60 });
  for (const r of roads) {
    add(r.a, r.b, r);
    if (!r.oneway) add(r.b, r.a, r);
  }
  return g;
}

/** 1 地点からの最短経路（走行時間で）。prev をたどると経路になる */
export interface Tree {
  time: number[];
  dist: number[];
  prev: number[];
}

/** ダイクストラ法：まだ確定していない地点のうち、いちばん早く着ける地点から広げていく */
export function shortest(g: Graph, from: number): Tree {
  const time = g.map(() => Infinity), dist = g.map(() => Infinity), prev = g.map(() => -1);
  const heap = new MinHeap();
  time[from] = 0;
  dist[from] = 0;
  heap.push(0, from);
  for (let top = heap.pop(); top; top = heap.pop()) {
    const [t, u] = top;
    if (t > time[u]!) continue; // もっと早く着く道が見つかっている
    for (const e of g[u]!) {
      if (t + e.time < time[e.to]!) {
        time[e.to] = t + e.time;
        dist[e.to] = dist[u]! + e.length;
        prev[e.to] = u;
        heap.push(time[e.to]!, e.to);
      }
    }
  }
  return { time, dist, prev };
}

/** 最短経路の木から、出発地点 → to に通る交差点・届け先 */
export function pathTo(tree: Tree, to: number): number[] {
  const path = [to];
  while (tree.prev[path[0]!]! >= 0) path.unshift(tree.prev[path[0]!]!);
  return path;
}

/** 最小ヒープ（[走行時間, 地点]） */
class MinHeap {
  private items: [number, number][] = [];

  push(key: number, value: number): void {
    const a = this.items;
    a.push([key, value]);
    for (let i = a.length - 1; i > 0; ) {
      const p = (i - 1) >> 1;
      if (a[p]![0] <= a[i]![0]) break;
      [a[p], a[i]] = [a[i]!, a[p]!];
      i = p;
    }
  }

  pop(): [number, number] | undefined {
    const a = this.items, top = a[0], last = a.pop();
    if (a.length > 0 && last) {
      a[0] = last;
      for (let i = 0; ; ) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l]![0] < a[m]![0]) m = l;
        if (r < a.length && a[r]![0] < a[m]![0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i]!, a[m]!];
        i = m;
      }
    }
    return top;
  }
}
