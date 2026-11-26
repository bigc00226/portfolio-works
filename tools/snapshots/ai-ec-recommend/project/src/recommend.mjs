// 商品ページのおすすめ：近い順に、表示できる商品だけを k 件
export function recommend(model, shop, id, { k = 10, member = null } = {}) {
  const bought = member ? shop.boughtBy(member) : new Set();
  return model.similar(id, 40)
    .map((r) => ({ ...shop.product(r.id), score: r.score }))
    // 在庫切れと、もう買った道具（消耗品はまた買うので残す）は出さない
    .filter((p) => p.stock > 0 && !(bought.has(p.id) && !p.consumable))
    .slice(0, k);
}
