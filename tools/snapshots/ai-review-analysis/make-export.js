/*
 * The data of the ai-review-analysis video: a fictional EC shop's review export (みほんコスメ, a self-developed demo),
 * made from the reviews written by hand in reviews-src/*.tsv (family / stars / aspect labels / text).
 *
 *   node tools/snapshots/ai-review-analysis/make-export.js
 *
 * What the export simulates (seeded, deterministic):
 *   - products: 12 product families, most with two variants (本品 / 詰め替え, お試し, 3 本セット), each its own product_id;
 *   - each review is posted on one variant (texts that talk about 詰め替え / パウチ lean to the refill);
 *   - 20% of the reviews of a two-variant family were also posted by the same reviewer on the other variant (copy and
 *     paste; half of the copies differ only in full-width / half-width characters or a trailing space), and a few were
 *     posted twice in a row (a double submit). These copies are what a random row split leaks into the test set.
 *   - dates between 2025-05-01 and 2026-10-31 (the video is on 2026-11-05); review ids in posting order.
 * Labels: the hand-written annotation, written out as 「保湿+ 香り-」 (aspect + / −, empty = no aspect).
 * Writes project/data/reviews.csv and project/data/products.csv.
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, 'reviews-src');
const OUT = path.join(__dirname, 'project', 'data');
const CODES = { 保: '保湿', 香: '香り', 刺: '刺激', 使: '使用感', 価: '価格', 容: '容器' };
const PRODUCTS = [
  ['A1', 'A', 'うるおい化粧水', '本品 200mL', 2640], ['A2', 'A', 'うるおい化粧水', '詰め替え 180mL', 2200],
  ['B1', 'B', 'さっぱり化粧水', '本品 400mL', 990],
  ['C1', 'C', 'しっとり乳液', '本品 120mL', 2860], ['C2', 'C', 'しっとり乳液', 'お試し 30mL', 880],
  ['D1', 'D', '薬用美容液', '本品 30mL', 4950],
  ['E1', 'E', 'オールインワンジェル', '本品 80g', 1980], ['E2', 'E', 'オールインワンジェル', '詰め替え 75g', 1650],
  ['F1', 'F', '泡洗顔', '本品 150mL', 1320], ['F2', 'F', '泡洗顔', '詰め替え 130mL', 990],
  ['G1', 'G', 'ボディソープ', '本品 480mL', 1100], ['G2', 'G', 'ボディソープ', '詰め替え 400mL', 770],
  ['H1', 'H', 'ハンドクリーム', '本品 50g', 660], ['H2', 'H', 'ハンドクリーム', '3 本セット', 1320],
  ['I1', 'I', 'シャンプー', '本品 400mL', 1540], ['I2', 'I', 'シャンプー', '詰め替え 350mL', 1210],
  ['J1', 'J', 'トリートメント', '本品 400g', 1540], ['J2', 'J', 'トリートメント', '詰め替え 350g', 1210],
  ['K1', 'K', '日焼け止めミルク', '本品 40mL', 1870],
  ['L1', 'L', '泡ハンドソープ', '本品 250mL', 550], ['L2', 'L', '泡ハンドソープ', '詰め替え 500mL', 660],
];

/* seeded random numbers (mulberry32) */
let seed = 20261105;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];

const reviews = [];
for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith('.tsv')).sort()) {
  fs.readFileSync(path.join(SRC, f), 'utf8').split(/\r?\n/).forEach((line, i) => {
    if (!line.trim() || line.startsWith('#')) return;
    const [fam, star, lab, text] = line.split('\t');
    if (!text) throw new Error(`${f}:${i + 1}: 4 fields expected`);
    const labels = lab === '-' ? '' : lab.split(' ').map((c) => CODES[c[0]] + c[1]).join(' ');
    reviews.push({ fam, rating: +star, labels, text });
  });
}

/* a copy that differs only in the form of the characters (NFKC would undo it) */
const wide = (s) => s.replace(/[0-9A-Za-z]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0));
const VARIANTS = [(s) => wide(s), (s) => s + ' ', (s) => s.replace(/。$/, '。　'), (s) => s.replace(/！/g, '!').replace(/、/g, '､')];

const T0 = Date.parse('2025-05-01T09:00:00+09:00'), T1 = Date.parse('2026-10-31T21:00:00+09:00');
const rows = [];
for (const r of reviews) {
  const vars = PRODUCTS.filter((p) => p[1] === r.fam);
  const refill = /詰め替え|パウチ/.test(r.text);
  const main = vars.length > 1 && rnd() < (refill ? 0.6 : 0.35) ? vars[1] : vars[0];
  const at = T0 + Math.floor(rnd() * (T1 - T0));
  rows.push({ ...r, product: main[0], at });
  if (vars.length > 1 && rnd() < 0.2) {
    const other = vars.find((p) => p !== main);
    const text = rnd() < 0.5 ? pick(VARIANTS)(r.text) : r.text;
    rows.push({ ...r, text, product: other[0], at: Math.min(T1, at + Math.floor(rnd() * 20 * 86400e3)) });
  } else if (rnd() < 0.015) {
    rows.push({ ...r, product: main[0], at: at + 60e3 + Math.floor(rnd() * 120e3) });
  }
}
rows.sort((a, b) => a.at - b.at);

const q = (v) => (/[",\n]|^\s|\s$/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v));
const iso = (t) => new Date(t + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
const csv = ['review_id,product_id,rating,posted_at,text,labels',
  ...rows.map((r, i) => [`R${String(i + 1).padStart(4, '0')}`, r.product, r.rating, iso(r.at), r.text, r.labels].map(q).join(','))].join('\n') + '\n';
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'reviews.csv'), csv);
fs.writeFileSync(path.join(OUT, 'products.csv'), ['product_id,family,name,variant,price', ...PRODUCTS.map((p) => p.map(q).join(','))].join('\n') + '\n');
const norm = (s) => s.normalize('NFKC').replace(/\s+/g, '');
console.log(`reviews ${reviews.length} → rows ${rows.length} (copies ${rows.length - reviews.length}, ` +
  `exact copies ${rows.length - new Set(rows.map((r) => r.text)).size}, after NFKC ${rows.length - new Set(rows.map((r) => norm(r.text))).size})`);
