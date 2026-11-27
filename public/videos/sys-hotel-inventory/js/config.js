/*
 * 旅館の客室在庫・料金の一元管理 API（自主開発・データは架空）— 予約サイト連携・二重予約の防止
 * （shared/kit/dom.js が読む設定）
 * The app is real: tools/snapshots/sys-hotel-inventory/project/ (FastAPI + SQLAlchemy 2 + psycopg 3 + PGlite, PostgreSQL
 * in WebAssembly served by pglite-server), run at each stage of the video by tools/snapshots/sys-hotel-inventory/
 * capture.js — its screens (js/site-snapshot.js) and every command's output (js/runs.js) come from those runs.
 */
window.VIDEO = {
  id: 'sys-hotel-inventory',
  title: '旅館の客室在庫・料金の一元管理 API の開発（予約サイト連携・二重予約の防止） デモ',
  start: '2026-11-09T20:00',
  open: 'code', active: 'code',
  steps: ['要件・データ設計', '料金のルール', '予約の Webhook と在庫', '再送と同時の配信', '在庫の配信（outbox）', '動作確認'],
  intro: {
    kicker: '自主開発 — 旅館の客室在庫・料金',
    brand: 'INN INVENTORY DEMO',
    sub: 'FastAPI × PostgreSQL — 予約サイト連携・二重予約の防止',
    url: '予約サイトの Webhook を署名で確かめ、全泊まとめて在庫を押さえ、再送でも二重に予約せず、残室を各サイトへ配信する',
    steps: ['在庫（客室タイプ × 日付）と連携のルール', '料金（平日・休前日・特定日 × 人数・連泊割）', 'Webhook の署名・全泊か 0 泊か・サイトごとの日付', '同じイベントが 3 通同時に届く', 'outbox とワーカーで残室を配信', '管理画面（Jinja2 ＋ HTMX）'],
  },
  project: { name: 'hotel-inventory', path: 'C:\\dev\\hotel-inventory' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    admin: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apAdmin" title="localhost:4713"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4713',
    // お客様の名前はぼかす（データは架空）
    css: '.pii { filter: blur(5px); }',
  },
};
