/*
 * kintone の見積書 PDF（自主開発・データは架空）— 案件管理アプリのレコードから、見積書の PDF をブラウザーで作って
 * 見積書フィールドに添付する（shared/kit/dom.js が読む設定）
 * Real: the TypeScript project (tools/snapshots/kintone-pdf-quote/project/: the anken-customize project of the
 * kintone-customize video with the quote PDF added) and every command's output (js/runs.js) — the seed, vitest, esbuild,
 * cli-kintone — run at each stage by tools/snapshots/kintone-pdf-quote/capture.js against the kintone stand-in
 * tools/kintone-local (self-made from cybozu developer network's public specifications — not kintone). The kintone
 * screens are that stand-in's (a reconstructed look) with the video's customization running in them
 * (js/site-snapshot.js); the PDF tab is Chrome's own PDF viewer showing the PDF the customization made
 * (assets/pdf/*.webp, captured from headless Chrome).
 */
window.VIDEO = {
  id: 'kintone-pdf-quote',
  title: 'kintone の見積書 PDF（pdf-lib・日本語フォント・添付ファイル・改ページ） デモ',
  start: '2026-11-14T08:30',
  open: 'code', active: 'code',
  steps: ['要件と設計（pdf-lib・日本語のフォント）', '文字が消える PDF（フォントのサブセット）', '前の見積書が消える（添付ファイルの更新）', '明細が多い見積（改ページ）'],
  intro: {
    kicker: '自主開発 — kintone の JavaScript カスタマイズ',
    brand: 'MIHON KINTONE DEMO',
    sub: 'TypeScript × pdf-lib × cli-kintone — 案件管理アプリの見積書',
    url: '法人営業の案件管理アプリに「見積書を作る」ボタン。レコードの見積明細から見積書の PDF をブラウザーで作り、見積書フィールドに添付して、新しいタブで開く',
    steps: ['pdf-lib で A4 の見積書', 'Noto Sans JP を使った文字だけ埋め込む', 'Chrome で文字が消える：サブセットの loca', 'ファイルのアップロードと CSRF トークン', '添付ファイルのフィールドは丸ごと置き換え', '明細 32 行：改ページと合計の欄'],
  },
  project: { name: 'anken-customize', path: 'C:\\dev\\anken-customize' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    kintone: '<div class="st-pc kt-box"><div class="st-fit"><iframe id="ktApp" title="localhost:4796"></iframe></div></div>',
    pdf: '<div id="pdfPage" class="pdf-shot"><img id="pdfImg" alt=""></div>',
  },
  snapshot: { origin: 'http://localhost:4796' },
};
