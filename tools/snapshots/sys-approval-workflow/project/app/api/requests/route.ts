import { currentUser } from '@/lib/session';
import { createRequest } from '@/lib/requests';
import { parseNewRequest } from '@/lib/validate';

/** 新しい申請（POST /api/requests） */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: 'ログインしていません' }, { status: 401 });
  const input = parseNewRequest(await req.json());
  if ('error' in input) return Response.json(input, { status: 400 });
  const { id, no, steps } = await createRequest(user, input);
  return Response.json({ id, no, route: steps.map((s) => s.label) }, { status: 201 });
}
