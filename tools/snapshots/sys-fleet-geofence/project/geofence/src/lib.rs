//! ジオフェンス（敷地の多角形）の判定と、車両ごとの入場・退場・滞在時間
pub mod geo;
pub mod index;
pub mod tracker;

pub use geo::{Fence, LngLat};
pub use index::FenceIndex;
pub use tracker::{Event, EventKind, Ping, Tracker};
