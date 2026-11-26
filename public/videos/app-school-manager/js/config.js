/*
 * かよいノート — 習い事スクールの出欠・連絡・月謝アプリ（自主開発・習い事スクール向け。スクール・家庭・子どもはすべて架空）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'app-school-manager',
  title: '習い事スクールの出欠・連絡・月謝アプリの開発（振替の空き・入会月の日割り・既読）',
  start: '2026-11-14T17:30',
  open: 'code', active: 'code',
  steps: ['仕様の確認', '月謝の計算', 'アプリと受付の画面', '欠席連絡と振替', '連絡帳と既読', '月謝の明細と CSV', 'テスト・コミット'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: 'かよいノート',
    sub: '習い事スクールの保護者アプリ — 欠席連絡と振替の予約・スクールからの連絡帳（既読）・月謝の明細',
    url: 'React Native（Expo）・Node.js（SQLite）・スクールの受付の画面（Chrome）・node:test ／ スクール・家庭・子どもはすべて架空',
    steps: ['仕様の確認', '月謝の計算（入会月の日割り・兄弟姉妹割引・税込）とテスト', 'アプリと受付の画面', '欠席連絡 → 振替券 → 空きのあるクラスに振替', '連絡帳：保護者ごとの既読', '月謝の明細と会計ソフト用の CSV', 'テスト・コミット'],
  },
  project: { name: 'kayoi', path: 'C:\\dev\\kayoi' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
  pages: { console: '<div id="consolePage" class="mb-page"></div>' },
};
