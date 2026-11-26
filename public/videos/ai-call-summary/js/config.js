/*
 * 通話レビュー — コールセンターの通話録音から、文字起こし・個人情報のマスク・要約・感情とエスカレーションの判定（自主開発）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'ai-call-summary',
  title: 'コールセンター通話の文字起こし・要約・感情分析の開発',
  start: '2026-11-06T19:30',
  open: 'code', active: 'code',
  steps: ['依頼と録音の形式', '文字起こし（Whisper）', '無音の区間と話者', 'モデルの比較', '個人情報のマスク', '要約・感情・エスカレーション', '品質管理の画面で確認'],
  intro: {
    kicker: 'AI・音声認識と要約の開発（自主開発）',
    brand: '通話レビュー',
    sub: 'コールセンターの通話録音から、文字起こし・個人情報のマスク・要約・感情の推移とエスカレーションの判定まで',
    url: '音声認識 Whisper／感情の分類（transformers.js・WebAssembly・PC の中で）／要約 LLM — 通話はすべて架空の台本から音声合成したテスト用です',
    steps: ['依頼と録音の形式（8 kHz・ステレオ・μ-law）', '文字起こし：Whisper をブラウザー内で', '無音の区間と話者：発話の区間ごとに', 'モデルの比較：文字誤り率と処理時間', '個人情報のマスク：電話番号・カード番号・住所', '要約（LLM）・感情・エスカレーション', '品質管理の画面：本日の通話'],
  },
  project: { name: 'call-review', path: 'C:\\dev\\call-review' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: { app: '<iframe id="crFrame" title="通話レビュー"></iframe>' },
};
