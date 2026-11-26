/*
 * 美容室チェーン向け 予約・顧客管理システム（自主開発・データは架空）— 予約枠の計算と、同時の申込みでの二重予約の防止
 * （shared/kit/dom.js が読む設定）
 * The app is real: tools/snapshots/sys-salon-booking/project/ (Next.js 16 + PGlite, PostgreSQL in WebAssembly), run at
 * each stage of the video by tools/snapshots/sys-salon-booking/capture-app.js — its screens (js/site-snapshot.js) and
 * every command's output (js/runs.js) come from those runs.
 */
window.VIDEO = {
  id: 'sys-salon-booking',
  title: '美容室チェーン向け 予約・顧客管理システムの開発（予約枠の競合防止） デモ',
  start: '2026-11-01T13:00',
  open: 'code', active: 'code',
  steps: ['要件・データ設計', '空き枠の計算', '予約 API・予約画面', 'スタッフ画面', '同時予約の防止', '動作確認'],
  intro: {
    kicker: '自主開発 — 美容室チェーン向け 予約・顧客管理システム',
    brand: 'Salon Booking',
    sub: 'Next.js × PostgreSQL — 予約枠の計算と、二重予約の防止',
    url: 'シフト・メニューの所要時間・休憩から空き枠を出し、同時に申し込まれても 1 枠に 1 件だけ確定する',
    steps: ['要件とデータ設計（PostgreSQL）', '空き枠の計算とテスト', '予約 API と予約画面', 'スタッフ画面（予約台帳）', '同時予約のテストと排他制約', '2 人のお客様での動作確認'],
  },
  project: { name: 'salon-booking', path: 'C:\\dev\\salon-booking' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    json: '<div class="cj"><div class="cj-bar"><label><span class="cj-box"></span>プリティ プリント</label></div><pre id="cjPre"></pre></div>',
    book: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apBook" title="localhost:3000/book"></iframe></div></div>',
    book2: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apBook2" title="localhost:3000/book"></iframe></div></div>',
    staff: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apStaff" title="localhost:3000/staff"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:3000',
    // customers' names and phone numbers are blurred (an edit of the video, not the app's own style)
    css: '.cust { filter: blur(5px); } input.cust { filter: blur(4px); }',
  },
};
