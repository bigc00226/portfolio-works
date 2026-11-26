/*
 * EC サイトのレコメンド（自主開発・データは架空）— 協調フィルタリングと、商品説明の埋め込みで「あわせて買いたい」を出す
 * （shared/kit/dom.js が読む設定）
 * The project is real: tools/snapshots/ai-ec-recommend/project/ (Node.js 22; embeddings by multilingual-e5-small
 * through transformers.js in headless Chrome), run at each stage of the video by
 * tools/snapshots/ai-ec-recommend/capture-app.js — the shop's pages (js/site-snapshot.js) and every command's output
 * (js/runs.js) come from those runs.
 */
window.VIDEO = {
  id: 'ai-ec-recommend',
  title: 'EC サイトのレコメンドの開発（協調フィルタリング＋埋め込み） デモ',
  start: '2026-11-09T18:30',
  open: 'code', active: 'code',
  steps: ['要件とデータ', '協調フィルタリング', 'オフライン評価', '商品ページ', '新商品と埋め込み', '表示のルール'],
  intro: {
    kicker: '自主開発 — EC サイトのレコメンド',
    brand: 'SAMPLE ZAKKA',
    sub: '協調フィルタリング × 埋め込み（multilingual-e5-small・transformers.js）',
    url: '一緒に見られた・買われた商品と、商品説明の近さから「あわせて買いたい」を出す',
    steps: ['要件と開発用のログ（架空の雑貨店）', '商品どうしの協調フィルタリング', '日付で分けたオフライン評価', '商品ページのおすすめ枠', '新商品：商品説明の埋め込みで補う', '在庫切れ・購入済みを出さない'],
  },
  project: { name: 'ec-recommend', path: 'C:\\dev\\ec-recommend' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="localhost:4642"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4642',
    css: '',
  },
};
