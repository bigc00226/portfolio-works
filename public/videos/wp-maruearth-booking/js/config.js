/*
 * maru earth — WordPress のツアー予約フォームから Airtable・Make・Stripe・Tally までの予約・参加者管理（shared/kit/dom.js が読む設定）
 * The site's own address is blurred everywhere it shows (the address bar: {{…}} — Kit.Browser.showUrl; inside the
 * screens: MARU.blurLinks in js/apps.js).
 */
window.VIDEO = {
  id: 'wp-maruearth-booking',
  title: 'maru earth — マリンツアー予約・参加者管理システムの構築 デモ',
  start: '2026-11-04T15:30',
  open: 'code', active: 'code',
  steps: ['予約データの設計（Airtable）', 'フォームの連携（WordPress）', '自動連携（Make）', 'テスト予約', '確認メール・安全問診', '空席・二重予約', 'キャンセル', '公開サイトの確認'],
  intro: {
    kicker: 'マリンツアー予約・参加者管理システム',
    brand: 'maru earth',
    sub: '座間味島のマリンショップ — 予約フォーム × Airtable・Make・Stripe・Tally',
    url: '予約フォーム（WordPress・MW WP Form）→ Make → Airtable・Stripe・Gmail・Tally／空席管理・二重予約防止',
    steps: ['予約データの設計（Airtable）', '予約フォームの連携（WordPress）', '自動連携のシナリオ（Make）', 'テスト予約', '予約確認メール・安全問診（Stripe・Tally）', '空席の管理・二重予約の防止', 'キャンセル・キャンセル料', '公開サイトの確認'],
  },
  store: { name: 'maru earth', handle: 'maruearth', domain: 'zamami-maruearth.com', initials: 'ME', avatar: '#2bb3c0' },
  project: { name: 'maru-booking', path: 'C:\\dev\\maru-booking' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: { wp: '<div id="wpPage"></div>' },
  snapshot: {
    origin: 'https://zamami-maruearth.com',
    pages: { home: '/', tourmenu: '/tourmenu/', reservation: '/reservation/' },
    remove: ['iframe', '#wpadminbar', '#sb_instagram .sbi_load_btn', '.grecaptcha-badge'],
  },
};
