/*
 * FIT DEMO — フィットネスジムの会員アプリ（自主開発・フィットネスジム向け。ジム・会員・記録はすべて架空）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'app-gym-member',
  title: 'フィットネスジム会員アプリの開発（QR チェックイン・混雑度・オフライン同期）',
  start: '2026-11-04T19:00',
  open: 'code', active: 'code',
  steps: ['仕様の確認', '会員証 QR の確認', '受付でチェックイン', '混雑度', '記録とグラフ', 'オフラインの記録', 'テスト・コミット'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: 'FIT DEMO',
    sub: 'フィットネスジムの会員アプリ — 30秒ごとに変わる会員証 QR・いまの混雑・トレーニング記録（電波がなくても記録）',
    url: 'React Native（Expo）・Node.js（SQLite・SSE）・受付端末（Chrome）・node:test ／ ジム・会員・記録はすべて架空',
    steps: ['仕様の確認', '会員証 QR：署名と期限の確認（テスト）', '受付端末でチェックイン・使い回しの QR', '混雑度：館内の人数と時間ごとの人数', 'トレーニング記録と伸びのグラフ', 'オフラインの記録と同期（二重登録をなくす）', 'テスト・コミット'],
  },
  project: { name: 'fitdemo', path: 'C:\\dev\\fitdemo' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
  pages: { desk: '<div id="deskPage" class="mb-page"></div>' },
};
