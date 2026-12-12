/*
 * kintone の JavaScript カスタマイズ（自主開発・データは架空）— 案件管理アプリの見積の計算・取引先の自動入力・受注予定日
 * （shared/kit/dom.js が読む設定）
 * Real: the TypeScript project (tools/snapshots/kintone-customize/project/) and every command's output (js/runs.js) — the
 * seed, @kintone/dts-gen, vitest, esbuild, cli-kintone — run at each stage by tools/snapshots/kintone-customize/capture.js
 * against the kintone stand-in tools/kintone-local (self-made from cybozu developer network's public specifications —
 * not kintone). The kintone screens are that stand-in's (a reconstructed look) with the video's customization running in
 * them (js/site-snapshot.js): every value on them is what the code computed.
 */
window.VIDEO = {
  id: 'kintone-customize',
  title: 'kintone の JavaScript カスタマイズ（見積の計算・取引先の自動入力・受注予定日のチェック） デモ',
  start: '2026-11-09T11:30',
  open: 'code', active: 'code',
  steps: ['要件と設計（TypeScript・型の生成）', '見積明細の計算と消費税', '取引先の自動入力', '受注予定日のチェック', '動作確認（一覧）'],
  intro: {
    kicker: '自主開発 — kintone の JavaScript カスタマイズ',
    brand: 'MIHON KINTONE DEMO',
    sub: 'TypeScript × esbuild × cli-kintone — 案件管理アプリの見積',
    url: '法人営業の案件管理アプリで、見積明細の金額・税率ごとの消費税・合計を入力しながら計算し、取引先コードから取引先名を入れ、過去の受注予定日では保存できないようにする',
    steps: ['dts-gen でフィールドの型', '金額・小計・消費税・合計', 'インボイス：税率ごとに 1 回だけ端数処理', '値を変更したときのイベントと Promise', 'record.get / set', '日付フィールドとタイムゾーン'],
  },
  project: { name: 'anken-customize', path: 'C:\\dev\\anken-customize' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    kintone: '<div class="st-pc kt-box"><div class="st-fit"><iframe id="ktApp" title="localhost:4796"></iframe></div></div>',
  },
  snapshot: { origin: 'http://localhost:4796' },
};
