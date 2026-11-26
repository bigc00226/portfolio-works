# care-attendance — 勤怠・給与計算（介護事業所）

Node.js 22（TypeScript をそのまま実行）・PostgreSQL（開発環境は PGlite）

```sh
npm install
npm run db:reset    # 開発用のデータ（架空）
npm run dev         # http://localhost:8080
npm test            # node:test
npm run typecheck   # tsc --noEmit
```

- `src/worktime.ts` — 労働時間・休憩・時間外（1 日 8 時間・週 40 時間）・深夜・法定休日、月の合計
- `src/agreement36.ts` — 36 協定（特別条項つき）の上限
- `src/payroll.ts` — 割増賃金と給与ソフト取込用 CSV
- `docs/requirements.md` — ルールと対象外のこと
