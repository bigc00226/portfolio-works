/*
 * BtoB 受発注データ連携バッチ（自主開発・データは架空）— 取引先ごとの CSV・固定長・再実行
 * （shared/kit/dom.js が読む設定）
 * The app is real: tools/snapshots/sys-edi-batch/project/ (Spring Boot 4.2 / Spring Batch 6.1 / Java 21; PostgreSQL =
 * PGlite served by pglite-server), run at each stage of the video by tools/snapshots/sys-edi-batch/capture.js — its
 * screens (js/site-snapshot.js) and every command's output (js/runs.js) come from those runs.
 */
window.VIDEO = {
  id: 'sys-edi-batch',
  title: 'BtoB 受発注データ連携バッチの開発（取引先ごとの CSV・固定長・再実行） デモ',
  start: '2026-11-05T07:00',
  open: 'code', active: 'code',
  steps: ['要件・データ設計', 'CSV の取込（Spring Batch）', '固定長（Shift_JIS）の取込', '失敗からの再実行', '動作確認'],
  intro: {
    kicker: '自主開発 — 受発注データの連携',
    brand: 'EDI BATCH',
    sub: 'Spring Boot × Spring Batch × PostgreSQL — 取引先ごとの CSV・固定長・再実行',
    url: '取引先ごとに形式の違う発注ファイルを確かめて取り込み、途中で止まっても続きから — 二重には登録しない',
    steps: ['要件とテーブル（取引先・変換表・営業日カレンダー・受注明細）', 'Spring Batch のジョブ：1 行ずつの確認とエラー行', '固定長 128 バイト：文字数とバイト・Shift_JIS と MS932', '止まったジョブの再実行と二重の登録', '新しい DB で通しの確認・管理画面・受注確認ファイル'],
  },
  project: { name: 'edi-batch', path: 'C:\\dev\\edi-batch' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="localhost:4720"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4720',
    css: '',
  },
};
