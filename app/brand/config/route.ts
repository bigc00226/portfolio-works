/* GET /brand/config — { v, pos, custom }: the avatar's version and the corner of the video its watermark sits in
   (set in /admin/settings; lib/brand.ts). Read by the player, whose page is static. */
import { getBrand } from '@/lib/server/brand';
import { DEFAULT_WATERMARK, type BrandConfig } from '@/lib/brand';

export const dynamic = 'force-dynamic';

export async function GET() {
  let body: BrandConfig = { v: '0', pos: DEFAULT_WATERMARK, custom: false };
  try {
    body = await getBrand();
  } catch (e) {
    console.error('[brand] config', e);
  }
  return Response.json(body, { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=3600' } });
}
