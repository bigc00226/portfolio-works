/*
 * 業務データを集める BigQuery のデータ基盤（自主開発・データは架空）— パーティション分割・クラスタリング・費用の見積もり
 * （shared/kit/dom.js が読む設定）
 * Real: the project (tools/snapshots/data-bq-dwh/project/) and every command's output (js/runs.js), run at each stage by
 * tools/snapshots/data-bq-dwh/capture.js — BigQuery's SQL checked locally by tools/bq_local.py (sqlglot → DuckDB).
 * The Google Cloud console is a reconstruction (shared/gcp/); the numbers it shows come from those runs.
 */
window.VIDEO = {
  id: 'data-bq-dwh',
  title: '業務データを集める BigQuery のデータ基盤（パーティション分割・クラスタリング・費用の見積もり） デモ',
  start: '2026-11-02T07:00',
  open: 'code', active: 'code',
  steps: ['要件と層の設計', '基幹のダンプを取り込む', '集計テーブル（パーティション・クラスタリング）', 'レポートのクエリと費用', '動作確認'],
  intro: {
    kicker: '自主開発 — 小売・EC の業務データ基盤',
    brand: 'MIHON DWH DEMO',
    sub: 'BigQuery × Python — パーティション分割・クラスタリング・費用の見積もり',
    url: '基幹（MySQL）のダンプを BigQuery に集め、日付でパーティション分割・店舗と商品でクラスタリングした集計テーブルで、レポートが 1 か月分だけを読むようにする',
    steps: ['raw → stg → mart の 3 層と時刻の決まり', 'ダンプ → CSV → raw_mysql（型と時刻）', '基幹の日次締めとの突き合わせ', '日次売上テーブル（日付で分割・店舗と商品で並べる）', 'パーティション フィルタ必須と dry run', 'BigQuery のコンソールで確認'],
  },
  project: { name: 'mihon-dwh', path: 'C:\\dev\\mihon-dwh' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    gcp: '<div class="gc-root" id="gcRoot"></div>',
  },
};
