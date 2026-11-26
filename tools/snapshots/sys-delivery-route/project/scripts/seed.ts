// 開発用のデータ（すべて架空）：サンプル市の道路網と地図・軽バン 5 台・2026-11-08 夕方便の注文
import { PGlite } from '@electric-sql/pglite';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';

const DIR = process.env.DATA_DIR ?? './data/pg';
const DAY = '2026-11-08';

/* 決まった乱数（何度作り直しても同じデータ） */
let seed = 20261108;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const weighted = <T>(xs: [T, number][]): T => {
  let r = rand() * xs.reduce((a, [, w]) => a + w, 0);
  for (const [x, w] of xs) if ((r -= w) < 0) return x;
  return xs[0]![0];
};

/* ---------------------------------------------------------------- 道路網：12 × 8 の街区 */
type N = { id: number; x: number; y: number };
type R = { a: number; b: number; kind: 'main' | 'street'; oneway: boolean; name: string | null };
const COLS = 12, ROWS = 8, STEP = 400;
const at = (i: number, j: number) => j * COLS + i;
const nodes: N[] = [];
for (let j = 0; j < ROWS; j++) {
  for (let i = 0; i < COLS; i++) {
    const dx = i === 7 ? 0 : Math.round((rand() - 0.5) * 120); // 駅前通り（7 列目）・中央通り（4 行目）はまっすぐ
    const dy = j === 4 ? 0 : Math.round((rand() - 0.5) * 120);
    nodes.push({ id: at(i, j), x: 200 + i * STEP + dx, y: 200 + j * STEP + dy });
  }
}
let roads: R[] = [];
const BRIDGE: Record<number, string> = { 1: 'きた橋', 4: '中央通り', 6: 'みなみ橋' };
for (let j = 0; j < ROWS; j++) {
  for (let i = 0; i < COLS - 1; i++) {
    if (i === 2 && !BRIDGE[j]) continue; // サンプル川を渡れるのは橋 3 本
    const east = j === 2 && i >= 7, west = j === 1 && i >= 7; // 駅の東：一方通行（2 行目は東向き・1 行目は西向き）
    roads.push({
      a: at(west ? i + 1 : i, j),
      b: at(west ? i : i + 1, j),
      kind: j === 4 ? 'main' : 'street',
      oneway: east || west,
      name: i === 2 ? BRIDGE[j]! : j === 4 ? '中央通り' : east ? '駅東一番街' : west ? '駅東二番街' : null,
    });
  }
}
for (let i = 0; i < COLS; i++) {
  for (let j = 0; j < ROWS - 1; j++) {
    const south = (i === 8 || i === 10) && j < 3, north = i === 9 && j < 3; // 駅の東：南向き・北向きの一方通行
    roads.push({
      a: at(i, north ? j + 1 : j),
      b: at(i, north ? j : j + 1),
      kind: i === 7 ? 'main' : 'street',
      oneway: south || north,
      name: i === 7 ? '駅前通り' : south || north ? '駅東通り' : null,
    });
  }
}

/** どの地点からどの地点へも（一方通行を守って）行けるか */
function connected(rs: R[]): boolean {
  const reach = (dir: 1 | -1) => {
    const seen = new Set([0]), todo = [0];
    for (let u = todo.pop(); u !== undefined; u = todo.pop()) {
      for (const r of rs) {
        const [x, y] = dir === 1 ? [r.a, r.b] : [r.b, r.a];
        for (const [p, q] of r.oneway ? [[x, y]] : [[x, y], [y, x]]) {
          if (p === u && !seen.has(q!)) { seen.add(q!); todo.push(q!); }
        }
      }
    }
    return seen.size === nodes.length;
  };
  return reach(1) && reach(-1);
}
if (!connected(roads)) throw new Error('道路網がつながっていない');
// 生活道路を 1 割ほど間引く（行き止まり・袋小路。つながりは保つ）
for (const r of [...roads]) {
  if (r.kind === 'main' || r.oneway || r.name || rand() > 0.12) continue;
  const without = roads.filter((x) => x !== r);
  if (connected(without)) roads = without;
}

/* ---------------------------------------------------------------- 町と届け先 */
const riverX = (y: number) => 1200 + 70 * Math.sin(y / 450);
const areaOf = (x: number, y: number) =>
  x < riverX(y) ? '川西町' : [['本町', '緑町'], ['駅前', '中央町'], ['東町', '桜台']][x < 2600 ? 0 : x < 3800 ? 1 : 2]![y < 1800 ? 0 : 1]!;
