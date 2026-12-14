/* GET /brand/avatar — the channel's avatar (lib/brand.ts): the picture uploaded in /admin/settings, else a redirect
   to the one shipped with the site. Browsers keep it a minute, then check again in the background (a new upload shows
   on the next page load after that). The player asks with ?v=<version>, so its watermark is always the current one. */
import { getAvatar } from '@/lib/server/brand';
import { AVATAR_DEFAULT } from '@/lib/brand';

export const dynamic = 'force-dynamic';

const CACHE = 'public, max-age=60, stale-while-revalidate=3600';

export async function GET(req: Request) {
  try {
    const a = await getAvatar();
    if (a) {
      const etag = `"av-${a.v}"`;
      if (req.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers: { ETag: etag, 'Cache-Control': CACHE } });
      return new Response(new Uint8Array(a.bytes), { headers: { 'Content-Type': a.mime, 'Content-Length': String(a.bytes.length), ETag: etag, 'Cache-Control': CACHE } });
    }
  } catch (e) {
    console.error('[brand] avatar', e); // the database is not reachable: show the shipped picture
  }
  return new Response(null, { status: 307, headers: { Location: AVATAR_DEFAULT, 'Cache-Control': CACHE } });
}
