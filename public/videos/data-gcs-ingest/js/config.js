/*
 * 取引先ファイルの取り込み（自主開発・データは架空）— Cloud Storage への到着をきっかけに Cloud Run 関数で処理する
 * イベント駆動の構成、スキーマとの照合、不正な行の隔離と再処理（shared/kit/dom.js が読む設定）
 * Real: the project (tools/snapshots/data-gcs-ingest/project/) and every command's output (js/runs.js), run at each stage
 * by tools/snapshots/data-gcs-ingest/capture.js: the function on the real local server of Cloud Run functions
 * (functions-framework), CloudEvents from the stand-in of Cloud Storage + Eventarc (devtools/gcs_local.py), BigQuery's
 * local stand-in (tools/bq_local.py); the clock is the video's (BQ_NOW_FILE). The suppliers' files are fictional
 * (make_samples.py). The BigQuery console is a reconstruction (shared/gcp/); its tables and results come from those runs.
 */
window.VIDEO = {
  id: 'data-gcs-ingest',
  title: '取引先ファイルのイベント駆動の取り込み（Cloud Storage → Cloud Run・スキーマの検証・隔離と再処理） デモ',
  start: '2026-11-15T19:10',
  open: 'code', active: 'code',
  steps: ['設計（Cloud Storage → Eventarc → Cloud Run）', '不正な行（隔離と再処理）', '文字コード（Shift_JIS）', '同じイベントが 2 回（冪等な取り込み）', 'BigQuery で確かめる'],
  intro: {
    kicker: '自主開発 — 取引先ファイルの取り込み',
    brand: 'MIHON SUPPLIER INGEST DEMO',
    sub: 'Cloud Storage × Eventarc × Cloud Run 関数 × BigQuery — 届いたファイルから、その場で取り込む',
    url: '取引先が置いた CSV の到着をきっかけに Cloud Run で処理し、列や型をスキーマと照らして不正な行は隔離用のテーブルへ。原因を直したら再処理する',
    steps: ['到着のイベントで関数が動く', 'スキーマは sources.yaml に', '不正な行は隔離して、残りは取り込む', '原因を直したら再処理', '文字コードは取引先ごと', '同じイベントが何回届いても同じ結果'],
  },
  project: { name: 'mihon-supplier-ingest', path: 'C:\\dev\\mihon-supplier-ingest' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    gcp: '<div class="gc-root" id="gcRoot"></div>',
  },
};
