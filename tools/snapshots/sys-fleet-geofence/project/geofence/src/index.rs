//! R-tree（rstar）：外接矩形で候補を絞ってから、多角形の内外を確かめる

use rstar::{AABB, RTree, RTreeObject};

use crate::geo::{self, Fence, LngLat};

/// R-tree に入れるもの：ジオフェンスの番号と外接矩形
struct Entry {
    idx: usize,
    bbox: AABB<LngLat>,
}

impl RTreeObject for Entry {
    type Envelope = AABB<LngLat>;
    fn envelope(&self) -> Self::Envelope {
        self.bbox
    }
}

/// ジオフェンスの索引
pub struct FenceIndex {
    fences: Vec<Fence>,
    tree: RTree<Entry>,
}

impl FenceIndex {
    pub fn new(fences: Vec<Fence>) -> Self {
        let entries = fences.iter().enumerate().map(|(idx, f)| Entry { idx, bbox: AABB::from_points(f.ring.iter()) }).collect();
        Self { fences, tree: RTree::bulk_load(entries) }
    }

    pub fn fences(&self) -> &[Fence] {
        &self.fences
    }

    pub fn get(&self, id: u32) -> Option<&Fence> {
        self.fences.iter().find(|f| f.id == id)
    }

    /// 点を含むジオフェンス（外接矩形に点が入る候補だけを確かめる）
    pub fn containing(&self, p: LngLat) -> Vec<&Fence> {
        self.tree
            .locate_in_envelope_intersecting(&AABB::from_point(p))
            .map(|e| &self.fences[e.idx])
            .filter(|f| geo::contains(&f.ring, p))
            .collect()
    }

    /// 比べるため：全部のジオフェンスを順に確かめる
    pub fn containing_linear(&self, p: LngLat) -> Vec<&Fence> {
        self.fences.iter().filter(|f| geo::contains(&f.ring, p)).collect()
    }
}
