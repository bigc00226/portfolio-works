/*
 * くみあいノート — マンション管理組合アプリ（自主開発・マンション管理組合・管理会社向け。サンプルレジデンスみほん台・住戸・区分所有者・数字はすべて架空）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'app-condo-vote',
  title: 'マンション管理組合アプリの開発（総会の電子投票・議決権の集計・施設予約）',
  start: '2026-11-15T11:25',
  open: 'code', active: 'code',
  steps: ['仕様の確認', '議決権の集計', 'テストで見つかった間違い', 'サーバーとアプリ', '共有の住戸', 'ゲストルーム・コミット'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: 'くみあいノート',
    sub: 'マンション管理組合アプリ — 総会の電子投票・区分所有者と議決権の集計・ゲストルームの予約',
    url: 'Flutter（Dart）・Riverpod・Dart のサーバー（shelf・SQLite）・dart test ／ マンション・住戸・区分所有者はすべて架空',
    steps: ['仕様の確認（区分所有法の決議の要件・共有の住戸）', '議案ごとの集計：出席と賛成を区分所有者と議決権で数える', 'テストで見つかった 2 つの間違いを直す',
      'サーバーを起動して、アプリから電子投票', '共有の住戸の 2 人が投票すると 2 人分 → 1 票に直す', 'ゲストルームの予約・静的解析・コミット'],
  },
  project: { name: 'kumiai-note', path: 'C:\\dev\\kumiai-note' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu2 ../mobile/android.svg:emu',
  pages: { board: '<div id="boardPage" class="mb-page"></div>' },
};
