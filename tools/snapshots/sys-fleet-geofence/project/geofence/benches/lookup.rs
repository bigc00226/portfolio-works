//! ベンチマーク：R-tree で候補を絞る場合と、全部のジオフェンスを順に確かめる場合
//! （格子状に並べた合成の敷地 2,000 か所に、10 万点の位置）
use std::hint::black_box;
use std::time::Instant;

use geofence::{Fence, FenceIndex};

fn main() {
    let fences = (0..2000u32)
        .map(|i| {
            let (x, y) = (139.80 + (i % 50) as f64 * 0.004, 34.00 + (i / 50) as f64 * 0.004);
            Fence { id: i, name: format!("site-{i}"), ring: vec![[x, y], [x + 0.002, y], [x + 0.002, y + 0.002], [x, y + 0.002], [x, y]] }
        })
        .collect();
    let index = FenceIndex::new(fences);
    let points: Vec<[f64; 2]> = (0..100_000)
        .map(|i| {
            let f = i as f64;
            [139.80 + (f * 0.618_034) % 1.0 * 0.2, 34.00 + (f * 0.414_214) % 1.0 * 0.16]
        })
        .collect();
    println!("敷地 {} か所・位置 {} 点", index.fences().len(), points.len());
    for (name, linear) in [("R-tree", false), ("全件を順に", true)] {
        let t = Instant::now();
        let mut hits = 0;
        for p in &points {
            hits += if linear { index.containing_linear(*p).len() } else { index.containing(*p).len() };
        }
        let el = t.elapsed();
        println!("{name:<8} 1 点あたり {:>8.3} µs（合計 {:>7.1} ms・中にあった点 {hits}）", el.as_secs_f64() * 1e6 / points.len() as f64, el.as_secs_f64() * 1e3);
        black_box(hits);
    }
}
