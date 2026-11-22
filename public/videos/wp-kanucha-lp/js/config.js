/*
 * カヌチャリゾート — 訪沖旅行者向けの LP に、多言語の AI コンシェルジュ（WordPress プラグイン）と予約導線
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'wp-kanucha-lp',
  title: 'カヌチャリゾート — WordPress 観光 LP・多言語 AI コンシェルジュ・予約導線 デモ',
  start: '2026-11-14T15:30',
  open: 'code', active: 'code',
  steps: ['LP と依頼の確認', 'プラグインの実装', '管理画面の設定', 'AI 案内のテスト（英語）', '多言語（繁體中文）', 'LINE 友だち割引', '公開サイトの確認'],
  intro: {
    kicker: 'WordPress 観光 LP・システム実装',
    brand: 'カヌチャリゾート',
    sub: '沖縄・名護市 やんばるのリゾート — 訪沖旅行者向け LP と多言語 AI コンシェルジュ',
    url: '英語・繁體中文・日本語の LP／AI による旅行案内とおすすめ／空き状況の確認／予約ページへの誘導／LINE 友だち割引',
    steps: ['LP の構成と依頼の確認', 'プラグイン（AI コンシェルジュ）の実装', '管理画面：設定・Q&A の登録', 'AI 案内のテスト（英語）', '多言語：繁體中文での問い合わせ', 'LINE 友だち割引 10%', '公開サイトの確認'],
  },
  store: { name: 'Kanucha Resort', handle: 'kanucha', domain: 'en.kanucha.jp', initials: 'KR', avatar: '#0f6a7a' },
  project: { name: 'kanucha-concierge', path: 'C:\\dev\\kanucha-concierge' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: { wp: '<div id="wpPage"></div>', line: '<div id="linePage"></div>' },
  snapshot: {
    origin: 'https://en.kanucha.jp',
    pages: { home: '/', act: '/activities/', zh: 'https://zh-hant.kanucha.jp/' },
    views: ['pc'],
    remove: ['iframe', '#wpadminbar', '.cookie-notice', '#cookie-notice', '.p-popup', '.modal-popup'],
  },
};
