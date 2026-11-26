import { loadRequest } from '@/lib/requests';

/** 申請と承認ルート（GET /api/requests/:id） */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = await loadRequest(Number(id));
  if (!r) return Response.json({ error: '申請が見つかりません' }, { status: 404 });
  return Response.json(r);
}
