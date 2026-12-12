/*
 * SQL の名寄せと顧客の KPI モデル（自主開発・データは架空）— 共通の顧客 ID・表記ゆれを整える中間層
 * （shared/kit/dom.js が読む設定）
 * Real: the project (tools/snapshots/data-sql-modeling/project/) and every command's output (js/runs.js), run at each stage
 * by tools/snapshots/data-sql-modeling/capture.js — BigQuery's SQL checked locally by tools/bq_local.py (sqlglot → DuckDB).
 * The Google Cloud console is a reconstruction (shared/gcp/); the numbers it shows come from those runs.
 */
window.VIDEO = {
  id: 'data-sql-modeling',
  title: 'SQL の名寄せと顧客の KPI モデル（共通の顧客 ID・表記ゆれを整える中間層） デモ',
  start: '2026-11-05T20:40',
  open: 'code', active: 'code',
  steps: ['要件と名寄せのルール', 'stg：型と書き方をそろえる', '名寄せ（共通の顧客 ID）', '顧客の KPI（月次）', '動作確認'],
  intro: {
    kicker: '自主開発 — 小売・EC の顧客データ',
    brand: 'MIHON CUSTOMER DEMO',
    sub: 'BigQuery の SQL — 名寄せ・表記ゆれの中間層・KPI のモデル',
    url: 'EC の会員と店舗の会員カードを電話番号とカナ氏名で名寄せし、共通の顧客 ID で月次の KPI（顧客数・客単価・リピート・併用・新規）を作る',
    steps: ['raw → stg → int → mart の 4 層', '発行日の書式・半角カナ・全角の電話番号', '電話番号 × カナ氏名で共通の顧客 ID', 'アプリのカード連携で答え合わせ', 'KPI は明細と同じ数字か（テスト）', 'BigQuery のコンソールで確認'],
  },
  project: { name: 'mihon-customer', path: 'C:\\dev\\mihon-customer' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    gcp: '<div class="gc-root" id="gcRoot"></div>',
  },
};
