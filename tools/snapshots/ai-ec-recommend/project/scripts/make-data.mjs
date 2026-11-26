// 開発用データ（架空）：サンプル雑貨店の商品と、1 年分（2025/11/10〜2026/11/09）の閲覧・購入ログを作る
//   npm run data → data/products.json・data/events.jsonl
import { mkdir, writeFile } from 'node:fs/promises';
import { CATEGORIES, SERIES, SOLD_OUT } from './catalog.mjs';

// 乱数（mulberry32）：同じ種から毎回同じデータになる
let seed = 20261109;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (xs, w = () => 1) => { const ws = xs.map(w), t = ws.reduce((a, b) => a + b, 0); let r = rnd() * t; for (let i = 0; i < xs.length; i++) if ((r -= ws[i]) < 0) return xs[i]; return xs.at(-1); };
const DAY0 = Date.UTC(2025, 10, 10), DAYS = 365;
const ymd = (d) => new Date(DAY0 + d * 864e5).toISOString().slice(0, 10);

// 商品：シリーズ × 種類
const products = [];
for (const s of SERIES) {
  s.v.forEach(([label, price], i) => {
    const id = `${s.key}-${i + 1}`;
    products.push({
      id, series: s.key, category: s.cat, categoryName: CATEGORIES[s.cat],
      name: label ? `${s.name}（${label}）` : s.name, variant: label, price, description: s.desc,
      consumable: !!s.consumable, launch: s.launch || '2025-06-01', stock: SOLD_OUT.includes(id) ? 0 : 5 + Math.floor(rnd() * 60),
    });
  });
}
const bySeries = (key, day) => products.filter((p) => p.series === key && p.launch <= ymd(day));
const available = (cat, day) => SERIES.filter((s) => s.cat === cat && (s.launch || '2025-06-01') <= ymd(day));
// 発売から 3 週間は「新着」で見られやすい
const weight = (s, day) => s.pop * ((s.launch || '') > ymd(day - 28) ? 4 : 1);
// 一緒に買う種類：同じ大きさ（1〜2杯・26cm・500ml …）や色をそろえやすい
const tag = (p) => (p.variant.match(/\d〜\d杯|\d+cm|\d+ml|黒|青|赤/) || [])[0];
const pickVariant = (cands, like) => { const t = like && tag(like); const same = t ? cands.filter((p) => p.variant.includes(t)) : []; return same.length && rnd() < 0.85 ? pick(same) : pick(cands); };

const events = [];
const impulse = SERIES.filter((s) => s.impulse);
const catW = { coffee: 3, tea: 2, kitchen: 2.5, bath: 1.5, stationery: 2.5, outdoor: 1.5, daily: 0.3, interior: 1.6 };
let sid = 0;
for (let u = 1; u <= 2400; u++) {
  const user = `M${String(u).padStart(4, '0')}`;
  const likes = [pick(Object.keys(catW), (c) => catW[c]), pick(Object.keys(catW), (c) => catW[c])];
  const n = 1 + Math.floor(24 * rnd() ** 2.5);
  for (let k = 0; k < n; k++) {
    // 冬が近づくほど少し増える
    const day = Math.min(DAYS - 1, Math.floor(DAYS * rnd() ** 0.8));
    const cat = rnd() < 0.85 ? pick(likes) : pick(Object.keys(catW), (c) => catW[c]);
    const series = available(cat, day);
    if (!series.length) continue;
    const s = pick(series, (x) => weight(x, day));
    const seedItem = pick(bySeries(s.key, day));
    let t = DAY0 + day * 864e5 + (8 + rnd() * 14) * 36e5;
    const session = `S${String(++sid).padStart(6, '0')}`;
    const add = (type, p) => { events.push({ ts: new Date(t).toISOString(), user, session, type, item: p.id }); t += (40 + rnd() * 150) * 1000; };
    add('view', seedItem);
    for (let j = Math.floor(rnd() * 5); j > 0; j--) { const o = pick(series, (x) => weight(x, day)); add('view', pick(bySeries(o.key, day))); }
    const bought = [];
    if (rnd() < 0.55) bought.push(seedItem);
    for (const w of s.with) {
      const cands = bySeries(w, day);
      if (cands.length && rnd() < 0.38) { const p = pickVariant(cands, seedItem); add('view', p); bought.push(p); }
    }
    // ついでに買う：同じカテゴリのほかの商品・まったく別の商品・レジ横の定番（エコバッグ・除菌シート …）
    if (rnd() < 0.3) bought.push(pick(bySeries(pick(series).key, day)));
    if (rnd() < 0.1) { const o = available(pick(Object.keys(catW)), day); if (o.length) bought.push(pick(bySeries(pick(o).key, day))); }
    if (bought.length && rnd() < 0.3) bought.push(pick(bySeries(pick(impulse, (x) => x.impulse).key, day)));
    for (const p of new Set(bought)) add('buy', p);
  }
}
// 動作確認用の会員（M0042）：10/18 に細口ケトル（1.0L）とペーパーフィルター（1〜2杯用）を買っている
for (const [i, item] of ['kettle-2', 'filter-1'].entries()) {
  events.push({ ts: `2026-10-18T11:${20 + i * 3}:00.000Z`, user: 'M0042', session: 'S999001', type: 'view', item });
  events.push({ ts: `2026-10-18T11:${21 + i * 3}:00.000Z`, user: 'M0042', session: 'S999001', type: 'buy', item });
}
events.sort((a, b) => a.ts.localeCompare(b.ts));

await mkdir('data', { recursive: true });
await writeFile('data/products.json', JSON.stringify(products, null, 1));
await writeFile('data/events.jsonl', events.map((e) => JSON.stringify(e)).join('\n') + '\n');
const count = (type) => events.filter((e) => e.type === type).length;
console.log(`商品 ${products.length}（${Object.keys(CATEGORIES).length} カテゴリ・在庫切れ ${SOLD_OUT.length}・新商品 ${products.filter((p) => p.launch > '2026-10-01').length}）`);
console.log(`会員 2,400 人・セッション ${new Set(events.map((e) => e.session)).size.toLocaleString()}`);
console.log(`閲覧 ${count('view').toLocaleString()} 件・購入 ${count('buy').toLocaleString()} 件（${events[0].ts.slice(0, 10)}〜${events.at(-1).ts.slice(0, 10)}）`);
