import { PGlite } from '@electric-sql/pglite';
import { toMin } from './time.ts';
import type { Feature, ISODate, MapData, Node, Problem, Road } from './types.ts';

/** PostgreSQL（開発環境は PGlite・データは ./data/pg） */
export const db = new PGlite(process.env.DATA_DIR ?? './data/pg');

/** 手渡し：1 件 3 分 ＋ コンテナ 1 個ごとに 1 分 */
export const serviceTime = (containers: number) => 3 + containers;

export async function loadMap(): Promise<MapData> {
  const nodes = (await db.query<Node>('SELECT id, x, y FROM nodes ORDER BY id')).rows;
  const roads = (await db.query<Road>('SELECT id, a, b, length, kind, oneway, name FROM roads ORDER BY id')).rows;
  const features = (await db.query<Feature>('SELECT kind, name, points FROM map_features ORDER BY id')).rows;
  return { nodes, roads, features };
}

export async function loadProblem(day: ISODate): Promise<Problem> {
  const depot = (await db.query<{ node: number; name: string }>('SELECT node, name FROM depot')).rows[0]!;
  const vehicles = (
    await db.query<{ id: string; name: string; capacity: number; start_at: string; end_at: string; areas: string[] }>(
      'SELECT id, name, capacity, start_at::text, end_at::text, areas FROM vehicles ORDER BY id',
    )
  ).rows.map((v) => ({ id: v.id, name: v.name, capacity: v.capacity, start: toMin(v.start_at), end: toMin(v.end_at), areas: v.areas }));
  const orders = (
    await db.query<{ id: string; node: number; area: string; address: string; window_from: string; window_to: string; containers: number }>(
      'SELECT id, node, area, address, window_from::text, window_to::text, containers FROM orders WHERE day = $1 ORDER BY id',
      [day],
    )
  ).rows.map((o, i) => ({
    id: o.id,
    idx: i + 1,
    node: o.node,
    area: o.area,
    address: o.address,
    from: toMin(o.window_from),
    to: toMin(o.window_to),
    containers: o.containers,
    service: serviceTime(o.containers),
  }));
  return { day, depot, vehicles, orders };
}
