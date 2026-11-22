/*
 * 水辺荘 — WordPress 教育旅行・団体予約・体験プログラムの構築（shared/kit/dom.js が読む設定）
 * The site's address is blurred wherever it appears (the user's request): `{{mizube.so}}` in addresses (Browser.showUrl
 * blurs what is between the braces), class "pii" in texts.
 */
window.VIDEO = {
  id: 'wp-mizubeso-groups',
  title: '水辺荘 — WordPress 教育旅行・団体予約の構築 デモ',
  start: '2026-11-08T15:20',
  open: 'code', active: 'code',
  steps: ['要件・料金設計', '予約フォーム', '参加者の一括登録', '安全問診・LINE 連絡', 'ガイド・機材・台帳', '本番へ反映・公開サイトの確認'],
  intro: {
    kicker: 'WordPress 教育旅行・団体予約システム',
    brand: '水辺荘',
    sub: '横浜・大岡川の SUP — 学校・企業・団体の体験プログラム',
    url: '{{mizube.so}} — 団体予約フォーム・グループ料金・参加者一括登録・安全問診・LINE 連絡・ガイド / 機材の割り当て・予約台帳',
    steps: ['要件とグループ料金（人数別・団体割引）', '教育旅行専用の予約フォーム', '団体代表者による参加者の一括登録（CSV）', '参加者全員の安全問診・LINE で連絡', 'ガイド・機材の割り当て・予約台帳・レポート', 'コードチェック・本番へ反映・公開サイトの確認'],
  },
  store: { name: '水辺荘', handle: 'mizubeso', domain: 'mizube.so', initials: 'MZ', avatar: '#1f6fa8' },
  project: { name: 'mizubeso-wp', path: 'C:\\work\\mizubeso-wp' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: { wp: '<div id="wpPage"></div>' },
  snapshot: {
    origin: 'https://mizube.so',
    pages: { home: '/', event: '/event-sup/', lesson: '/lessontour/', clothes: '/clothes/', faq: '/faq/', access: '/access/' },
    views: ['pc'],
    remove: ['iframe', '#wpadminbar'],
  },
};
