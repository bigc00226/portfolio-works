/*
 * receipt-journal — 領収書・請求書の OCR と会計仕訳の自動作成（自主開発・架空のデータ）（shared/kit/dom.js が読む設定）
 * The project is real and was really run on this PC: the code (js/src.js — tools/snapshots/ai-receipt-ocr/build-src.js),
 * the outputs of npm install / the OCR runs / npm test at each stage / git (recorded), and the review screen
 * (js/app-snapshot.js — tools/snapshots/ai-receipt-ocr/capture-app.js, the app on localhost:3300 reading the samples).
 */
window.VIDEO = {
  id: 'ai-receipt-ocr',
  title: 'receipt-journal — 領収書・請求書の OCR と会計仕訳の自動作成（自主開発）',
  start: '2026-11-05T11:10',
  open: 'code', active: 'code',
  steps: ['企画とサンプル', 'OCR（tesseract.js）', '写真の前処理', '項目の抽出とテスト', '勘定科目と仕訳', '確認画面で読み取り', '仕訳帳と CSV'],
  intro: {
    kicker: 'AI-OCR × 会計の自動化（自主開発）',
    brand: 'receipt-journal',
    sub: '紙の領収書・請求書（スキャン・スマホの写真）を読み取り、会計ソフトに取り込める仕訳を作る',
    url: 'tesseract.js（日本語）・Node.js 22 — 画像は PC の外に送らない',
    steps: ['企画とサンプル（架空の店・会社）', 'OCR：tesseract.js と日本語の学習データ', '写真の前処理：傾き補正・二値化', '項目の抽出：日付・合計・税率ごと・登録番号', '勘定科目の候補と仕訳（税率ごと）', '確認画面：読み取り・確認・確定', '仕訳帳と CSV の書き出し'],
  },
  store: { name: 'receipt-journal', handle: 'receipt-journal', domain: 'localhost:3300', initials: 'R', avatar: '#127a5c' },
  project: { name: 'receipt-journal', path: 'C:\\dev\\receipt-journal' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    wp: '<div id="wpPage"></div>',                                       // the review screen (js/app-snapshot.js, shared/wordpress/wp-frame.js)
    img: '<div class="rj-iv" id="ivPage"><img id="ivImg" alt=""></div>',   // an image opened in Chrome (file:///…)
  },
};
