import { signQr, verifyQr } from './qr.ts';

const now = new Date('2026-11-07T11:00:00+09:00');
const later = (min: number) => new Date(now.getTime() + min * 60_000);

describe('QR コード（署名・期限つき）', () => {
  it('期限内の本物 → そのスポット', () => {
    expect(verifyQr(signQr(3, later(10)), now)).toEqual({ ok: true, spotId: 3 });
  });
  it('期限切れ → 押せない', () => {
    expect(verifyQr(signQr(3, later(-1)), now)).toEqual({ ok: false, reason: 'expired' });
  });
  it('スポットを書き換えた QR → 署名が合わない', () => {
    const [, sig] = signQr(3, later(10)).split('.');
    const forged = Buffer.from(JSON.stringify({ s: 8, exp: later(10).toISOString() })).toString('base64url');
    expect(verifyQr(`${forged}.${sig}`, now)).toEqual({ ok: false, reason: 'bad-signature' });
  });
});
