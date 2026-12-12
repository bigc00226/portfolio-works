/*
 * データ品質の監視（自主開発・データは架空）— 件数・重複・NULL・到着の遅れの定時チェックと、クエリの費用の集計・通知
 * （shared/kit/dom.js が読む設定）
 * Real: the project (tools/snapshots/data-quality-watch/project/) and every command's output (js/runs.js), run at each
 * stage by tools/snapshots/data-quality-watch/capture.js against the local stand-in of BigQuery (tools/bq_local.py) with a
 * fictional DWH and job history (devtools/make_dwh.py); bq_local's clock is the video's clock (BQ_NOW). The BigQuery
 * console is a reconstruction (shared/gcp/); the tables and the query results in it come from those runs.
 */
window.VIDEO = {
  id: 'data-quality-watch',
  title: 'データ品質の監視（件数・重複・NULL・到着の遅れ・クエリの費用） デモ',
  start: '2026-11-15T07:10',
  open: 'code', active: 'code',
  steps: ['設計（checks.yaml・結果のテーブル）', '件数のチェック（バックテスト）', '到着の遅れ（確かめる日）', 'クエリの費用（ジョブの履歴）', 'BigQuery で確かめる'],
  intro: {
    kicker: '自主開発 — データ品質の監視',
    brand: 'MIHON DQ WATCH DEMO',
    sub: 'BigQuery × Cloud Run ジョブ × Slack — 毎朝 7:00 の品質チェックと、クエリの費用',
    url: 'テーブルごとの件数・重複・NULL・到着の遅れを毎朝確かめ、INFORMATION_SCHEMA.JOBS から利用者・ダッシュボードごとの費用を集計し、しきい値で通知する',
    steps: ['チェックは checks.yaml に', '件数は同じ曜日の中央値と比べる', 'バックテストで誤報を数える', '確かめる日は日本時間で', 'ジョブの履歴から費用（SCRIPT は除く）', '結果は ops.dq_results・通知は #data-alerts'],
  },
  project: { name: 'mihon-dq-watch', path: 'C:\\dev\\mihon-dq-watch' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    gcp: '<div class="gc-root" id="gcRoot"></div>',
  },
};
