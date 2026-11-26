import { db } from '@/lib/db';
import { freeStarts } from '@/lib/schedule';

/** 空き枠：/api/availability?date=2026-11-05&menu=color&stylist=misaki */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const date = p.get('date') ?? '', menuId = p.get('menu') ?? '', stylistId = p.get('stylist') ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ error: '日付が正しくありません' }, { status: 400 });
  const menu = (await db.query<{ minutes: number }>('SELECT minutes FROM menus WHERE id = $1', [menuId])).rows[0];
  if (!menu) return Response.json({ error: 'メニューが見つかりません' }, { status: 400 });
  return Response.json({ date, stylistId, menuId, starts: await freeStarts(stylistId, date, menu.minutes) });
}
