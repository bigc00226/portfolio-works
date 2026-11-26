// 商品説明を埋め込む（商品名・カテゴリ・説明 → 384 次元）→ cache/item-vectors.json
//   npm run embed
import { mkdir, writeFile } from 'node:fs/promises';
import { loadShop } from '../src/data.mjs';
import { openEmbedder } from '../src/embedder.mjs';

const t0 = Date.now();
const shop = await loadShop();
const em = await openEmbedder();
console.log(`モデル ${em.model}（ブラウザー内・WebAssembly）`);
const text = (p) => `${p.name}。${p.categoryName}。${p.description}`;
const vectors = {};
for (let i = 0; i < shop.products.length; i += 16) {
  const batch = shop.products.slice(i, i + 16);
  (await em.embed(batch.map(text), 'query')).forEach((v, j) => { vectors[batch[j].id] = v.map((x) => Math.round(x * 1e6) / 1e6); });
  process.stdout.write(`\r  ${Math.min(i + 16, shop.products.length)} / ${shop.products.length} 商品`);
}
console.log('');
await em.close();
await mkdir('cache', { recursive: true });
await writeFile('cache/item-vectors.json', JSON.stringify(vectors));
console.log(`cache/item-vectors.json に保存（${Object.keys(vectors).length} 商品・${vectors[shop.products[0].id].length} 次元・${((Date.now() - t0) / 1000).toFixed(1)} 秒）`);
