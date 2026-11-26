// 商品説明の近さ：埋め込み（長さ 1 にそろえたベクトル）の内積 ＝ コサイン類似度
export function contentSim(vectors) {
  const ids = Object.keys(vectors);
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const near = new Map();
  for (const a of ids) {
    near.set(a, ids.filter((b) => b !== a).map((b) => ({ id: b, score: dot(vectors[a], vectors[b]) })).sort((x, y) => y.score - x.score).slice(0, 50));
  }
  return { similar: (id, k = 10) => (near.get(id) || []).slice(0, k) };
}
