/*
 * 社内ナレッジ窓口 — 就業規則・経費精算規程・IT 利用ガイドから答える社内問い合わせの RAG チャット（自主開発）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'ai-rag-knowledge',
  title: '社内ナレッジ RAG チャットボットの開発（就業規則・業務マニュアル）',
  start: '2026-11-03T15:00',
  open: 'code', active: 'code',
  steps: ['依頼と資料', 'チャンク分割', '埋め込みとベクトル検索', '評価：チャンクの切れ目', '評価：社内用語の言い換え', '回答の生成（LLM）', 'チャット画面で確認'],
  intro: {
    kicker: 'AI・RAG チャットボットの開発（自主開発）',
    brand: '社内ナレッジ窓口',
    sub: '社内の問い合わせに、就業規則・経費精算規程・IT 利用ガイドの該当箇所を根拠にして答えるチャット',
    url: '埋め込み multilingual-e5-small（transformers.js・WebAssembly）／ベクトル検索／評価 31 問／回答の生成 LLM — 規程はデモ用の架空のものです',
    steps: ['依頼と資料（規程 3 文書・評価用の質問 31 問）', 'チャンク分割（最初は 200 文字ごと）', '埋め込み（ブラウザー内）とベクトル検索', '評価：文や表の途中で切れる → 見出しごとに', '評価：「残業」と「時間外労働」→ 社内用語の辞書', '回答の生成：抜粋だけを根拠に（LLM）', 'チャット画面：規程にない質問への対応'],
  },
  project: { name: 'knowledge-desk', path: 'C:\\dev\\knowledge-desk' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: { app: '<iframe id="kdFrame" title="社内ナレッジ窓口"></iframe>' },
};
