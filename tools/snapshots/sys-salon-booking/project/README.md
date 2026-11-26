# salon-booking

美容室チェーン向けの Web 予約・予約台帳（自主開発・データはすべて架空）。Next.js + PostgreSQL。

## 開発の始め方

```sh
npm run db        # PostgreSQL（開発用：PGlite のサーバー、data/pgdata）
npm run db:reset  # テーブルの作成と開発用データ
npm run dev       # http://localhost:3000/book（Web 予約）・/staff（予約台帳）
```

## テスト

```sh
npm test            # 空き枠の計算
npm run test:race   # 同じ枠への同時の予約（開発サーバーに送る）
```
