// 夕方便の配送計画を作って、今の配車（手作業）・初期解・改善後をくらべる
import { db, loadMap, loadProblem } from '../src/db.ts';
import { buildGraph } from '../src/graph.ts';
import { makePlans, type Plan } from '../src/plan.ts';
import { addDays, hm, today } from '../src/time.ts';

const day = process.argv[2] ?? addDays(today(), 1);
const p = await loadProblem(day);
const map = await loadMap();
const r = makePlans(p, buildGraph(map.nodes, map.roads));

const color = process.stdout.isTTY || process.env.FORCE_COLOR;
const paint = (code: number) => (s: string) => (color ? `\x1b[${code}m${s}\x1b[39m` : s);
const [red, green, dim] = [paint(31), paint(32), paint(90)];
const width = (s: string) => [...s.replace(/\x1b\[\d+m/g, '')].reduce((a, c) => a + (/[ -~]/.test(c) ? 1 : 2), 0);
const pad = (s: string, w: number) => s + ' '.repeat(Math.max(0, w - width(s)));
const km = (m: number) => `${(m / 1000).toFixed(1)} km`;
const late = (x: Plan) => (x.lateStops ? red(`${x.lateStops} 件（計 ${x.late} 分）`) : green('0 件'));

console.log(`夕方便の配送計画  ${day}  注文 ${p.orders.length} 件・コンテナ ${p.orders.reduce((a, o) => a + o.containers, 0)} 個・軽バン ${p.vehicles.length} 台（各 ${p.vehicles[0]!.capacity} 個）`);
console.log('');
const cols = [10, 7, 11, 9, 20];
console.log(dim(['', '車', '走行距離', '走行時間', '遅れ'].map((s, i) => pad(s, cols[i]!)).join('') + '最後に戻る'));
for (const [label, x] of [['今の配車', r.manual], ['初期解', r.initial], ['改善後', r.improved]] as const) {
  console.log([pad(label, cols[0]!), pad(`${x.vehicles} 台`, cols[1]!), pad(km(x.distance), cols[2]!), pad(hm(x.drive), cols[3]!), pad(late(x), cols[4]!), hm(x.finish)].join(''));
}
for (const x of r.manual.routes.filter((x) => x.load > x.vehicle.capacity)) {
  console.log(red(`今の配車：${x.vehicle.name}（${x.vehicle.areas.join('・')}）は積み切れない（コンテナ ${x.load}/${x.vehicle.capacity}）`));
}
if (r.improved.unassigned.length) console.log(red(`入らなかった注文 ${r.improved.unassigned.length} 件：${r.improved.unassigned.map((o) => o.id).join(' ')}`));
console.log('');
console.log('改善後のルート');
for (const x of r.improved.routes) {
  const lateStops = x.visits.filter((v) => v.late > 0).length;
  console.log(`  ${pad(x.vehicle.name, 7)}${pad(`${x.stops.length} 件`, 7)}${pad(`コンテナ ${x.load}/${x.vehicle.capacity}`, 16)}${hm(x.depart)} 発 → ${hm(x.back)} 着  ${pad(km(x.distance), 9)}${lateStops ? red(`遅れ ${lateStops} 件`) : ''}`.trimEnd());
}
console.log(dim(`計算 ${(r.ms / 1000).toFixed(2)} 秒（距離・時間の表 ${r.m.nodes.length} × ${r.m.nodes.length}・挿入法 → 2-opt と移動）`));
await db.close();
