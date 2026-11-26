/*
 * BtoB の請求・入金消込システム（自主開発・会社・銀行・金額はすべて架空）— 全銀協フォーマットの振込入金通知の取り込み、
 * 振込名義の正規化と名寄せ、請求との自動消込（手数料差引・まとめ払い・一部入金・過入金）、確認画面、仕訳 CSV
 * （shared/kit/dom.js が読む設定）
 * The project is real: tools/snapshots/sys-invoice-reconcile/project/ (Node.js + TypeScript, PostgreSQL = PGlite served by
 * pglite-server), run at each stage of the video by tools/snapshots/sys-invoice-reconcile/capture-app.js — the review
 * page (js/site-snapshot.js), every command's output and the CSV (js/runs.js) come from those runs.
 */
window.VIDEO = {
  id: 'sys-invoice-reconcile',
  title: 'BtoB 請求・入金消込システムの開発 デモ',
  start: '2026-11-05T16:30',
  open: 'code', active: 'code',
  steps: ['要件・データ設計', '全銀ファイルの取込', '振込名義と得意先', '請求との消込', '確認画面', '仕訳の出力'],
  intro: {
    kicker: '自主開発 — BtoB 卸・製造業の経理向け',
    brand: 'Invoice Reconcile',
    sub: 'Node.js × TypeScript × PostgreSQL — 入金明細から請求の消込まで',
    url: '振込入金通知（全銀協フォーマット・Shift_JIS）→ 名義の正規化・名寄せ → 自動消込（手数料差引・まとめ払い・一部入金）→ 仕訳 CSV',
    steps: ['要件とデータ設計（PostgreSQL）', '全銀ファイルの取り込み（固定長・Shift_JIS）', '振込名義の正規化と得意先の特定', '請求との消込（手数料・まとめ払い）', '確認画面で担当者が決める', '仕訳の CSV 出力'],
  },
  project: { name: 'invoice-reconcile', path: 'C:\\dev\\invoice-reconcile' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    rv: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apRv" title="localhost:3000"></iframe></div></div>',
  },
  snapshot: { origin: 'http://localhost:3000', css: '' },
};
