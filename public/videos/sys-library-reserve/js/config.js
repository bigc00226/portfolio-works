/*
 * 図書館の予約・貸出システム（自主開発・データは架空）— 予約の順番・取り置き・延滞
 * （shared/kit/dom.js が読む設定）
 * The app is real: tools/snapshots/sys-library-reserve/project/ (Django 6.1 + psycopg 3 + PGlite, PostgreSQL in
 * WebAssembly served by pglite-server), run at each stage of the video by tools/snapshots/sys-library-reserve/capture.js
 * — its screens (js/site-snapshot.js) and every command's output (js/runs.js) come from those runs.
 */
window.VIDEO = {
  id: 'sys-library-reserve',
  title: '図書館の予約・貸出システムの開発（予約の順番・取り置き・延滞） デモ',
  start: '2026-11-04T10:20',
  open: 'code', active: 'code',
  steps: ['要件・データ設計', '返却と予約の順番', '取り置き期限と休館日', '同時の返却', '動作確認'],
  intro: {
    kicker: '自主開発 — 図書館の予約・貸出',
    brand: 'LIBRARY RESERVE DEMO',
    sub: 'Django × PostgreSQL — 予約の順番・取り置き・延滞',
    url: '返却された本を予約の順番どおりに割り当て、受取館の開館日で取り置き期限を数え、同時の返却でも二重に割り当てない',
    steps: ['ルールとモデル・マイグレーション', '返却 → 予約の先頭へ（受取館が違えば回送）', '取り置き期限（開館日で 7 日）と日次処理', '自動返却機 3 台から同時に返却', '管理画面のカウンターとマイページ'],
  },
  project: { name: 'library-reserve', path: 'C:\\dev\\library-reserve' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    staff: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apStaff" title="localhost:4710"></iframe></div></div>',
    patron: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apPatron" title="127.0.0.1:4710"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4710',
    // 利用者の名前・利用者番号はぼかす（データは架空）
    css: '.field-patron { filter: blur(5px); } .pii { filter: blur(5px); }',
  },
};
