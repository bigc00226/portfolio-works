/*
 * 飲食店のオーダー端末アプリ（自主開発・居酒屋みほんは架空）— 卓の管理・飲み放題の時間・割り勘
 * （shared/kit/dom.js が読む設定）
 * The app is real: tools/snapshots/app-restaurant-handy/project/ (.NET 10 "MAUI Blazor Hybrid and Web App": the UI in
 * the shared Razor class library, the store's server = Blazor Web App + EF Core SQLite, the Android app = .NET MAUI),
 * run at each stage of the video by tools/snapshots/app-restaurant-handy/capture.js — the phone screens
 * (js/app-snapshot.js) are the shared UI running in the Web app at phone size; every command's output is js/runs.js.
 */
window.VIDEO = {
  id: 'app-restaurant-handy',
  title: '飲食店のオーダー端末アプリの開発（卓の管理・飲み放題の時間・割り勘） デモ',
  start: '2026-11-12T11:35',
  open: 'code', active: 'code',
  steps: ['要件・データ設計', '共通の画面（Razor）', '飲み放題の時間', '割り勘', '二台の端末', 'Android ビルドと確認'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: 'ORDER HANDY DEMO',
    sub: '.NET MAUI Blazor Hybrid × Web — 卓の管理・飲み放題の時間・伝票・割り勘',
    url: '画面は共通の Razor クラスライブラリ：店のサーバー（Blazor の Web アプリ・EF Core）と Android の端末アプリ（MAUI）で同じ画面 ／ 店・メニュー・お客様はすべて架空',
    steps: ['卓・伝票・メニューと EF Core（伝票の明細は JSON 列）', '共通の Razor の画面を Web アプリでスマホの大きさに', '飲み放題 90 分・ラストオーダー 15 分前（開始から）', '割り勘（100 円単位・端数は幹事）と bUnit', '2 台の端末が同じ卓に送る（同時実行トークン）', 'Android 向けのビルドとテスト'],
  },
  project: { name: 'order-handy', path: 'C:\\dev\\order-handy' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
  pages: {
    term2: '<div class="t2"><div class="t2-bar"><span>寸法: Pixel 7</span><b>412</b><span>×</span><b>859</b><span>100%</span><em>端末 2（Chrome のスマホ表示）</em></div><div class="t2-stage"><div class="t2-phone" id="t2Host"></div></div></div>',
  },
};
