# plant-monitor — 設備モニタリング（工場設備の IoT・異常検知）

Node.js 22（TypeScript をそのまま実行）・MQTT ブローカー（aedes）・PostgreSQL（開発環境は PGlite）・WebSocket（ws）

```sh
npm install
npm run dev        # MQTT ブローカー mqtt://localhost:4631 ＋ 画面 http://localhost:4630
npm run simulate   # センサーのシミュレーター（作りものの値。17:00〜19:00 を 120 倍速で）
npm test           # node:test
npm run typecheck  # tsc --noEmit
```

- `src/server.ts` — MQTT ブローカー・受信 → 保存・異常検知・画面
- `src/ingest.ts` — トピックと本文 → 測定値
- `src/detect.ts` — 異常検知（指数移動平均の z スコア・ヒステリシス・クールダウン・ゆっくりした変化）
- `src/store.ts` — PostgreSQL（測定値・警報・1 分ごとの間引き）
- `src/views.ts` — ダッシュボードと設備ごとのグラフ
- `scripts/simulate.ts` — センサーのシミュレーター
