import { db } from '@/lib/db';

/** 予約の取り消し（status を cancelled に） */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { status } = (await req.json()) as { status?: string };
  if (status !== 'cancelled') return Response.json({ error: 'status は cancelled だけ指定できます' }, { status: 400 });
  const r = await db.query('UPDATE bookings SET status = $1 WHERE id = $2', [status, Number(id)]);
  if (!r.rowCount) return Response.json({ error: '予約が見つかりません' }, { status: 404 });
  return Response.json({ id: Number(id), status });
}
