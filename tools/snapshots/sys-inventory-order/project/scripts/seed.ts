// 開発用データベースを作り直す（データはすべて架空）
import { mkdir, readFile, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { addDays, businessDaysBetween } from '../src/calendar.ts';

const DIR = process.env.DATA_DIR ?? './data/pg';
const TODAY = '2026-11-01';

const suppliers: [string, string, number][] = [
  ['S01', 'サンプル乳業', 2],
  ['S02', 'サンプル冷凍食品', 4],
  ['S03', 'サンプル食品工業', 3],
];

// SKU, 品名, 保管, 単位, 入数, ケース単価, 最低残存日数, 仕入先, 1 営業日の出荷（平均, ばらつき）
const items: [string, string, string, string, number, number, number, string, number, number][] = [
  ['M-1101', '業務用 生クリーム 35% 1L', '冷蔵', '本', 6, 4980, 3, 'S01', 14, 3],
  ['M-1102', '業務用 牛乳 1L', '冷蔵', '本', 12, 2280, 3, 'S01', 40, 8],
  ['E-1201', '液卵（全卵）1kg', '冷蔵', 'パック', 10, 6200, 2, 'S01', 6, 2],
  ['F-2201', '冷凍ブロッコリー 500g', '冷凍', '袋', 20, 5600, 60, 'S02', 25, 6],
  ['F-2203', '冷凍むきえび 1kg', '冷凍', '袋', 10, 18500, 60, 'S02', 8, 1.5],
  ['F-2207', '冷凍フライドポテト 1kg', '冷凍', '袋', 12, 3960, 90, 'S02', 18, 5],
  ['D-3301', '乾燥パスタ 1.6mm 5kg', '常温', '袋', 4, 6400, 180, 'S03', 5, 1.5],
  ['D-3305', '濃口しょうゆ 1.8L', '常温', '本', 6, 2520, 120, 'S03', 4, 1.5],
];

// ロット番号, SKU, 数量, 製造日, 賞味期限
const lots: [string, string, number, string, string][] = [
  ['M1101-1018', 'M-1101', 12, '2026-10-18', '2026-10-31'],
  ['M1101-1024', 'M-1101', 18, '2026-10-24', '2026-11-06'],
  ['M1101-1029', 'M-1101', 30, '2026-10-29', '2026-11-11'],
  ['M1102-1025', 'M-1102', 24, '2026-10-25', '2026-11-03'],
  ['M1102-1028', 'M-1102', 36, '2026-10-28', '2026-11-06'],
  ['M1102-1030', 'M-1102', 24, '2026-10-30', '2026-11-08'],
  ['E1201-1027', 'E-1201', 6, '2026-10-27', '2026-11-02'],
  ['E1201-1030', 'E-1201', 10, '2026-10-30', '2026-11-06'],
  ['F2201-0611', 'F-2201', 40, '2026-06-11', '2028-06-10'],
  ['F2201-0805', 'F-2201', 180, '2026-08-05', '2028-08-04'],
  ['F2203-0704', 'F-2203', 20, '2026-07-04', '2027-07-03'],
  ['F2207-0822', 'F-2207', 48, '2026-08-22', '2028-02-21'],
  ['D3301-0610', 'D-3301', 36, '2026-06-10', '2029-06-09'],
  ['D3305-0315', 'D-3305', 4, '2025-03-15', '2026-12-15'],
  ['D3305-0901', 'D-3305', 12, '2026-09-01', '2028-03-01'],
];

// 再現できる乱数（mulberry32）と正規分布
let state = 20261101;
const rand = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const normal = (mean: number, sd: number) => mean + sd * Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

// 出荷実績：直近 13 週の営業日・1 日に数件（得意先ごと）
const days = businessDaysBetween(addDays(TODAY, -91), TODAY);
const shipments: string[] = [];
for (const d of days) {
  for (const [sku, , , , , , , , mean, sd] of items) {
    let left = Math.max(0, Math.round(normal(mean, sd)));
    while (left > 0) {
      const qty = left <= 3 ? left : Math.min(left, 1 + Math.floor(rand() * Math.max(3, mean * 0.6)));
      shipments.push(`('${sku}', '${d}', ${qty})`);
      left -= qty;
    }
  }
}

await rm(DIR, { recursive: true, force: true });
await mkdir(dirname(DIR), { recursive: true });
const db = new PGlite(DIR);
await db.exec(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
await db.transaction(async (tx) => {
  for (const s of suppliers) await tx.query('INSERT INTO suppliers VALUES ($1, $2, $3)', s);
  for (const i of items) await tx.query('INSERT INTO items VALUES ($1, $2, $3, $4, $5, $6, $7, $8)', i.slice(0, 8));
  for (const l of lots) await tx.query('INSERT INTO lots VALUES ($1, $2, $3, $4, $5)', l);
  await tx.exec(`INSERT INTO shipments (sku, ship_date, qty) VALUES ${shipments.join(',\n')}`);
});

const count = async (table: string) => (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`)).rows[0]!.n.toLocaleString('ja-JP');
console.log(`データベースを作り直しました（${DIR}）`);
console.log(`  仕入先    ${await count('suppliers')} 件`);
console.log(`  商品      ${await count('items')} 件`);
console.log(`  ロット    ${await count('lots')} 件`);
console.log(`  出荷実績  ${await count('shipments')} 件（${days[0]} 〜 ${days.at(-1)}）`);
await db.close();
