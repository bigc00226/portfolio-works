import { canStamp, tooFast } from './geo.ts';

const spot = { lat: 30.0, lng: 140.0, radius: 60 };
/** スポットから北へ m メートル */
const north = (m: number) => ({ lat: 30.0 + m / 111_195, lng: 140.0 });

describe('canStamp（位置情報でスタンプ）', () => {
  it('20 m 先・誤差 10 m → 押せる', () => {
    expect(canStamp(spot, { ...north(20), accuracy: 10 })).toBe('ok');
  });
  it('150 m 先 → 遠い', () => {
    expect(canStamp(spot, { ...north(150), accuracy: 8 })).toBe('too-far');
  });
  it('誤差 1,200 m（屋内・Wi-Fi の位置）→ 判定できない（QR を案内）', () => {
    expect(canStamp(spot, { ...north(30), accuracy: 1200 })).toBe('low-accuracy');
  });
  it('45 m 先・誤差 40 m → 誤差の円が半径の外に出るので押せない', () => {
    expect(canStamp(spot, { ...north(45), accuracy: 40 })).toBe('too-far');
  });
});

describe('tooFast（移動の速さ）', () => {
  const a = { lat: 30.0, lng: 140.0, at: new Date('2026-11-07T10:00:00+09:00') };
  const b = { lat: 30.0124, lng: 140.0196 }; // 湯の山展望台：約 2.3 km
  it('2.3 km を 1 分 → 速すぎる', () => {
    expect(tooFast(a, { ...b, at: new Date('2026-11-07T10:01:00+09:00') })).toBe(true);
  });
  it('2.3 km を 40 分 → 歩ける', () => {
    expect(tooFast(a, { ...b, at: new Date('2026-11-07T10:40:00+09:00') })).toBe(false);
  });
});
