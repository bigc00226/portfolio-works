use geofence::{EventKind, Fence, FenceIndex, Ping, Tracker};

/// 2026-11-12 20:00（日本時間）
const T0: i64 = 1_794_481_200_000;

/// 敷地：経度 139.9000〜139.9020、緯度 34.0500〜34.0515 の四角（約 185 m × 167 m）
fn tracker() -> Tracker {
    let ring = vec![[139.9000, 34.0500], [139.9020, 34.0500], [139.9020, 34.0515], [139.9000, 34.0515], [139.9000, 34.0500]];
    Tracker::new(FenceIndex::new(vec![Fence { id: 1, name: "現場 A".into(), ring }]))
}

fn ping(device: &str, sec: i64, lat: f64, lng: f64) -> Ping {
    Ping { device: device.into(), ts: T0 + sec * 1000, lat, lng }
}

#[test]
fn 敷地の中の位置で入場する() {
    let mut t = tracker();
    let ev = t.on_ping(&ping("T-01", 0, 34.0507, 139.9010));
    let got: Vec<(u32, EventKind)> = ev.iter().map(|e| (e.fence, e.kind)).collect();
    assert_eq!(got, vec![(1, EventKind::Enter)]);
}

#[test]
fn 境界での揺れで入退場をくり返さない() {
    // 敷地の東の境界（経度 139.9020）の近くに止まった車。GPS の揺れ（東西に ±12 m）で境界をまたぐ（合成したデータ）
    let mut t = tracker();
    let mut ev = t.on_ping(&ping("T-03", 0, 34.0507, 139.9015));
    let m_per_deg = 111_320.0 * 34.0507_f64.to_radians().cos();
    for i in 1..=30 {
        let jitter = [-9.0, 7.0, -4.0, 11.0, -12.0, 6.0][i % 6];
        ev.extend(t.on_ping(&ping("T-03", i as i64 * 10, 34.0507, 139.9020 + jitter / m_per_deg)));
    }
    ev.extend(t.on_ping(&ping("T-03", 310, 34.0507, 139.9030))); // 走り去る（境界から約 92 m）
    let enter = ev.iter().filter(|e| e.kind == EventKind::Enter).count();
    let exit = ev.iter().filter(|e| e.kind == EventKind::Exit).count();
    assert_eq!((enter, exit), (1, 1), "入場 {enter} 回・退場 {exit} 回（1 回ずつのはず）");
}

#[test]
fn 遅れて届いた位置で滞在時間がマイナスにならない() {
    let mut t = tracker();
    // 電波が戻って最初に届いた位置（20:18）は、もう敷地の中
    let mut ev = t.on_ping(&ping("T-05", 18 * 60, 34.0507, 139.9010));
    // そのあと、圏外のあいだ（20:10〜20:17）に端末にためていた位置が、新しい順にまとめて届く（敷地へ向かう途中）
    let batch = (10..=17).rev().map(|m| ping("T-05", m * 60, 34.0507, 139.8990 + (m - 10) as f64 * 0.0001)).collect();
    ev.extend(t.on_batch(batch));
    ev.extend(t.on_ping(&ping("T-05", 40 * 60, 34.0507, 139.9040))); // 20:40 に出る
    let dwell: Vec<i64> = ev.iter().filter_map(|e| e.dwell_ms).map(|d| d / 60_000).collect();
    assert_eq!(dwell, vec![22], "滞在時間 {dwell:?} 分（20:18〜20:40 の 22 分のはず）");
}
