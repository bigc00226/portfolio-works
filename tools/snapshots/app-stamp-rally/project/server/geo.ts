export type Point = { lat: number; lng: number };
export type Spot = Point & { radius: number };
export type Position = Point & { accuracy: number };

/** 2 点間の距離（m）：ハーバサインの式 */
export function distance(a: Point, b: Point) {
  const R = 6_371_000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * 位置情報でスタンプを押せるか
 *   ok           誤差（accuracy）の円まで含めて、スポットの半径の中
 *   low-accuracy 誤差がスポットの半径より大きく、判定できない（QR コードを案内）
 *   too-far      スポットから遠い
 */
export function canStamp(spot: Spot, pos: Position): 'ok' | 'low-accuracy' | 'too-far' {
  const d = distance(spot, pos);
  if (pos.accuracy > spot.radius) return 'low-accuracy';
  return d + pos.accuracy <= spot.radius ? 'ok' : 'too-far';
}

/** 前のスタンプからの移動が速すぎる（時速 60 km 超）か：位置の偽装・共有の対策 */
export const MAX_KMH = 60;
export function tooFast(prev: Point & { at: Date }, next: Point & { at: Date }) {
  const km = distance(prev, next) / 1000;
  if (km < 0.2) return false; // 同じスポットのあたり
  const hours = (next.at.getTime() - prev.at.getTime()) / 3_600_000;
  return hours <= 0 || km / hours > MAX_KMH;
}