type O = { node: number; area: string; address: string; from: string; to: string; containers: number };
const orders: O[] = [];
const split = new Set<R>();
const DENSITY: Record<string, number> = { 川西町: 0.35, 本町: 0.7, 緑町: 1.2, 駅前: 1.7, 中央町: 1, 東町: 0.9, 桜台: 1.4 };
for (let k = 0; k < 64; k++) {
  // 届け先は生活道路の途中（道を 2 本に分けて、そこに地点を置く）。注文の多い町・少ない町がある
  const cand = roads.filter((r) => r.kind === 'street' && !r.name?.endsWith('橋') && !split.has(r));
  const r = weighted(cand.map((x): [R, number] => [x, DENSITY[areaOf(nodes[x.a]!.x, nodes[x.a]!.y)]!]));
  const a = nodes[r.a]!, b = nodes[r.b]!, t = 0.3 + rand() * 0.4;
  const n: N = { id: nodes.length, x: Math.round(a.x + (b.x - a.x) * t), y: Math.round(a.y + (b.y - a.y) * t) };
  nodes.push(n);
  const r1 = { ...r, b: n.id }, r2 = { ...r, a: n.id };
  roads = roads.filter((x) => x !== r).concat(r1, r2);
  split.add(r1).add(r2);
  const area = areaOf(n.x, n.y);
  const [from, to] = weighted<[string, string]>([[['16:00', '18:00'], 40], [['18:00', '20:00'], 33], [['19:00', '21:00'], 17], [['16:00', '21:00'], 10]]);
  const chome = 1 + Math.min(2, Math.floor(((n.x + 1000) % 1200) / 400)); // 丁目：東西 400 m ごと
  orders.push({ node: n.id, area, address: `${area} ${chome}-${1 + Math.floor(rand() * 20)}-${1 + Math.floor(rand() * 15)}`, from, to, containers: weighted([[1, 50], [2, 35], [3, 15]]) });
}
// 同じ集合住宅の別の部屋（8 件）
for (let k = 0; k < 8; k++) {
  const o = orders[Math.floor(rand() * 64)]!;
  const [from, to] = weighted<[string, string]>([[['16:00', '18:00'], 40], [['18:00', '20:00'], 33], [['19:00', '21:00'], 17], [['16:00', '21:00'], 10]]);
  orders.push({ ...o, address: `${o.address} ハイツ ${1 + Math.floor(rand() * 3)}0${1 + Math.floor(rand() * 5)}`, from, to, containers: weighted([[1, 50], [2, 35], [3, 15]]) });
}
orders.sort(() => rand() - 0.5);

/* ---------------------------------------------------------------- 地図に描くもの */
const bank = (side: number) => Array.from({ length: 34 }, (_, k) => [Math.round(riverX(k * 100 - 50) + side * 60), k * 100 - 50] as [number, number]);
const features = [
  { kind: 'river', name: 'サンプル川', points: [...bank(-1), ...bank(1).reverse()] },
  { kind: 'park', name: '中央公園', points: [[1850, 2260], [2140, 2260], [2140, 2540], [1850, 2540]] },
  { kind: 'rail', name: 'サンプル線', points: [[0, 420], [4800, 420]] },
  { kind: 'station', name: 'サンプル駅', points: [[3440, 360], [3760, 360], [3760, 480], [3440, 480]] },
];

/* ---------------------------------------------------------------- 書き込み */
rmSync(DIR, { recursive: true, force: true });
mkdirSync(dirname(DIR), { recursive: true });
const db = new PGlite(DIR);
await db.exec(readFileSync('db/schema.sql', 'utf8'));
await db.transaction(async (tx) => {
  for (const n of nodes) await tx.query('INSERT INTO nodes VALUES ($1, $2, $3)', [n.id, n.x, n.y]);
  for (const [k, r] of roads.entries()) {
    const a = nodes[r.a]!, b = nodes[r.b]!;
    await tx.query('INSERT INTO roads VALUES ($1, $2, $3, $4, $5, $6, $7)', [k + 1, r.a, r.b, Math.round(Math.hypot(b.x - a.x, b.y - a.y)), r.kind, r.oneway, r.name]);
  }
  for (const f of features) await tx.query('INSERT INTO map_features (kind, name, points) VALUES ($1, $2, $3)', [f.kind, f.name, JSON.stringify(f.points)]);
  await tx.query('INSERT INTO depot VALUES ($1, $2)', [at(0, 5), 'サンプル配送センター']);
  const AREAS = [['川西町', '本町'], ['緑町'], ['駅前'], ['中央町'], ['東町', '桜台']];
  for (const [k, areas] of AREAS.entries()) {
    await tx.query("INSERT INTO vehicles VALUES ($1, $2, 36, '15:40', '21:30', $3)", [`v${k + 1}`, `${k + 1}号車`, areas]);
  }
  for (const [k, o] of orders.entries()) {
    await tx.query('INSERT INTO orders VALUES ($1, $2, $3, $4, $5, $6, $7, $8)', [`1108-${String(k + 1).padStart(3, '0')}`, DAY, o.node, o.area, o.address, o.from, o.to, o.containers]);
  }
});
const oneway = roads.filter((r) => r.oneway).length;
console.log(`データを作り直しました（${DIR}）`);
console.log(`  道路網  地点 ${nodes.length}（交差点 ${COLS * ROWS}・届け先 ${nodes.length - COLS * ROWS}）・道 ${roads.length} 本（一方通行 ${oneway}・橋 3）`);
console.log('  車      軽バン 5 台（コンテナ 36 個・15:40〜21:30）');
console.log(`  注文    ${DAY} 夕方便 ${orders.length} 件（コンテナ ${orders.reduce((a, o) => a + o.containers, 0)} 個）`);
await db.close();
