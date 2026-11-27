import { createHmac, timingSafeEqual } from 'node:crypto';

const SECRET = process.env.QR_SECRET ?? 'dev-only-secret';
const mac = (body: string) => createHmac('sha256', SECRET).update(body).digest();

/** スポットの QR コードの中身：スポットと期限を HMAC-SHA256 で署名（掲示物・タブレットに表示） */
export function signQr(spotId: number, exp: Date) {
  const body = Buffer.from(JSON.stringify({ s: spotId, exp: exp.toISOString() })).toString('base64url');
  return `${body}.${mac(body).toString('base64url')}`;
}

export function verifyQr(token: string, now: Date): { ok: true; spotId: number } | { ok: false; reason: 'bad-signature' | 'expired' } {
  const [body = '', sig = ''] = token.split('.');
  const want = mac(body), got = Buffer.from(sig, 'base64url');
  if (got.length !== want.length || !timingSafeEqual(got, want)) return { ok: false, reason: 'bad-signature' };
  const { s, exp } = JSON.parse(Buffer.from(body, 'base64url').toString());
  if (now > new Date(exp)) return { ok: false, reason: 'expired' };
  return { ok: true, spotId: s };
}
