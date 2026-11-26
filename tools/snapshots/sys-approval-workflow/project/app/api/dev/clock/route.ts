import { now, setClock } from '@/lib/clock';

/** 開発用：アプリの時計を合わせる（デモ・録画の日時をそろえる） */
export async function POST(req: Request) {
  if (process.env.NODE_ENV !== 'development') return new Response('Not Found', { status: 404 });
  const { at } = (await req.json()) as { at: string };
  setClock(at);
  return Response.json({ now: now().toISOString() });
}
