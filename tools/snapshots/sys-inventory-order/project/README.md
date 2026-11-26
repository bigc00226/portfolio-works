# stock-order — 在庫・発注管理（食品卸・業務用食材）

Node.js 22（TypeScript をそのまま実行）・PostgreSQL（開発環境は PGlite）・pdf-lib

```sh
npm install
npm run db:reset    # 開発用のデータ（架空）
npm run dev         # http://localhost:8080
npm test            # node:test
npm run typecheck   # tsc --noEmit
```

- `src/reorder.ts` — 安全在庫・発注点・発注数（ケース単位）
- `src/allocate.ts` — 出荷の引当（賞味期限の早い順・最低残存日数）
- `src/purchase-order.ts` — 発注書（仕入先ごと・軽減税率 8%）
- `src/pdf.ts` — 発注書の PDF（フォント：BIZ UDPゴシック、SIL Open Font License 1.1）
