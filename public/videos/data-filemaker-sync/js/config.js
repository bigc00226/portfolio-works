/*
 * FileMaker のデータを BigQuery へ（自主開発・データは架空）— Data API・ポータルを子テーブルに
 * （shared/kit/dom.js が読む設定）
 * Real: the project (tools/snapshots/data-filemaker-sync/project/) and every command's output (js/runs.js), run at each stage
 * by tools/snapshots/data-filemaker-sync/capture.js against the development stand-in of the FileMaker Data API
 * (tools/fms_local.py, self-made from Claris's public guide — not FileMaker Server). The BigQuery console is a
 * reconstruction (shared/gcp/); its tables and query result come from those runs.
 */
window.VIDEO = {
  id: 'data-filemaker-sync',
  title: 'FileMaker のデータを BigQuery へ（Data API・ポータルを子テーブルに） デモ',
  start: '2026-11-12T07:00',
  open: 'code', active: 'code',
  steps: ['設計（Data API・API 用のレイアウト）', 'ポータルの明細を取り込む', '日付の形式（dateformats）', 'トークンの期限（952）', 'BigQuery で確かめる'],
  intro: {
    kicker: '自主開発 — 法人営業の見積（FileMaker）を分析基盤へ',
    brand: 'MIHON FM SYNC DEMO',
    sub: 'FileMaker Data API × Python × BigQuery — ポータルを外部キーを持つ子テーブルに',
    url: '法人営業が FileMaker で作る見積を、Data API で取り出して BigQuery へ毎時読み込む。見積明細（ポータル）は見積につながる子テーブルに',
    steps: ['API 用のレイアウト', 'ページ送り（_offset・_limit）', 'ポータル → 子テーブル（外部キー）', '件数と合計金額の突き合わせ', 'dateformats=2（ISO 8601）', 'トークンは 15 分'],
  },
  project: { name: 'mihon-fm-sync', path: 'C:\\dev\\mihon-fm-sync' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    gcp: '<div class="gc-root" id="gcRoot"></div>',
  },
};
