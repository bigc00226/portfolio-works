// 協調フィルタリング（商品どうし）：同じセッションで一緒に見られた・買われた回数から、商品の近さを出す
import { itemsOf } from './data.mjs';

export function itemCF(sessions, type) {
  const count = new Map(); // 商品 → それが出てきたセッションの数
  const co = new Map(); // 商品 → (ほかの商品 → 一緒に出てきたセッションの数)
  for (const s of sessions) {
    const items = itemsOf(s, type);
    for (const a of items) {
      count.set(a, (count.get(a) || 0) + 1);
      if (!co.has(a)) co.set(a, new Map());
      for (const b of items) if (a !== b) co.get(a).set(b, (co.get(a).get(b) || 0) + 1);
    }
  }
  const sim = new Map();
  for (const [a, row] of co) {
    const list = [];
    for (const [b, n] of row) {
      if (n < 2) continue; // 1 回だけの組み合わせは偶然かもしれない
      // 人気の商品ほど割り引く（コサイン類似度）
      list.push({ id: b, score: n / Math.sqrt(count.get(a) * count.get(b)) });
    }
    sim.set(a, list.sort((x, y) => y.score - x.score).slice(0, 50));
  }
  return {
    count,
    /** 近い順に k 件 */
    similar: (id, k = 10) => (sim.get(id) || []).slice(0, k),
  };
}

/** 人気順（ベースライン）：期間中によく買われた順 */
export function popular(sessions, type = 'buy') {
  const count = new Map();
  for (const s of sessions) for (const id of itemsOf(s, type)) count.set(id, (count.get(id) || 0) + 1);
  const ranked = [...count].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, score: n }));
  return { count, ranked, similar: (id, k = 10) => ranked.filter((r) => r.id !== id).slice(0, k) };
}
