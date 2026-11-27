//! sim：車両 8 台の位置（GPS）を合成して送る（開発用。架空の地区・端末の時刻は 2026-11-12 20:00〜20:40 を 120 倍の速さで）
//!   T-01〜T-06 は WebSocket で 1 件ずつ、T-07・T-08 は HTTP で 2 分ごとにまとめて送る
//!   T-03 は現場 A の門の近くに止まる（GPS の揺れで境界をまたぐ）
//!   T-05 は 20:10〜20:17 に圏外（端末にためて、電波が戻ったら新しい順にまとめて送る）
use std::collections::HashMap;
use std::time::Duration;

use futures_util::SinkExt;
use serde_json::{Value, json};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio_tungstenite::{connect_async, tungstenite::Message};

const T0: i64 = 1_794_481_200_000; // 2026-11-12 20:00（日本時間）
const STEP_S: i64 = 10; // 10 秒ごとに位置
const END_S: i64 = 40 * 60;
const SPEED: u64 = 120;
const LIVE: [&str; 6] = ["T-01", "T-02", "T-03", "T-04", "T-05", "T-06"];
const BATCHED: [&str; 2] = ["T-07", "T-08"];

/// 車両の動き：（分, 経度, 緯度）の点を直線でつなぐ（架空）
fn route(device: &str) -> &'static [(f64, f64, f64)] {
    match device {
        "T-01" => &[(0.0, 139.9020, 34.0516), (3.0, 139.9020, 34.0516), (6.0, 139.9085, 34.0540), (14.0, 139.9085, 34.0540), (20.0, 139.9157, 34.0492), (30.0, 139.9157, 34.0492), (38.0, 139.9020, 34.0516), (40.0, 139.9020, 34.0516)],
        "T-02" => &[(0.0, 139.9085, 34.0540), (8.0, 139.9085, 34.0540), (12.0, 139.91275, 34.0565), (20.0, 139.91275, 34.0565), (26.0, 139.9218, 34.0555), (40.0, 139.9218, 34.0555)],
        "T-03" => &[(0.0, 139.9020, 34.0516), (4.0, 139.9020, 34.0516), (12.0, 139.9180, 34.0485), (22.0, 139.9180, 34.0485), (28.0, 139.9218, 34.0550), (40.0, 139.9218, 34.0550)],
        "T-04" => &[(0.0, 139.9218, 34.0555), (10.0, 139.9218, 34.0555), (16.0, 139.91275, 34.0565), (24.0, 139.91275, 34.0565), (30.0, 139.9085, 34.0540), (40.0, 139.9085, 34.0540)],
        "T-05" => &[(0.0, 139.9020, 34.0516), (6.0, 139.9020, 34.0516), (17.0, 139.9210, 34.0552), (36.0, 139.9210, 34.0552), (40.0, 139.9150, 34.0530)],
        "T-06" => &[(0.0, 139.9080, 34.0536), (18.0, 139.9080, 34.0536), (25.0, 139.9158, 34.0485), (40.0, 139.9158, 34.0485)],
        "T-07" => &[(0.0, 139.9015, 34.0513), (8.0, 139.9015, 34.0513), (16.0, 139.9225, 34.0560), (28.0, 139.9225, 34.0560), (36.0, 139.9015, 34.0513), (40.0, 139.9015, 34.0513)],
        _ => &[(0.0, 139.9125, 34.0563), (10.0, 139.9125, 34.0563), (16.0, 139.9160, 34.0484), (30.0, 139.9160, 34.0484), (38.0, 139.9125, 34.0563), (40.0, 139.9125, 34.0563)],
    }
}

/// -1〜1 の決まった揺れ（合成）
fn noise(i: i64, k: u64) -> f64 {
    let x = (i as u64).wrapping_mul(0x9E37_79B9_7F4A_7C15) ^ k.wrapping_mul(0xBF58_476D_1CE4_E5B9);
    let x = (x ^ (x >> 31)).wrapping_mul(0x94D0_49BB_1331_11EB);
    ((x >> 11) as f64 / (1u64 << 53) as f64) * 2.0 - 1.0
}

