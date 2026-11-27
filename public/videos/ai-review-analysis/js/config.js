/*
 * 商品レビューの観点別分析 AI（自主開発・レビューは架空）— 日本語 BERT の追加学習・観点ごとの評価
 * （shared/kit/dom.js が読む設定）
 * The project is real: tools/snapshots/ai-review-analysis/project/ (Python 3.12, PyTorch 2.6 CPU, Transformers 5,
 * fugashi + unidic-lite, FastAPI), run at each stage of the video by tools/snapshots/ai-review-analysis/capture.js —
 * every command's output (js/runs.js) and the dashboard's pages (js/site-snapshot.js) come from those runs.
 */
window.VIDEO = {
  id: 'ai-review-analysis',
  title: '商品レビューの観点別分析 AI の開発（日本語 BERT の追加学習・観点ごとの評価） デモ',
  start: '2026-11-05T18:30',
  open: 'code', active: 'code',
  steps: ['企画とデータ', 'キーワードのベースライン', 'BERT の追加学習と分割', '長いレビュー', '否定の言い方とダッシュボード'],
  intro: {
    kicker: '自主開発 — 商品レビューの観点別分析',
    brand: 'REVIEW ASPECTS DEMO',
    sub: 'Python × Hugging Face Transformers — 日本語 BERT の追加学習（CPU）',
    url: 'レビューを「保湿・香り・刺激・使用感・価格・容器」× 肯定／否定に（EC と商品とレビューは架空）',
    steps: ['架空のレビューと観点のラベル', 'キーワードのベースラインと否定', '日本語 BERT の追加学習・重複レビューの分割', '長いレビューの切り捨て', '否定のチェックとダッシュボード'],
  },
  project: { name: 'review-aspects', path: 'C:\\dev\\review-aspects' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="localhost:4820"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4820',
    css: '',
  },
};
