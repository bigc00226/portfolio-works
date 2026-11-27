# stamp-rally

「みほん温泉 湯めぐりスタンプ」（架空の温泉街のデジタルスタンプラリー）。LINE ミニアプリ（LIFF）として動く Vue のアプリと、Hono の API。自主開発・データはすべて架空。

- アプリ：Vue 3 + Vite、LIFF SDK（開発中は LIFF Mock：LINE アプリの外・ログインなしで LIFF の API が動く）
- API：Hono（Node.js）、PostgreSQL（開発・テストは PGlite）
- チェックイン：位置情報（スポットの半径と位置の誤差）か、スポットの QR コード（署名・期限つき）

```
npm run db          # 開発用の PostgreSQL（PGlite・4752 番）
npm run db:reset    # テーブルと開発用データ
npm run dev:api     # API（4751 番）と運営の集計画面 /admin
npm run dev:web     # アプリ http://localhost:4750
npm test            # Vitest（テスト用の DB はメモリ上の PGlite・4753 番）
```