/// 端末の時刻 sec 秒の位置（[経度, 緯度]）：GPS の揺れ ±3 m、T-03 の駐車中は東西に ±12 m
fn position(device: &str, sec: i64) -> (f64, f64) {
    let r = route(device);
    let m = sec as f64 / 60.0;
    let i = r.iter().rposition(|p| p.0 <= m).unwrap_or(0).min(r.len() - 2);
    let (a, b) = (r[i], r[i + 1]);
    let t = ((m - a.0) / (b.0 - a.0)).clamp(0.0, 1.0);
    let (lng, lat) = (a.1 + (b.1 - a.1) * t, a.2 + (b.2 - a.2) * t);
    let mx = 111_320.0 * lat.to_radians().cos();
    let k = device.bytes().map(u64::from).sum::<u64>();
    let (mut dx, dy) = (noise(sec, k) * 3.0, noise(sec, k + 7) * 3.0);
    if device == "T-03" && (12 * 60..22 * 60).contains(&sec) {
        dx = [-9.0, 7.0, -4.0, 11.0, -12.0, 6.0][(sec / STEP_S % 6) as usize];
    }
    (lng + dx / mx, lat + dy / 111_320.0)
}

fn ping(device: &str, sec: i64) -> Value {
    let (lng, lat) = position(device, sec);
    json!({ "device": device, "ts": T0 + sec * 1000, "lat": (lat * 1e6).round() / 1e6, "lng": (lng * 1e6).round() / 1e6 })
}

/// HTTP POST /api/pings（まとめて）
async fn post(pings: Vec<Value>) -> std::io::Result<String> {
    let body = Value::Array(pings).to_string();
    let mut s = TcpStream::connect("127.0.0.1:4744").await?;
    let req = format!("POST /api/pings HTTP/1.1\r\nHost: localhost:4744\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len());
    s.write_all(req.as_bytes()).await?;
    let mut res = String::new();
    s.read_to_string(&mut res).await?;
    Ok(res.lines().next().unwrap_or("").to_string())
}

fn hm(sec: i64) -> String {
    format!("20:{:02}", sec / 60)
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let (mut ws, _) = connect_async("ws://127.0.0.1:4744/ws/ingest").await?;
    println!("sim: 車両 8 台（WebSocket 6 台・HTTP 2 台）、端末の時刻 20:00〜20:40 を {SPEED} 倍の速さで送ります");
    let mut held: HashMap<&str, Vec<Value>> = HashMap::new();
    let (mut by_ws, mut by_http) = (0, 0);
    for sec in (0..=END_S).step_by(STEP_S as usize) {
        for dev in LIVE {
            if dev == "T-05" && (10 * 60..18 * 60).contains(&sec) {
                held.entry(dev).or_default().push(ping(dev, sec)); // 圏外：端末にためる
                continue;
            }
            ws.send(Message::Text(ping(dev, sec).to_string().into())).await?;
            by_ws += 1;
            if dev == "T-05" && sec == 18 * 60 {
                // 電波が戻った：今の位置を送ってから、ためていた位置を新しい順にまとめて送る
                tokio::time::sleep(Duration::from_millis(300)).await;
                let mut old = held.remove(dev).unwrap_or_default();
                old.reverse();
                println!("{} T-05：電波が戻った。ためていた {} 件（20:10〜20:17）をまとめて送る", hm(sec), old.len());
                by_http += old.len();
                post(old).await?;
            }
        }
        for dev in BATCHED {
            held.entry(dev).or_default().push(ping(dev, sec));
        }
        if sec > 0 && sec % 120 == 0 {
            for dev in BATCHED {
                let pings = held.remove(dev).unwrap_or_default();
                by_http += pings.len();
                post(pings).await?;
            }
        }
        if sec % 600 == 0 {
            println!("{} 送信：WebSocket {by_ws} 件・HTTP {by_http} 件", hm(sec));
        }
        tokio::time::sleep(Duration::from_millis(1000 * STEP_S as u64 / SPEED)).await;
    }
    ws.close(None).await?;
    println!("sim: 終わり（WebSocket {by_ws} 件・HTTP {by_http} 件）");
    Ok(())
}
