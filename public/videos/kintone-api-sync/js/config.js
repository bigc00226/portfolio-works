/*
 * 基幹システム → kintone の取引先の同期（自主開発・データは架空）— REST API（@kintone/rest-api-client）で 1 万 2 千件
 * （shared/kit/dom.js が読む設定）
 * Real: the TypeScript project (tools/snapshots/kintone-api-sync/project/) and every command's output (js/runs.js) — the
 * seed, vitest and the sync itself — run at each stage by tools/snapshots/kintone-api-sync/capture.js against the kintone
 * stand-in tools/kintone-local (self-made from cybozu developer network's public specifications — not kintone). The
 * kintone screens are that stand-in's (a reconstructed look) with the records as the sync left them (js/site-snapshot.js).
 */
window.VIDEO = {
  id: 'kintone-api-sync',
  title: 'kintone と基幹システムの取引先の同期（REST API・1 万件を超えるレコード・差分の更新） デモ',
  start: '2026-11-10T19:10',
  open: 'code', active: 'code',
  steps: ['要件と設計（基幹の CSV・取引先マスタ）', '1 万件を超える読み出し（offset の上限）', '途中で止まる更新（与信限度額の値）', '営業の担当が戻る（差分だけ更新）', '動作確認（もう一度実行）'],
  intro: {
    kicker: '自主開発 — kintone と基幹システムの連携',
    brand: 'MIHON KINTONE DEMO',
    sub: 'TypeScript × @kintone/rest-api-client — 取引先マスタの毎晩の同期',
    url: '基幹システムが毎晩書き出す取引先の CSV（1 万 2 千社）を kintone の取引先マスタに反映する。新しい取引先は追加、変わった取引先は更新、営業が kintone で変えた担当は残す',
    steps: ['REST API と API トークン', 'offset の上限（1 万件）と getAllRecords', 'bulkRequest は 2,000 件ずつ（途中まで反映）', '値の正規化と読めない値の報告', '基幹が正の項目と kintone が正の項目', '差分だけ更新（何度実行しても同じ）'],
  },
  project: { name: 'torihiki-sync', path: 'C:\\dev\\torihiki-sync' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    kintone: '<div class="st-pc kt-box"><div class="st-fit"><iframe id="ktApp" title="localhost:4796"></iframe></div></div>',
  },
  snapshot: { origin: 'http://localhost:4796' },
};
