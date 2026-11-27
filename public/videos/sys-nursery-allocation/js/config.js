/*
 * 保育所の入所選考（利用調整）システム（自主開発・データは架空）— 指数の計算・同点時の優先順位・希望順位・きょうだい同時入所
 * （shared/kit/dom.js が読む設定）
 * The app is real: tools/snapshots/sys-nursery-allocation/project/ (Nuxt 4 + Drizzle ORM; PostgreSQL = PGlite served by
 * pglite-server; Vitest), run at each stage of the video by tools/snapshots/sys-nursery-allocation/capture.js — its screens
 * (js/site-snapshot.js) and every command's output (js/runs.js) come from those runs.
 */
window.VIDEO = {
  id: 'sys-nursery-allocation',
  title: '保育所の入所選考（利用調整）システムの開発（指数の計算・希望順位・きょうだい同時入所） デモ',
  start: '2026-11-13T20:40',
  open: 'code', active: 'code',
  steps: ['基準とデータ設計', '同点時の優先順位', '入所するクラス', '利用調整と画面', 'きょうだい同時入所', '内定通知書'],
  intro: {
    kicker: '自主開発 — 保育所の入所選考（利用調整）',
    brand: '保育所の利用調整 DEMO',
    sub: 'Nuxt × PostgreSQL — 指数の計算・同点時の優先順位・希望順位・きょうだい同時入所',
    url: '架空のサンプル市の基準で指数と選考の順番を出し、希望順に園を決める。きょうだいは全員か、誰も入らないか',
    steps: ['基準と Drizzle のテーブル（PGlite）', '同点時の優先順位（Vitest）', '4 月 1 日の年齢でクラス', '利用調整（指数優先・希望順）と画面', 'きょうだい同時入所：全員か、誰も入らないか', '内定通知書の印刷画面'],
  },
  project: { name: 'nursery-allocation', path: 'C:\\dev\\nursery-allocation' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc na-box"><div class="st-fit"><iframe id="naApp" title="localhost:4700"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4700',
    // the children's names (fictional) are blurred on the staff screens
    css: '.child-name { filter: blur(6px); }',
  },
};
