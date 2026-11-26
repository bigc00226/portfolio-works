/*
 * ひだまりポイント — 商店街の共通ポイントカードアプリ（自主開発・商店街の共通ポイント向け。商店街・店・会員はすべて架空）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'app-point-card',
  title: '商店街の共通ポイントカードアプリの開発（ポイント台帳・同時利用・月末精算）',
  start: '2026-11-06T15:00',
  open: 'code', active: 'code',
  steps: ['仕様の確認', 'ポイントの台帳（期限の近い順）', 'アプリとレジで確認', '同時に使われたとき', '月末の精算', 'テスト・コミット'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: 'ひだまりポイント',
    sub: '商店街の共通ポイントカード — 会員アプリの QR → 加盟店のレジで付与・利用 → 月末に商店会と加盟店で精算',
    url: 'React Native（Expo）・Node.js・PostgreSQL（PGlite）・node:test ／ 商店街・店・会員はすべて架空',
    steps: ['仕様の確認（付与・期限・精算）', 'ポイントの台帳：期限の近いポイントから使う', 'Android エミュレーターのアプリと加盟店のレジ', '2 つの店で同時に使われたとき（トランザクション）', '月末の精算（上乗せ分は商店会の負担）', 'テスト・コミット'],
  },
  project: { name: 'hidamari-point', path: 'C:\\dev\\hidamari-point' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
  pages: { reg: '<div id="regPage" class="mb-page"></div>', settle: '<div id="setPage" class="mb-page"></div>' },
};
