# ec-recommend

サンプル雑貨店（架空）の商品ページに出す「おすすめ」の自主開発。データはすべて架空です。

- 協調フィルタリング：同じセッションで一緒に見られた・買われた商品から、商品どうしの近さを出す
- 埋め込み：商品説明を multilingual-e5-small（transformers.js・ブラウザー内の WebAssembly）でベクトルにし、履歴のない新商品にも使う
- オフライン評価：最後の 2 週間を評価用にして、Recall@10・NDCG@10・カバレッジ・人気商品の割合を人気順と比べる

```sh
npm run data    # 開発用の商品とログ（data/）
npm run embed   # 商品説明の埋め込み（cache/item-vectors.json）
npm run eval    # オフライン評価
npm run similar -- <商品ID>   # 商品どうしの近さ（上位 10 件）
npm test
npm run dev     # http://localhost:4642/products/<商品ID>
```
