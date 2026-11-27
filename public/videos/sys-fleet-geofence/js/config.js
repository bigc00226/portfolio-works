/*
 * 車両の位置情報のリアルタイム処理（自主開発・データは架空）— ジオフェンスの入退場・滞在時間
 * （shared/kit/dom.js が読む設定）
 * The app is real: tools/snapshots/sys-fleet-geofence/project/ (Rust 1.100: geofence = rstar + the tracker, fleetd =
 * Axum + tokio-postgres; PostgreSQL = PGlite served by pglite-server), run at each stage of the video by
 * tools/snapshots/sys-fleet-geofence/capture-app.js — its screens (js/site-snapshot.js) and every command's output
 * (js/runs.js) come from those runs.
 */
window.VIDEO = {
  id: 'sys-fleet-geofence',
  title: '車両の位置情報のリアルタイム処理の開発（ジオフェンスの入退場・滞在時間） デモ',
  start: '2026-11-12T21:45',
  open: 'code', active: 'code',
  steps: ['要件・データ設計', '判定の仕組みと緯度・経度', '境界での GPS の揺れ', '遅れて届いた位置', '動作確認'],
  intro: {
    kicker: '自主開発 — 運行管理・ジオフェンス',
    brand: 'FLEET DEMO',
    sub: 'Rust × Axum × PostgreSQL — 位置のリアルタイム処理・入退場・滞在時間',
    url: '車両 8 台の位置を WebSocket と HTTP で受け取り、R-tree で敷地を判定して、入場・退場と滞在時間を地図に出す',
    steps: ['要件とテーブル（敷地の GeoJSON・位置・入退場）', '多角形の内外・R-tree・緯度と経度・ベンチマーク', '境界での GPS の揺れとヒステリシス', '遅れて届いた位置と滞在時間', '地図で全体を流す・テスト'],
  },
  project: { name: 'fleet-geofence', path: 'C:\\dev\\fleet-geofence' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="localhost:4744"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4744',
    css: '',
  },
};
