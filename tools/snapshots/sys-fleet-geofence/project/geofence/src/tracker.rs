//! 車両ごとの入場・退場と滞在時間

use std::collections::HashMap;

use crate::geo::{self, LngLat};
use crate::index::FenceIndex;

/// 端末から届いた位置
#[derive(Clone, Debug)]
pub struct Ping {
    pub device: String,
    /// 端末の時刻（UNIX ミリ秒）
    pub ts: i64,
    /// 緯度
    pub lat: f64,
    /// 経度
    pub lng: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum EventKind {
    Enter,
    Exit,
}

/// 入場・退場（退場のときは滞在時間つき）
#[derive(Clone, Debug, PartialEq)]
pub struct Event {
    pub device: String,
    pub fence: u32,
    pub kind: EventKind,
    pub ts: i64,
    pub dwell_ms: Option<i64>,
}

/// 敷地の外に出たと判定する距離（GPS の揺れより大きく）
pub const EXIT_MARGIN_M: f64 = 20.0;

#[derive(Default)]
struct Device {
    /// 判定に使った最後の位置の時刻
    last_ts: Option<i64>,
    /// 中にいる敷地 → 入場の時刻
    inside: HashMap<u32, i64>,
}

pub struct Tracker {
    index: FenceIndex,
    devices: HashMap<String, Device>,
}

impl Tracker {
    pub fn new(index: FenceIndex) -> Self {
        Self { index, devices: HashMap::new() }
    }

    pub fn index(&self) -> &FenceIndex {
        &self.index
    }

    /// まとめて届いた位置（HTTP）
    pub fn on_batch(&mut self, mut pings: Vec<Ping>) -> Vec<Event> {
        pings.sort_by_key(|p| p.ts); // 端末の時刻の順に
        pings.iter().flat_map(|p| self.on_ping(p)).collect()
    }

    /// 1 件の位置で、入場・退場を判定する
    pub fn on_ping(&mut self, ping: &Ping) -> Vec<Event> {
        let dev = self.devices.entry(ping.device.clone()).or_default();
        // すでに判定した時刻より古い位置（遅れて届いたもの）は記録だけ。判定には使わない
        if dev.last_ts.is_some_and(|t| ping.ts <= t) {
            return vec![];
        }
        dev.last_ts = Some(ping.ts);
        let p: LngLat = [ping.lng, ping.lat]; // GeoJSON と同じ [経度, 緯度]
        let now: Vec<u32> = self.index.containing(p).iter().map(|f| f.id).collect();
        let mut out = vec![];
        let left: Vec<u32> = dev.inside.keys().copied().filter(|id| !now.contains(id)).collect();
        for id in left {
            // 境界の近く（GPS の揺れの範囲）は、まだ中とみなす（ヒステリシス）
            let ring = &self.index.get(id).expect("fence").ring;
            if geo::distance_to_edge_m(ring, p) <= EXIT_MARGIN_M {
                continue;
            }
            let since = dev.inside.remove(&id).expect("inside");
            out.push(Event { device: ping.device.clone(), fence: id, kind: EventKind::Exit, ts: ping.ts, dwell_ms: Some(ping.ts - since) });
        }
        for id in now {
            if !dev.inside.contains_key(&id) {
                dev.inside.insert(id, ping.ts);
                out.push(Event { device: ping.device.clone(), fence: id, kind: EventKind::Enter, ts: ping.ts, dwell_ms: None });
            }
        }
        out
    }
}
