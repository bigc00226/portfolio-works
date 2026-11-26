/*
 * 設備モニタリング（工場設備の IoT・異常検知）— 自主開発 — shared/kit/dom.js が読む設定
 * A self-developed project: no client, no public site. The app runs on the developer's PC (localhost:4630 and the MQTT
 * broker on localhost:4631). The factory (サンプル工業 第 2 工場), its machines and every value are invented: the sensors
 * are a simulator (scripts/simulate.ts) whose made-up values go through the real broker, database and detector.
 */
window.VIDEO = {
  id: 'sys-iot-monitor',
  title: '設備モニタリング（工場設備の IoT）— MQTT・異常検知・制御室のダッシュボード デモ',
  start: '2026-11-12T19:30',
  open: 'code', active: 'code',
  steps: ['要件・トピック・シミュレーター', 'MQTT の受信と異常検知', 'シミュレーターで再生', '制御室のダッシュボード', '型チェック・テスト・コミット'],
  intro: {
    kicker: '自主開発 — 製造業・工場の設備保全向け',
    brand: '設備モニタリング（IoT）',
    sub: '設備のセンサー（振動・温度・電流）を MQTT で受けて保存し、異常を見つけて制御室の画面に出す',
    url: 'localhost:4630・mqtt://localhost:4631 — Node.js / TypeScript・aedes・PostgreSQL（PGlite）・WebSocket',
    steps: ['要件・トピックの形・センサーのシミュレーター', 'MQTT ブローカーで受信・まとめて保存・異常検知（z スコア）', 'シミュレーターで 2 時間ぶんを再生：警報の出方', '制御室のダッシュボード（WebSocket で更新）', '型チェック・テスト・コミット'],
  },
  store: { name: '設備モニタリング', handle: 'plant-monitor', domain: 'localhost:4630', initials: '◉', avatar: '#0e7490' },
  project: { name: 'plant-monitor', path: 'C:\\dev\\plant-monitor' },
  pins: 'explorer edge chrome:browser vscode:code',
};
