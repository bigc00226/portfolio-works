//! PostgreSQL（開発中は PGlite を pglite-server で）。
//! pglite-server はすべての接続を 1 つのセッションで処理するので、接続は 1 本にして（tokio-postgres の Client は
//! 並行に使える）、名前つきのプリペアドステートメントは作らない（query_typed：型を指定して名前のない文で送る）
use geofence::{Event, EventKind, Fence, Ping};
use serde_json::{Value, json};
use tokio_postgres::types::Type;
use tokio_postgres::{Client, Error, NoTls};

pub const DEV_URL: &str = "host=127.0.0.1 port=4745 user=postgres dbname=postgres";

pub async fn connect(url: &str) -> Result<Client, Error> {
    let (client, conn) = tokio_postgres::connect(url, NoTls).await?;
    tokio::spawn(async move {
        if let Err(e) = conn.await {
            eprintln!("db: {e}");
        }
    });
    Ok(client)
}

/// テーブルを作り直して、開発用データを入れる
pub async fn reset(db: &Client) -> Result<(), Error> {
    db.batch_execute("DROP SCHEMA public CASCADE; CREATE SCHEMA public").await?;
    db.batch_execute(include_str!("../db/001_init.sql")).await?;
    println!("migrated 001_init.sql");
    db.batch_execute(include_str!("../db/seed.sql")).await?;
    let r = db.query_typed("SELECT (SELECT count(*) FROM sites), (SELECT count(*) FROM vehicles)", &[]).await?;
    println!("seed: 敷地 {} か所・車両 {} 台", r[0].get::<_, i64>(0), r[0].get::<_, i64>(1));
    Ok(())
}

/// 敷地（GeoJSON の Polygon → 外周の [経度, 緯度]）
pub async fn fences(db: &Client) -> Result<Vec<Fence>, Error> {
    let rows = db.query_typed("SELECT id, name, polygon::text FROM sites ORDER BY id", &[]).await?;
    Ok(rows
        .iter()
        .map(|r| {
            let poly: Value = serde_json::from_str(r.get::<_, &str>(2)).expect("polygon");
            let ring = poly["coordinates"][0].as_array().expect("ring").iter().map(|c| [c[0].as_f64().unwrap(), c[1].as_f64().unwrap()]).collect();
            Fence { id: r.get::<_, i32>(0) as u32, name: r.get(1), ring }
        })
        .collect())
}

pub async fn insert_ping(db: &Client, p: &Ping, via: &str) -> Result<(), Error> {
    db.query_typed(
        "INSERT INTO pings (device, ts, lat, lng, via) VALUES ($1, to_timestamp($2 / 1000.0), $3, $4, $5)",
        &[(&p.device, Type::TEXT), (&p.ts, Type::INT8), (&p.lat, Type::FLOAT8), (&p.lng, Type::FLOAT8), (&via, Type::TEXT)],
    )
    .await?;
    Ok(())
}

pub async fn insert_event(db: &Client, e: &Event) -> Result<(), Error> {
    let kind = if e.kind == EventKind::Enter { "enter" } else { "exit" };
    let dwell: Option<i32> = e.dwell_ms.map(|d| (d / 1000) as i32);
    let site = e.fence as i32;
    db.query_typed(
        "INSERT INTO fence_events (device, site_id, kind, ts, dwell_s) VALUES ($1, $2, $3, to_timestamp($4 / 1000.0), $5)",
        &[(&e.device, Type::TEXT), (&site, Type::INT4), (&kind, Type::TEXT), (&e.ts, Type::INT8), (&dwell, Type::INT4)],
    )
    .await?;
    Ok(())
}

/// 敷地ごとの滞在（退場した回数・合計・最短）
pub async fn dwell_by_site(db: &Client) -> Result<Vec<Value>, Error> {
    let rows = db
        .query_typed(
            "SELECT s.name, count(e.id), COALESCE(sum(e.dwell_s), 0)::int8, COALESCE(min(e.dwell_s), 0)
               FROM sites s LEFT JOIN fence_events e ON e.site_id = s.id AND e.kind = 'exit'
              GROUP BY s.id ORDER BY s.id",
            &[],
        )
        .await?;
    Ok(rows.iter().map(|r| json!({ "site": r.get::<_, String>(0), "visits": r.get::<_, i64>(1), "total": r.get::<_, i64>(2), "min": r.get::<_, i32>(3) })).collect())
}

/// 新しい入退場
pub async fn recent_events(db: &Client, n: i64) -> Result<Vec<Value>, Error> {
    let rows = db
        .query_typed(
            "SELECT e.device, s.name, e.kind, (extract(epoch FROM e.ts) * 1000)::int8, e.dwell_s
               FROM fence_events e JOIN sites s ON s.id = e.site_id ORDER BY e.id DESC LIMIT $1",
            &[(&n, Type::INT8)],
        )
        .await?;
    Ok(rows
        .iter()
        .map(|r| json!({ "device": r.get::<_, String>(0), "site": r.get::<_, String>(1), "kind": r.get::<_, String>(2), "ts": r.get::<_, i64>(3), "dwell": r.get::<_, Option<i32>>(4).map(|s| s as i64 * 1000) }))
        .collect())
}
