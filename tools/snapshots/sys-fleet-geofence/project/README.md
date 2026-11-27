# fleet-geofence

車両の位置（GPS）をリアルタイムに受け取り、ジオフェンス（敷地の多角形）の入場・退場と滞在時間を記録する（自主開発・データはすべて架空）。Rust（Axum・tokio-postgres・rstar）と PostgreSQL。

- `geofence/`：判定の中心（多角形の内外・R-tree・入場と退場・滞在時間）。`cargo test -p geofence`・`cargo bench -p geofence`
- `fleetd/`：サーバー（位置は WebSocket で 1 件ずつ、または HTTP でまとめて）と地図の画面。`fleetd/src/bin/sim.rs` は車両 8 台の位置を合成して送る

```
npm run db                       # 開発用の PostgreSQL（PGlite を pglite-server で起動・4745 番）
cargo run -p fleetd -- reset     # テーブルと開発用データ
cargo run -p fleetd              # http://localhost:4744 （地図）
cargo run -p fleetd --bin sim    # 車両 8 台の位置を送る（合成・120 倍の速さ）
cargo test                       # テスト
```
