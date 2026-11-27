# ticket-sales

公演チケットの先着販売 API（自主開発・データはすべて架空）。Go と PostgreSQL（pgx）。

- 席種ごとの在庫：指定席は席ごと、自由席は枚数だけ
- 仮押さえ（10 分）→ 支払い（決済代行の通知 webhook）→ 確定・発券。期限切れはワーカーが解放する
- 1 人 4 枚まで。申込は Idempotency-Key で、送り直しても 1 件

```
npm run db                  # 開発用の PostgreSQL（PGlite を pglite-server で起動・4741 番）
go run ./cmd/devdb          # テーブルと開発用データ
go run ./cmd/server         # http://localhost:4740（購入画面）・/admin（運営画面）
go run ./cmd/mockpay        # 開発用の決済のモック「サンプルペイ」（4743 番）
go test ./...               # テスト（テスト用の PGlite をメモリ上に起動）
go run ./cmd/loadtest       # 負荷テスト（販売開始の瞬間に 1,000 人）
```
