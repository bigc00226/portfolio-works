/*
 * みほんタクシー — タクシー配車アプリ（自主開発・地域のタクシー会社向け。みほん交通・みほん町・車・乗客・運賃表はすべて架空）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'app-taxi-dispatch',
  title: 'タクシー配車アプリの開発（近い車への順番のオファー・同時承諾の防止・深夜割増）',
  start: '2026-11-11T21:10',
  open: 'code', active: 'code',
  steps: ['仕様の確認', '運賃と深夜割増', '近い車から順に配車', 'ドライバーアプリのオファー', '2 台のスマホで配車', '乗車と運賃', 'テスト・コミット'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: 'みほんタクシー',
    sub: 'タクシー配車アプリ — 乗客アプリとドライバーアプリ・近い空車から 1 台ずつのオファー・深夜割増',
    url: 'Flutter（Dart）・BLoC・Dart のサーバー（shelf・WebSocket）・dart test / flutter test ／ 会社・町・車・運賃表はすべて架空（車はシミュレーター）',
    steps: ['仕様の確認', '運賃：22 時をまたぐ乗車の深夜割増', '近い空車から 1 台ずつ・15 秒で次の車へ・確定は 1 台だけ', 'ドライバーアプリ：15 秒のカウントダウン',
      '乗客とドライバー、2 台のスマホで配車', '乗車して 22 時をまたいで到着・運賃', 'テスト・コミット'],
  },
  project: { name: 'mihon-taxi', path: 'C:\\dev\\mihon-taxi' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu2 ../mobile/android.svg:emu',
};
