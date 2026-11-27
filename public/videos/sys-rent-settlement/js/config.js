/*
 * 賃貸管理の退去精算システム（自主開発・データは架空）— 日割り家賃・原状回復の借主負担・敷金の精算
 * （shared/kit/dom.js が読む設定）
 * The app is real: a Laravel 13 project (PHP 8.4 in WebAssembly — @php-wasm/node; SQLite) built in
 * movie-work/sys-rent-settlement and run at each stage of the video by tools/snapshots/sys-rent-settlement/capture.js —
 * its screens (js/site-snapshot.js), every command's output (js/runs.js) and the PDF (js/pdf-view.js) come from those runs.
 */
window.VIDEO = {
  id: 'sys-rent-settlement',
  title: '賃貸管理の退去精算システムの開発（日割り家賃・原状回復の負担割合・敷金精算） デモ',
  start: '2026-11-02T10:30',
  open: 'code', active: 'code',
  steps: ['要件・テーブル設計', '日割り家賃', '原状回復の負担割合', '管理画面と敷金精算', '精算書 PDF'],
  intro: {
    kicker: '自主開発 — 賃貸管理の退去精算',
    brand: '退去精算 DEMO',
    sub: 'Laravel × SQLite — 日割り家賃・原状回復の負担割合・敷金精算',
    url: '国交省ガイドラインの考え方で借主の負担を出し、敷金から差し引いて返還額か追加請求を精算書 PDF に',
    steps: ['要件と Eloquent のモデル・マイグレーション', '退去月の家賃の日割り（Pest）', '原状回復：故意・過失と経過年数', '立会いの入力と敷金の精算（Blade）', '精算書 PDF（日本語フォント）'],
  },
  project: { name: 'moveout-settlement', path: 'C:\\dev\\moveout-settlement' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc rs-box"><div class="st-fit"><iframe id="rsApp" title="127.0.0.1:4700"></iframe></div></div>',
    pdf: '<div class="pv" id="pv"><img id="pvImg" alt=""><div id="pvSpots"></div></div>',
  },
  snapshot: {
    origin: 'http://127.0.0.1:4700',
    // the tenants' names (fictional) are blurred on the staff screens
    css: '.tenant { filter: blur(6px); }',
  },
};
