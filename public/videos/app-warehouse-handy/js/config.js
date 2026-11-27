/*
 * HANDY DEMO — 物流倉庫のハンディ端末アプリ（自主開発・物流倉庫・3PL 向け。サンプル物流 みほん倉庫・サンプル商事・商品・GTIN はすべて架空）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'app-warehouse-handy',
  title: '物流倉庫のハンディ端末アプリの開発（GS1 バーコードの検品・ロケーション・ピッキング）',
  start: '2026-11-10T17:40',
  open: 'code', active: 'code',
  steps: ['仕様の確認', 'GS1 の読み取り', 'テストで見つかった間違い', '入荷検品の突き合わせ', 'Room とロケーション移動', 'Paparazzi で画面', 'ピッキングの順路', 'コミット'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: 'HANDY DEMO',
    sub: '物流倉庫のハンディ端末アプリ — GS1-128 のラベルで入荷検品・ロケーション移動・S 字の順路でピッキング',
    url: 'Kotlin・Jetpack Compose・Room・JUnit・Paparazzi（layoutlib で画面を描く）／ 倉庫・仕入先・商品・GTIN はすべて架空',
    steps: ['仕様の確認（GS1 の AI・FNC1・チェックデジット）', 'スキャンした文字列を AI ごとに分ける', 'テストで見つかった 2 つの間違いを直す',
      '入荷検品：予定とケースの突き合わせ', 'Room（端末の保存）とロケーション移動', 'Paparazzi（layoutlib）で画面を描いて確かめる', 'ピッキング：S 字の順路・JAN のチェックデジット', 'コミット'],
  },
  project: { name: 'handy-demo', path: 'C:\\dev\\handy-demo' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
};
