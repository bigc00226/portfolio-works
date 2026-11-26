// 商品どうしの近さを確かめる：npm run similar -- <商品ID>
//   一緒に買われた商品（協調フィルタリング）と、埋め込みがあれば説明の近い商品を、上位 10 件ずつ
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { loadShop } from '../src/data.mjs';
import { itemCF } from '../src/cf.mjs';
import { contentSim } from '../src/content.mjs';

const id = process.argv[2];
const shop = await loadShop();
const name = (x) => shop.product(x).name;
const score = (s) => (Number.isInteger(s) ? `${s} 回` : s.toFixed(3)).padStart(7);
console.log(`${name(id)}（${id}）`);

console.log('\n一緒に買われた（協調フィルタリング）');
const cf = itemCF(shop.sessions, 'buy').similar(id, 10);
if (!cf.length) console.log('  （購入の履歴がありません）');
cf.forEach((r, i) => console.log(`  ${String(i + 1).padStart(2)}. ${score(r.score)}  ${name(r.id)}`));

if (existsSync('cache/item-vectors.json')) {
  console.log('\n説明が近い（埋め込みのコサイン類似度）');
  const near = contentSim(JSON.parse(await readFile('cache/item-vectors.json', 'utf8'))).similar(id, 10);
  near.forEach((r, i) => console.log(`  ${String(i + 1).padStart(2)}. ${score(r.score)}  ${name(r.id)}`));
}
