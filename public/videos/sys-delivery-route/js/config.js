/*
 * 配車計画（ネットスーパーの夕方便）— 自主開発 — shared/kit/dom.js が読む設定
 * A self-developed project: no client, no public site. The app runs on the developer's PC (localhost:4630); the town
 * (サンプル市), its roads, the delivery centre, the orders and every figure are invented. No names of people appear.
 */
window.VIDEO = {
  id: 'sys-delivery-route',
  title: '配車計画（ネットスーパー夕方便）— 時間指定つきの配送ルート最適化 デモ',
  start: '2026-11-07T17:30',
  open: 'code', active: 'code',
  steps: ['要件と道路網のデータ', '道路網と最短経路', '時間指定の時刻表', 'ルートの作成と改善', '配車画面で確認', '型チェック・テスト・コミット'],
  intro: {
    kicker: '自主開発 — ネットスーパー・地域配送向け',
    brand: '配車計画（夕方便）',
    sub: '時間指定・積載量・一方通行を守って、軽バンの台数と走行時間を減らす配送ルートを自動で作る',
    url: 'localhost:4630 — Node.js / TypeScript・PostgreSQL（PGlite）',
    steps: ['要件（時間指定・積載量・戻る時刻）と道路網', '最短経路（ダイクストラ法）と距離・時間の表', '時間指定の時刻表（待ち・遅れ）', '初期解（挿入法）と改善（2-opt・移動）', '配車画面：地図と車ごとの順番', '型チェック・テスト・コミット'],
  },
  store: { name: '配車計画', handle: 'route-planner', domain: 'localhost:4630', initials: '配', avatar: '#f08c00' },
  project: { name: 'route-planner', path: 'C:\\dev\\route-planner' },
  pins: 'explorer edge chrome:browser vscode:code',
};
