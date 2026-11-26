import { shortest, type Graph, type Tree } from './graph.ts';

/** 地点（0 = センター、1〜 = 届け先）どうしの走行時間（分）と距離（m） */
export interface Costs {
  time: number[][];
  dist: number[][];
}

export interface Matrix extends Costs {
  /** 地点ごとの最短経路の木（地図に経路を描くときに使う） */
  trees: Tree[];
  /** 地点 → 交差点・届け先 */
  nodes: number[];
}

/** 地点の数だけダイクストラ法を回して、距離・時間の表を作る（一方通行があるので行と列で向きが違う） */
export function buildMatrix(g: Graph, nodes: number[]): Matrix {
  const trees = nodes.map((n) => shortest(g, n));
  return {
    time: trees.map((t) => nodes.map((n) => t.time[n]!)),
    dist: trees.map((t) => nodes.map((n) => t.dist[n]!)),
    trees,
    nodes,
  };
}
