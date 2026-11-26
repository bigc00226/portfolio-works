# route-planner — 配車計画（ネットスーパーの夕方便）

Node.js 22（TypeScript をそのまま実行）・PostgreSQL（開発環境は PGlite）

```sh
npm install
npm run db:reset    # 開発用のデータ（架空の町・注文）
npm run plan        # 明日の夕方便の配車を計算して、今の配車とくらべる
npm run dev         # http://localhost:4630
npm test            # node:test
npm run typecheck   # tsc --noEmit
```

- `src/graph.ts` — 道路網（一方通行）と最短経路（ダイクストラ法）
- `src/matrix.ts` — センター・届け先どうしの走行時間と距離の表
- `src/schedule.ts` — 1 台の時刻表（時間指定・待ち・遅れ・積載量・戻る期限）
- `src/construct.ts` — 初期解（挿入法）
- `src/improve.ts` — 改善（2-opt・移動）
- `docs/requirements.md` — 守ることと目標
