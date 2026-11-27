/*
 * イベントチケットの先着販売 API（自主開発・データは架空）— 同時購入・仮押さえ・二重決済の防止
 * （shared/kit/dom.js が読む設定）
 * The app is real: tools/snapshots/sys-ticket-sales/project/ (Go 1.27 net/http + pgx 5; PostgreSQL = PGlite served by
 * pglite-server), run at each stage of the video by tools/snapshots/sys-ticket-sales/capture-app.js — its screens
 * (js/site-snapshot.js) and every command's output (js/runs.js) come from those runs.
 */
window.VIDEO = {
  id: 'sys-ticket-sales',
  title: 'イベントチケットの先着販売 API の開発（同時購入・仮押さえ・二重決済の防止） デモ',
  start: '2026-11-07T21:30',
  open: 'code', active: 'code',
  steps: ['要件・データ設計', '仮押さえと売り越し', '支払いの通知（webhook）', '期限切れの解放', '動作確認'],
  intro: {
    kicker: '自主開発 — チケットの先着販売',
    brand: 'TICKET DEMO',
    sub: 'Go × PostgreSQL — 同時購入・仮押さえ・二重決済の防止',
    url: '販売開始の瞬間に 1,000 人が申し込んでも、定員より多く売らず、同じ通知が何度届いても発券は 1 回だけ',
    steps: ['要件とテーブル（席種・指定席・仮押さえ・チケット）', '仮押さえの API・負荷テストで見つかった売り越し', '決済代行の通知（署名・送り直し）と二重の発券', '期限切れの解放と支払いの重なり', '購入画面・運営画面・支払いつきの負荷テスト'],
  },
  project: { name: 'ticket-sales', path: 'C:\\dev\\ticket-sales' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="localhost:4740"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4740',
    css: '',
  },
};
