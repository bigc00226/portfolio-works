// 商品ページ（サーバー側で HTML を作る）
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const yen = (n) => `¥${n.toLocaleString('ja-JP')}`;
const isNew = (p) => p.launch >= '2026-10-01';
const stockBadge = (p) => (p.stock === 0 ? '<span class="st out">在庫切れ</span>' : p.stock < 10 ? `<span class="st low">残り ${p.stock} 点</span>` : '<span class="st ok">在庫あり</span>');

function card(p) {
  return `<a class="card${p.stock === 0 ? ' soldout' : ''}" href="/products/${p.id}" data-id="${p.id}">
    <span class="thumb"><img src="/img/${p.id}.svg" alt="">${isNew(p) ? '<i class="new">NEW</i>' : ''}${p.stock === 0 ? '<i class="out">在庫切れ</i>' : ''}</span>
    <span class="nm">${esc(p.name)}</span><b class="pr">${yen(p.price)}</b></a>`;
}
function row(title, id, list) {
  return `<section class="recs" id="${id}"><h2>${title}</h2>${list.length ? `<div class="cards">${list.map(card).join('')}</div>` : '<p class="none">まだおすすめできる商品がありません</p>'}</section>`;
}

export function productPage(p, { viewed, bought, member }) {
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>${esc(p.name)} | サンプル雑貨店</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap">
<link rel="stylesheet" href="/shop.css">
</head>
<body>
<header class="top">
  <a class="logo" href="/"><b>SAMPLE</b> ZAKKA<small>サンプル雑貨店</small></a>
  <span class="search">商品をさがす</span>
  ${member ? `<span class="member"><i>${esc(member)}</i> さん（デモ会員）<a href="/logout?back=/products/${p.id}">ログアウト</a></span>` : `<a class="member login" href="/login?member=M0042&amp;back=/products/${p.id}">デモ会員でログイン</a>`}
  <span class="cart">カート</span>
</header>
<nav class="cats">${['コーヒー', 'お茶・紅茶', 'キッチン', 'バス・タオル', '文具', 'アウトドア', '日用品', 'インテリア'].map((c) => `<span${c === p.categoryName ? ' class="on"' : ''}>${c}</span>`).join('')}</nav>
<main class="page">
  <p class="crumb">ホーム ／ ${esc(p.categoryName)} ／ ${esc(p.name)}</p>
  <section class="item">
    <div class="photo"><img src="/img/${p.id}.svg" alt="">${isNew(p) ? '<i class="new">NEW</i>' : ''}</div>
    <div class="info">
      <h1>${esc(p.name)}</h1>
      <p class="price">${yen(p.price)}<small>（税込）</small></p>
      <p>${stockBadge(p)}${p.consumable ? '<span class="st con">消耗品</span>' : ''}</p>
      <p class="desc">${esc(p.description)}</p>
      <button class="buy" ${p.stock === 0 ? 'disabled' : ''}>${p.stock === 0 ? '入荷待ち' : 'カートに入れる'}</button>
      <p class="note">商品 ID：${p.id}（画像は撮影前の仮の画像です）</p>
    </div>
  </section>
  ${row('この商品を見た人は、こんな商品も見ています', 'viewed', viewed)}
  ${row('あわせて買いたい', 'bought', bought)}
</main>
</body>
</html>`;
}
