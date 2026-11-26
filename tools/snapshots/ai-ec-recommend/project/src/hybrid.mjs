// ハイブリッド：協調フィルタリングの結果を先に並べ、足りない枠は商品説明の近い商品（埋め込み）で埋める
export function hybrid(cf, content, { minCount = 5 } = {}) {
  return {
    similar(id, k = 10) {
      const near = content.similar(id, k);
      // 履歴の少ない新商品は、説明の近さだけで
      if ((cf.count.get(id) || 0) < minCount) return near;
      const list = cf.similar(id, k);
      const seen = new Set(list.map((r) => r.id));
      for (const r of near) if (list.length < k && !seen.has(r.id)) list.push({ id: r.id, score: 0 });
      return list;
    },
  };
}
