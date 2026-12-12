/*
 * 定時のデータ連携（自主開発・データは架空）— Python の ETL を Cloud Run ジョブと Cloud Scheduler で・ログと失敗の通知
 * （shared/kit/dom.js が読む設定）
 * Real: the project (tools/snapshots/data-etl-cloudrun/project/) and every command's output (js/runs.js), run at each stage
 * by tools/snapshots/data-etl-cloudrun/capture.js against the development mocks (EC API, S3 = moto, Slack's webhook).
 * The Google Cloud console is a reconstruction (shared/gcp/); the run, its logs and ops.job_runs come from those runs.
 */
window.VIDEO = {
  id: 'data-etl-cloudrun',
  title: '定時のデータ連携（Python の ETL を Cloud Run ジョブと Cloud Scheduler で・ログと失敗の通知） デモ',
  start: '2026-11-04T07:00',
  open: 'code', active: 'code',
  steps: ['要件と構成', '抽出と読み込み', '再実行しても二重にしない', '失敗を記録して通知する', 'Cloud Run ジョブと Scheduler'],
  intro: {
    kicker: '自主開発 — 小売・EC の日次のデータ連携',
    brand: 'MIHON ETL DEMO',
    sub: 'Python × Cloud Run ジョブ × Cloud Scheduler — 実行の記録と失敗の通知',
    url: '毎朝 5:30 に EC 基盤の API と物流会社の S3（AWS）から前日の分を取り込み、何度実行しても同じ結果・失敗は記録して通知する',
    steps: ['EC 基盤の API（1 ページ 100 件）', '物流会社の S3（AWS）', 'MERGE で冪等に', 'ops.job_runs と Slack への通知', '終了コードと再試行', 'Cloud Run ジョブ・Cloud Scheduler'],
  },
  project: { name: 'mihon-etl', path: 'C:\\dev\\mihon-etl' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    gcp: '<div class="gc-root" id="gcRoot"></div>',
  },
};
