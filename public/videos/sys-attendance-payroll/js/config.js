/*
 * 介護事業所の勤怠・給与計算システム（自主開発）— shared/kit/dom.js が読む設定
 * A self-developed project: no client, no public site. The app runs on the developer's PC (localhost:8080); the home,
 * the staff and every figure in it are invented. Staff names are blurred wherever they show (app pages, the CSV).
 */
window.VIDEO = {
  id: 'sys-attendance-payroll',
  title: '勤怠・給与計算システム（介護事業所）— 時間外・深夜・36 協定 デモ',
  start: '2026-11-03T19:30',
  open: 'code', active: 'code',
  steps: ['要件と打刻データ', '労働時間・時間外・深夜', '36 協定のチェック', '月次の勤怠画面', '給与ソフト用 CSV', '型チェック・テスト・コミット'],
  intro: {
    kicker: '自主開発 — 介護事業所（特別養護老人ホーム）向け',
    brand: '勤怠・給与計算システム',
    sub: '打刻から労働時間・時間外・深夜・法定休日を集計し、36 協定の上限をチェックして給与ソフトへ',
    url: 'localhost:8080 — Node.js / TypeScript・PostgreSQL（PGlite）',
    steps: ['要件（労働基準法・36 協定）と打刻データ', '休憩・時間外（1 日 8 時間・週 40 時間）・深夜・法定休日', '36 協定（特別条項）の上限チェック', '月次の勤怠画面・日をまたぐ夜勤', '割増賃金と給与ソフト用 CSV', '型チェック・テスト・コミット'],
  },
  store: { name: '勤怠・給与計算', handle: 'care-attendance', domain: 'localhost:8080', initials: '勤', avatar: '#3b82c4' },
  project: { name: 'care-attendance', path: 'C:\\dev\\care-attendance' },
  pins: 'explorer edge chrome:browser vscode:code',
  // the staff's names in the app's pages: blurred (fictional, but they stand for personal data)
  snapshot: { css: '.staff-name { filter: blur(6px); }' },
};
