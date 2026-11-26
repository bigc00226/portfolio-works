import { currentUser } from '@/lib/session';
import { loadOrg } from '@/lib/requests';
import { buildRoute, type Category } from '@/lib/route';
import { today } from '@/lib/clock';

/** 申請する前の承認ルートの確認（入力中のフォームから） */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: 'ログインしていません' }, { status: 401 });
  const b = (await req.json()) as { category: Category; amount: number };
  const amount = Math.max(0, Math.floor(Number(b.amount) || 0));
  const steps = buildRoute({ applicantId: user.id, category: b.category, amount, date: today() }, await loadOrg());
  return Response.json(steps.map((s) => ({
    no: s.no,
    label: s.label,
    kind: s.kind,
    approvers: s.approvers.map((a) => ({ id: a.user.id, name: a.user.name, title: a.user.title, deputyFor: a.deputyFor?.name ?? null, me: a.user.id === user.id })),
  })));
}
