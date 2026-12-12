/*
 * Dataform で SQL の変換を管理（自主開発・データは架空）— アサーション・増分テーブル・GitHub Actions の CI
 * （shared/kit/dom.js が読む設定）
 * Real: the project (tools/snapshots/data-dataform/project/) and every command's output (js/runs.js), run at each stage by
 * tools/snapshots/data-dataform/capture.js — compiled by the real Dataform CLI (@dataform/cli 3.2.1) and run on the local
 * stand-in of BigQuery (tools/bq_local.py) with the SQL the CLI's own Builder makes (tools/df_plan.js). The GitHub
 * Actions pages and the BigQuery console are reconstructions (shared/gh/, shared/gcp/); the logs and the tables in them
 * come from those runs.
 */
window.VIDEO = {
  id: 'data-dataform',
  title: 'Dataform で SQL の変換を管理（アサーション・増分テーブル・GitHub Actions の CI） デモ',
  start: '2026-11-14T19:55',
  open: 'code', active: 'code',
  steps: ['設計（raw → staging → marts）', 'アサーションと依存関係', '増分テーブル（uniqueKey）', 'GitHub Actions で CI', 'BigQuery で確かめる'],
  intro: {
    kicker: '自主開発 — SQL の変換処理を Dataform で管理',
    brand: 'MIHON DATAFORM DEMO',
    sub: 'Dataform × BigQuery × GitHub Actions — 依存関係・アサーション・増分テーブル',
    url: 'EC の注文から日別の売上（KPI）を作る変換を Dataform で管理し、アサーションで止め、増分で更新し、PR ごとに CI で確かめる',
    steps: ['ref() で依存関係', 'アサーション（重複・必須・範囲）', 'アサーションが失敗したら止める', 'QUALIFY で最新の行', '増分テーブルと uniqueKey（MERGE）', 'GitHub Actions：空のテーブルで実行'],
  },
  project: { name: 'mihon-dataform', path: 'C:\\dev\\mihon-dataform' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    gcp: '<div class="gc-root" id="gcRoot"></div>',
    gh: '<div class="gh-root" id="ghRoot"></div>',
  },
};
