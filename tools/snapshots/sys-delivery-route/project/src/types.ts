/** 0:00 からの分（16:30 → 990） */
export type Min = number;
/** YYYY-MM-DD */
export type ISODate = string;

/** 交差点・届け先の位置（地図の左上からのメートル） */
export interface Node {
  id: number;
  x: number;
  y: number;
}

export interface Road {
  id: number;
  a: number;
  b: number;
  /** m */
  length: number;
  kind: 'main' | 'street';
  /** true なら a → b の向きにしか通れない */
  oneway: boolean;
  name: string | null;
}

/** 地図に描くもの（川・公園・線路・駅） */
export interface Feature {
  kind: 'river' | 'park' | 'rail' | 'station';
  name: string;
  points: [number, number][];
}

export interface MapData {
  nodes: Node[];
  roads: Road[];
  features: Feature[];
}

export interface Vehicle {
  id: string;
  name: string;
  /** 積めるコンテナの数 */
  capacity: number;
  /** 出発できる時刻・センターに戻る期限 */
  start: Min;
  end: Min;
  /** 今の配車（手作業）で受け持っている町 */
  areas: string[];
}

export interface Order {
  id: string;
  /** 距離・時間の表の番号（0 はセンター） */
  idx: number;
  node: number;
  area: string;
  address: string;
  /** 時間指定 */
  from: Min;
  to: Min;
  containers: number;
  /** 手渡しにかかる時間 */
  service: Min;
}

export interface Problem {
  day: ISODate;
  depot: { node: number; name: string };
  vehicles: Vehicle[];
  orders: Order[];
}

/** 届け先 1 件の予定 */
export interface Visit {
  order: Order;
  arrive: Min;
  /** 手渡しを始める時刻（指定の時間より早く着いたら待つ） */
  begin: Min;
  wait: Min;
  /** 指定の終わりを過ぎた分 */
  late: Min;
  leave: Min;
}
