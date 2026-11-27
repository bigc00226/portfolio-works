//! fleetd：車両の位置（GPS）を受け取り、ジオフェンスの入場・退場と滞在時間を記録する（http://localhost:4744）
//!
//!   cargo run -p fleetd            サーバー（位置は WebSocket /ws/ingest か HTTP POST /api/pings、地図は /）
//!   cargo run -p fleetd -- reset   テーブルと開発用データを作り直す
mod db;

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use axum::extract::State;
use axum::extract::ws::{Message, WebSocketUpgrade};
use axum::http::{StatusCode, header};
use axum::response::{Html, IntoResponse};
use axum::routing::{get, post};
use axum::{Json, Router};
use geofence::{Event, EventKind, FenceIndex, Ping, Tracker};
use serde::Deserialize;
use serde_json::{Value, json};
use tokio::sync::broadcast;

/// 端末から届く位置（JSON）
#[derive(Deserialize)]
struct PingIn {
    device: String,
    ts: i64,
    lat: f64,
    lng: f64,
}

struct App {
    db: tokio_postgres::Client,
    tracker: Mutex<Tracker>,
    names: HashMap<u32, String>,
    live: broadcast::Sender<String>,
    last: Mutex<HashMap<String, Value>>,
}

type Shared = Arc<App>;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let url = std::env::var("DATABASE_URL").unwrap_or_else(|_| db::DEV_URL.to_string());
    let client = db::connect(&url).await?;
    if std::env::args().nth(1).as_deref() == Some("reset") {
        return Ok(db::reset(&client).await?);
    }
    let fences = db::fences(&client).await?;
    let names = fences.iter().map(|f| (f.id, f.name.clone())).collect();
    let n = fences.len();
    let (live, _) = broadcast::channel(4096);
    let app = Arc::new(App { db: client, tracker: Mutex::new(Tracker::new(FenceIndex::new(fences))), names, live, last: Mutex::new(HashMap::new()) });
    let router = Router::new()
        .route("/", get(|| async { Html(include_str!("../static/index.html")) }))
        .route("/app.js", get(|| async { ([(header::CONTENT_TYPE, "text/javascript; charset=utf-8")], include_str!("../static/app.js")) }))
        .route("/style.css", get(|| async { ([(header::CONTENT_TYPE, "text/css; charset=utf-8")], include_str!("../static/style.css")) }))
        .route("/api/state", get(state))
        .route("/api/pings", post(batch))
        .route("/ws/ingest", get(ws_ingest))
        .route("/ws/live", get(ws_live))
        .with_state(app);
    let listener = tokio::net::TcpListener::bind("127.0.0.1:4744").await?;
    println!("fleetd: http://localhost:4744 （ジオフェンス {n} か所。位置は WebSocket /ws/ingest か HTTP POST /api/pings）");
    axum::serve(listener, router).await?;
    Ok(())
}

/// 位置を記録して、入場・退場を判定し、画面へ送る
async fn ingest(app: &App, pings: Vec<Ping>, via: &str) -> Result<usize, tokio_postgres::Error> {
    for p in &pings {
        db::insert_ping(&app.db, p, via).await?;
    }
    let events: Vec<Event> = {
        let mut t = app.tracker.lock().unwrap();
        if via == "ws" { pings.iter().flat_map(|p| t.on_ping(p)).collect() } else { t.on_batch(pings.clone()) }
    };
    for p in &pings {
        let msg = json!({ "type": "pos", "device": p.device, "ts": p.ts, "lat": p.lat, "lng": p.lng, "via": via });
        let mut last = app.last.lock().unwrap();
        if last.get(&p.device).and_then(|v| v["ts"].as_i64()).is_none_or(|t| p.ts >= t) {
            last.insert(p.device.clone(), msg.clone());
            let _ = app.live.send(msg.to_string());
        }
    }
    for e in &events {
        db::insert_event(&app.db, e).await?;
        let site = app.names.get(&e.fence).cloned().unwrap_or_default();
        let kind = if e.kind == EventKind::Enter { "入場" } else { "退場" };
        match e.dwell_ms {
            Some(d) => println!("{} {} {kind} {site}（滞在 {}）", hms(e.ts), e.device, dwell(d)),
            None => println!("{} {} {kind} {site}", hms(e.ts), e.device),
        }
        let kind = if e.kind == EventKind::Enter { "enter" } else { "exit" };
        let _ = app.live.send(json!({ "type": "event", "device": e.device, "site": site, "kind": kind, "ts": e.ts, "dwell": e.dwell_ms }).to_string());
    }
    if events.iter().any(|e| e.kind == EventKind::Exit) {
        let _ = app.live.send(json!({ "type": "dwell", "rows": db::dwell_by_site(&app.db).await? }).to_string());
    }
    Ok(pings.len())
}

