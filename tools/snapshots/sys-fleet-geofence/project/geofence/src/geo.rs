//! 経度・緯度の幾何（座標は GeoJSON と同じ [経度, 緯度] の順）

/// 経度・緯度（GeoJSON の座標と同じ順：[経度, 緯度]）
pub type LngLat = [f64; 2];

/// ジオフェンス：敷地の多角形
#[derive(Clone, Debug)]
pub struct Fence {
    pub id: u32,
    pub name: String,
    /// 外周（最初と最後は同じ点）
    pub ring: Vec<LngLat>,
}

/// 点が多角形の中にあるか（レイキャスティング：点から右へ伸ばした線が辺と交わる回数が奇数なら中）
pub fn contains(ring: &[LngLat], p: LngLat) -> bool {
    let mut inside = false;
    for w in ring.windows(2) {
        let ([x1, y1], [x2, y2]) = (w[0], w[1]);
        if (y1 > p[1]) != (y2 > p[1]) && p[0] < (x2 - x1) * (p[1] - y1) / (y2 - y1) + x1 {
            inside = !inside;
        }
    }
    inside
}

/// 点から多角形の辺までの距離（メートル。狭い範囲なので、経度を cos(緯度) で縮めた平面で近似）
pub fn distance_to_edge_m(ring: &[LngLat], p: LngLat) -> f64 {
    const M_PER_DEG: f64 = 111_320.0;
    let k = p[1].to_radians().cos();
    let xy = |q: LngLat| ((q[0] - p[0]) * k * M_PER_DEG, (q[1] - p[1]) * M_PER_DEG);
    ring.windows(2)
        .map(|w| {
            let ((ax, ay), (bx, by)) = (xy(w[0]), xy(w[1]));
            let (dx, dy) = (bx - ax, by - ay);
            let len2 = dx * dx + dy * dy;
            let t = if len2 == 0.0 { 0.0 } else { (-(ax * dx + ay * dy) / len2).clamp(0.0, 1.0) };
            (ax + t * dx).hypot(ay + t * dy)
        })
        .fold(f64::INFINITY, f64::min)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// L 字の敷地（凹んだ多角形）
    const L: [LngLat; 7] = [[0.0, 0.0], [2.0, 0.0], [2.0, 1.0], [1.0, 1.0], [1.0, 2.0], [0.0, 2.0], [0.0, 0.0]];

    #[test]
    fn 凹んだ多角形の内と外() {
        assert!(contains(&L, [0.5, 1.5]));
        assert!(contains(&L, [1.5, 0.5]));
        assert!(!contains(&L, [1.5, 1.5])); // へこみ
    }

    #[test]
    fn 辺までの距離() {
        let sq = [[139.0, 34.0], [139.001, 34.0], [139.001, 34.001], [139.0, 34.001], [139.0, 34.0]];
        let d = distance_to_edge_m(&sq, [139.0015, 34.0005]); // 東の辺から経度 0.0005 度
        assert!((d - 46.1).abs() < 0.5, "{d}");
    }
}
