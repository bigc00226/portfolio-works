/*
 * もちかえり — テイクアウト注文アプリ（自主開発・飲食店のテイクアウト向け。店名・注文はすべて架空）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'app-takeout-order',
  title: 'テイクアウト注文アプリの開発（React Native・注文のリアルタイム反映）',
  start: '2026-11-02T16:00',
  open: 'code', active: 'code',
  steps: ['仕様の確認', 'カートの計算', 'アプリで注文', '受け取り時間の枠', 'お店のボードへ', '状況のリアルタイム反映', 'テスト・コミット'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: 'もちかえり',
    sub: 'テイクアウト注文アプリ — アプリで注文 → お店の注文ボードに即時表示 → 調理の状況がアプリに届く',
    url: 'React Native（Expo）・Node.js（WebSocket・SQLite）・node:test ／ 店名・メニュー・注文はすべて架空',
    steps: ['仕様の確認（税込・軽減税率・受け取り枠）', 'カートの計算と単体テスト', 'Android エミュレーターで注文の流れ', '受け取り時間の枠（1枠 12品まで）', '注文をお店のボードへリアルタイムに', '調理の状況をアプリへ（WebSocket・通知）', 'テスト・コミット'],
  },
  project: { name: 'mochikaeri', path: 'C:\\dev\\mochikaeri' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
  pages: { board: '<div id="boardPage" class="mb-page"></div>' },
};
