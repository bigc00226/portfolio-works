/*
 * prep-forecast — 飲食店の来客数・仕込み量の需要予測（自主開発・架空の店と架空のデータ）（shared/kit/dom.js が読む設定）
 * The project is real and was really run on this PC: the code (js/src.js — tools/snapshots/ai-demand-forecast/build-src.js),
 * the outputs of each stage (backtests, npm test, the forecast, npm install, git — recorded), and the dashboard
 * (js/app-snapshot.js — tools/snapshots/ai-demand-forecast/capture-app.js, the app on localhost:3310).
 */
window.VIDEO = {
  id: 'ai-demand-forecast',
  title: 'prep-forecast — 飲食店の来客数・仕込み量の需要予測（自主開発）',
  start: '2026-11-13T16:00',
  open: 'code', active: 'code',
  steps: ['企画とデータ', 'ベースラインと評価', '特徴量とモデル', '祝日と誤差の分析', '仕込み量と発注', 'ダッシュボード', 'まとめ'],
  intro: {
    kicker: 'AI・機械学習 × 飲食店（自主開発）',
    brand: 'prep-forecast',
    sub: 'POS の日報から 2 週間先の食数を予測し、仕込み量と食材の発注の目安を出す',
    url: 'リッジ回帰（JavaScript・自前）・祝日（@holiday-jp/holiday_jp）・バックテスト — 店とデータは架空',
    steps: ['企画とデータ（架空の洋食店の POS 日報・天気・イベント）', 'ベースライン（同じ曜日の平均）と評価指標', '特徴量とモデル（リッジ回帰）・リークの確認', '祝日と誤差の分析', '仕込み量（安全分）と食材の発注', 'ダッシュボード（2 週間・グラフ・発注の目安）', 'まとめ'],
  },
  store: { name: 'prep-forecast', handle: 'prep-forecast', domain: 'localhost:3310', initials: 'P', avatar: '#c2410c' },
  project: { name: 'prep-forecast', path: 'C:\\dev\\prep-forecast' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: { wp: '<div id="wpPage"></div>' },   // the dashboard (js/app-snapshot.js, shared/wordpress/wp-frame.js)
};
