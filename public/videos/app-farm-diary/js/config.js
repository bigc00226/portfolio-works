/*
 * のらしごと帳 — 農作業日誌アプリ（自主開発・農業法人・農家向け。みほん農園・圃場・農薬・数字はすべて架空）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'app-farm-diary',
  title: '農作業日誌アプリの開発（圃場ごとの記録・農薬の使用基準チェック・オフライン）',
  start: '2026-11-08T07:30',
  open: 'code', active: 'code',
  steps: ['仕様の確認', '使用基準のチェック', 'テストで見つかった間違い', '記録の画面', '作業日のずれ', '防除とオフライン', '収穫・コミット'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: 'のらしごと帳',
    sub: '農作業日誌アプリ — 圃場ごとの作業の記録・農薬の使用基準のチェック・電波がなくても記録できる',
    url: 'Flutter（Dart）・Riverpod・Drift（SQLite）・fl_chart・flutter test ／ 農園・農薬・数字はすべて架空',
    steps: ['仕様の確認', '防除の前のチェック（使用回数・成分の総使用回数・希釈倍数・収穫前日数）', 'テストで見つかった 2 つの間違いを直す', '記録の画面とウィジェットのテスト',
      'アプリで記録：朝の作業日が前の日になる → 直す', '防除の記録・電波がなくても保存', '収穫のグラフ・テスト・コミット'],
  },
  project: { name: 'norashigoto', path: 'C:\\dev\\norashigoto' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
};
