/*
 * スコア帳 — 野球のスコアブックアプリ（自主開発・少年野球・草野球チーム向け。チーム・選手はすべて架空）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'app-baseball-score',
  title: '野球のスコアブックアプリの開発（打席の入力・走者の進塁・打率と防御率の自動集計）',
  start: '2026-11-14T18:45',
  open: 'code', active: 'code',
  steps: ['仕様の確認', '走者の進み方', '打撃成績', '投手成績', 'アプリで試合を入力', '失策の打点', '保存と共有', 'テスト・コミット'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: 'スコア帳',
    sub: '野球のスコアブックアプリ — ベンチのスマホで打席の結果を入れると、走者・得点・打点と打率・防御率が自動で出る',
    url: 'Capacitor・React・TypeScript・Vite・IndexedDB（idb）・Vitest ／ チーム・選手（背番号と苗字）はすべて架空',
    steps: ['仕様の確認', '走者の進み方（四死球は押し出される走者だけ）', '打撃成績（打数・出塁率・長打率・OPS）', '投手成績（投球回は 1/3 回の単位・防御率・WHIP）', 'アプリで試合を入力（Web ビルドをスマホの大きさで）', '失策で入った得点の打点', '端末への保存と CSV の共有', 'テスト・コミット'],
  },
  project: { name: 'scorebook', path: 'C:\\dev\\scorebook' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
};