/// HTTP：まとめて届いた位置
async fn batch(State(app): State<Shared>, Json(pings): Json<Vec<PingIn>>) -> impl IntoResponse {
    let pings = pings.into_iter().map(|p| Ping { device: p.device, ts: p.ts, lat: p.lat, lng: p.lng }).collect();
    match ingest(&app, pings, "batch").await {
        Ok(n) => (StatusCode::OK, Json(json!({ "accepted": n }))),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "error": e.to_string() }))),
    }
}

/// WebSocket：1 件ずつ届く位置
async fn ws_ingest(State(app): State<Shared>, ws: WebSocketUpgrade) -> impl IntoResponse {
    ws.on_upgrade(move |mut socket| async move {
        while let Some(Ok(msg)) = socket.recv().await {
            let Message::Text(text) = msg else { continue };
            match serde_json::from_str::<PingIn>(text.as_str()) {
                Ok(p) => {
                    if let Err(e) = ingest(&app, vec![Ping { device: p.device, ts: p.ts, lat: p.lat, lng: p.lng }], "ws").await {
                        eprintln!("ws: {e}");
                    }
                }
                Err(e) => eprintln!("ws: {e}"),
            }
        }
    })
}

/// WebSocket：画面へ（位置・入場・退場・滞在）
async fn ws_live(State(app): State<Shared>, ws: WebSocketUpgrade) -> impl IntoResponse {
    let mut rx = app.live.subscribe();
    ws.on_upgrade(move |mut socket| async move {
        loop {
            match rx.recv().await {
                Ok(msg) => {
                    if socket.send(Message::Text(msg.into())).await.is_err() {
                        break;
                    }
                }
                Err(broadcast::error::RecvError::Lagged(_)) => continue,
                Err(_) => break,
            }
        }
    })
}

/// 画面の最初の表示：敷地・車両の最後の位置・入退場・敷地ごとの滞在
async fn state(State(app): State<Shared>) -> impl IntoResponse {
    let fences: Vec<Value> = app.tracker.lock().unwrap().index().fences().iter().map(|f| json!({ "id": f.id, "name": f.name, "ring": f.ring })).collect();
    let vehicles: Vec<Value> = app.last.lock().unwrap().values().cloned().collect();
    let events = db::recent_events(&app.db, 12).await.unwrap_or_default();
    let dwell = db::dwell_by_site(&app.db).await.unwrap_or_default();
    Json(json!({ "fences": fences, "vehicles": vehicles, "events": events, "dwell": dwell }))
}

/// 端末の時刻（日本時間）
fn hms(ts: i64) -> String {
    let s = (ts.div_euclid(1000) + 9 * 3600).rem_euclid(86_400);
    format!("{:02}:{:02}:{:02}", s / 3600, s / 60 % 60, s % 60)
}

/// 滞在時間（マイナスでもそのまま表示する）
fn dwell(ms: i64) -> String {
    let (sign, s) = if ms < 0 { ("-", -ms / 1000) } else { ("", ms / 1000) };
    format!("{sign}{} 分 {:02} 秒", s / 60, s % 60)
}
