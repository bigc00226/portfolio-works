// オフライン評価の指標

/** Recall@k：当てたい商品のうち、おすすめ k 件に入った割合 */
export function recallAt(recs, targets, k = 10) {
  const top = recs.slice(0, k);
  return targets.filter((t) => top.includes(t)).length / targets.length;
}

/** NDCG@k：当たった商品が上にあるほど高い（1 が最高） */
export function ndcgAt(recs, targets, k = 10) {
  const dcg = recs.slice(0, k).reduce((sum, id, i) => sum + (targets.includes(id) ? 1 / Math.log2(i + 2) : 0), 0);
  let ideal = 0;
  for (let i = 0; i < Math.min(k, targets.length); i++) ideal += 1 / Math.log2(i + 2);
  return dcg / ideal;
}

/** カバレッジ：全商品のおすすめに、1 回でも出てくる商品の割合 */
export function coverage(lists, catalogSize) {
  return new Set(lists.flat()).size / catalogSize;
}

/** 人気上位の割合：おすすめの枠のうち、売れ筋の上位 n 商品が占める割合 */
export function popularShare(lists, topIds) {
  const top = new Set(topIds);
  const all = lists.flat();
  return all.filter((id) => top.has(id)).length / all.length;
}
