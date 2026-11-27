/*
 * フランチャイズ本部と加盟店の売上報告（自主開発・データは架空）— マルチテナント（RLS）・権限・ロイヤリティ
 * （shared/kit/dom.js が読む設定）
 * The app is real: tools/snapshots/sys-franchise-report/project/ (NestJS 12 + GraphQL + PGlite, PostgreSQL in
 * WebAssembly), run at each stage of the video by tools/snapshots/sys-franchise-report/capture-app.js — its screens
 * (js/site-snapshot.js) and every command's output (js/runs.js) come from those runs.
 */
window.VIDEO = {
  id: 'sys-franchise-report',
  title: 'フランチャイズ本部と加盟店の売上報告システムの開発（マルチテナント・権限・ロイヤリティ） デモ',
  start: '2026-11-03T16:50',
  open: 'code', active: 'code',
  steps: ['要件・データ設計', 'GraphQL API とテナント分離', 'N+1 と DataLoader', 'ロイヤリティと月次の締め', '動作確認'],
  intro: {
    kicker: '自主開発 — フランチャイズの売上報告',
    brand: 'FC REPORT DEMO',
    sub: 'NestJS × GraphQL × PostgreSQL — マルチテナント・権限・ロイヤリティ',
    url: '本部・SV・オーナー・店長で見える店舗をデータベースで分け、月次の締めでロイヤリティと請求書を確定する',
    steps: ['要件とテーブル・行レベルセキュリティ（RLS）', 'GraphQL API・権限のガード・e2e テスト', '本部の月次一覧の N+1 と DataLoader', 'ロイヤリティの計算と月次の締め', '日報の入力から締め・請求書まで'],
  },
  project: { name: 'fc-report', path: 'C:\\dev\\fc-report' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="localhost:4750"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4750',
    css: '',
  },
};
