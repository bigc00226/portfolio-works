/*
 * The branding the owner sets in /admin/settings (lib/brand.ts): the uploaded avatar and the watermark's corner.
 * Kept in the meta table of the analytics database, so it works the same on a server (a file) and on Vercel (Turso):
 *   brand_avatar     JSON { mime, data (base64) } of the uploaded picture (none: the shipped public/site/avatar.webp)
 *   brand_avatar_v   when it last changed (ms) — the version the pages put in the picture's URL to skip old copies
 *   brand_watermark  'tl' | 'tr'
 */
import 'server-only';
import { getMeta, run, setMeta } from './db';
import { AVATAR_MAX_BYTES, AVATAR_TYPES, DEFAULT_WATERMARK, isWatermarkPos, type BrandConfig, type WatermarkPos } from '@/lib/brand';

const K_IMG = 'brand_avatar', K_V = 'brand_avatar_v', K_POS = 'brand_watermark';

export async function getAvatar(): Promise<{ mime: string; bytes: Buffer; v: string } | null> {
  const raw = await getMeta(K_IMG);
  if (!raw) return null;
  try {
    const { mime, data } = JSON.parse(raw) as { mime: string; data: string };
    if (!AVATAR_TYPES.includes(mime as (typeof AVATAR_TYPES)[number]) || !data) return null;
    return { mime, bytes: Buffer.from(data, 'base64'), v: (await getMeta(K_V)) ?? '0' };
  } catch {
    return null;
  }
}

/** only the version (cheap: the admin's sidebar reads it on every page, without the picture's bytes) */
export async function getAvatarVersion(): Promise<string> {
  try {
    return (await getMeta(K_V)) ?? '0';
  } catch {
    return '0';
  }
}

export async function getBrand(): Promise<BrandConfig> {
  const [img, v, pos] = await Promise.all([getMeta(K_IMG), getMeta(K_V), getMeta(K_POS)]);
  return { v: v ?? '0', pos: isWatermarkPos(pos) ? pos : DEFAULT_WATERMARK, custom: !!img };
}

/** the type of a picture from its first bytes (the browser's word for it is not trusted) */
export function sniffImage(b: Uint8Array): (typeof AVATAR_TYPES)[number] | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 12 && String.fromCharCode(...b.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...b.subarray(8, 12)) === 'WEBP') return 'image/webp';
  if (b.length > 6 && String.fromCharCode(...b.subarray(0, 4)) === 'GIF8') return 'image/gif';
  return null;
}

export async function setAvatar(bytes: Uint8Array): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!bytes.length) return { ok: false, error: '画像を選んでください。' };
  if (bytes.length > AVATAR_MAX_BYTES) return { ok: false, error: `画像が大きすぎます（${Math.round(AVATAR_MAX_BYTES / 1024)} KB まで）。` };
  const mime = sniffImage(bytes);
  if (!mime) return { ok: false, error: 'PNG・JPEG・WebP・GIF の画像を選んでください。' };
  await setMeta(K_IMG, JSON.stringify({ mime, data: Buffer.from(bytes).toString('base64') }));
  await setMeta(K_V, String(Date.now()));
  return { ok: true };
}

/** back to the picture shipped with the site */
export async function resetAvatar() {
  await run('DELETE FROM meta WHERE key = ?', K_IMG);
  await setMeta(K_V, String(Date.now()));
}

export async function setWatermark(pos: WatermarkPos) {
  await setMeta(K_POS, pos);
}
