// 評価の指標・分け方・協調フィルタリング・表示ルールの単体テスト
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recallAt, ndcgAt } from '../src/metrics.mjs';
import { timeSplit } from '../src/split.mjs';
import { itemCF } from '../src/cf.mjs';
import { recommend } from '../src/recommend.mjs';

const session = (id, day, buys) => ({ id, day, user: 'M0001', events: buys.map((item) => ({ type: 'buy', item })) });

test('Recall@10 と NDCG@10', () => {
  assert.equal(recallAt(['a', 'b', 'c'], ['b', 'x']), 0.5);
  assert.equal(ndcgAt(['b', 'a'], ['b']), 1);
  assert.ok(Math.abs(ndcgAt(['a', 'b'], ['b']) - 1 / Math.log2(3)) < 1e-9);
});

test('日付で分ける：その日から後が評価用', () => {
  const { train, test: t } = timeSplit([session('1', '2026-10-26', []), session('2', '2026-10-27', [])], '2026-10-27');
  assert.deepEqual([train.map((s) => s.id), t.map((s) => s.id)], [['1'], ['2']]);
});

test('協調フィルタリング：一緒に買われた回数の多い商品が近い', () => {
  const cf = itemCF([session('1', 'd', ['a', 'b']), session('2', 'd', ['a', 'b']), session('3', 'd', ['a', 'c']), session('4', 'd', ['a', 'c'])], 'buy');
  assert.deepEqual(cf.similar('a').map((r) => r.id), ['b', 'c']);
});

test('在庫切れと、もう買った道具は出さない（消耗品は出す）', () => {
  const items = { kettle: { id: 'kettle', stock: 3, consumable: false }, filter: { id: 'filter', stock: 9, consumable: true }, server: { id: 'server', stock: 0, consumable: false }, mug: { id: 'mug', stock: 5, consumable: false } };
  const shop = { product: (id) => items[id], boughtBy: () => new Set(['kettle', 'filter']) };
  const model = { similar: () => ['kettle', 'filter', 'server', 'mug'].map((id) => ({ id, score: 1 })) };
  assert.deepEqual(recommend(model, shop, 'dripper', { member: 'M0042' }).map((p) => p.id), ['filter', 'mug']);
});
