// オフライン評価：「あわせて買いたい」を、過去のログで当たるか確かめる
//   評価用のセッションで最初に買った商品からおすすめ 10 件を出し、同じセッションでほかに買った商品が入るか
//   npm run eval
import { loadShop, itemsOf } from '../src/data.mjs';
import { randomSplit, timeSplit } from '../src/split.mjs';
import { itemCF, popular } from '../src/cf.mjs';
import { recallAt, ndcgAt, coverage, popularShare } from '../src/metrics.mjs';
import { readFile } from 'node:fs/promises';
import { contentSim } from '../src/content.mjs';
import { hybrid } from '../src/hybrid.mjs';

const shop = await loadShop();
// 最後の 2 週間を評価用に（それより前のログだけで学習する）
const { train, test } = timeSplit(shop.sessions, '2026-10-27');
const cases = test.map((s) => itemsOf(s, 'buy')).filter((b) => b.length >= 2).map(([seed, ...targets]) => ({ seed, targets }));
const isNew = (id) => shop.product(id).launch >= '2026-10-01';
const days = test.map((s) => s.day).sort();
console.log(`学習 ${train.length.toLocaleString()} セッション・評価 ${cases.length.toLocaleString()} 件（うち新商品から ${cases.filter((c) => isNew(c.seed)).length} 件）`);
console.log(`評価に使ったセッション：${days[0]}〜${days.at(-1)}`);

const pop = popular(train);
const cf = itemCF(train, 'buy');
const models = { '人気順（ベースライン）': pop, '協調フィルタリング': cf };
models['ハイブリッド（＋埋め込み）'] = hybrid(cf, contentSim(JSON.parse(await readFile('cache/item-vectors.json', 'utf8'))));
const top20 = pop.ranked.slice(0, 20).map((r) => r.id);
const mean = (xs, f) => xs.reduce((a, x) => a + f(x), 0) / xs.length;
const pct = (x) => `${(x * 100).toFixed(1)}%`;
console.log('');
console.log('モデル                      Recall@10  新商品から  NDCG@10  カバレッジ  人気上位20');
for (const [name, m] of Object.entries(models)) {
  const rec = (id) => m.similar(id, 10).map((r) => r.id);
  const lists = shop.products.map((p) => rec(p.id));
  const cols = [
    mean(cases, (c) => recallAt(rec(c.seed), c.targets)).toFixed(3).padStart(9),
    mean(cases.filter((c) => isNew(c.seed)), (c) => recallAt(rec(c.seed), c.targets)).toFixed(3).padStart(10),
    mean(cases, (c) => ndcgAt(rec(c.seed), c.targets)).toFixed(3).padStart(7),
    pct(coverage(lists, shop.products.length)).padStart(10),
    pct(popularShare(lists, top20)).padStart(10),
  ];
  console.log(`${name}${' '.repeat(Math.max(1, 26 - [...name].reduce((w, ch) => w + (ch.charCodeAt(0) > 0xff ? 2 : 1), 0)))}${cols.join('  ')}`);
}
