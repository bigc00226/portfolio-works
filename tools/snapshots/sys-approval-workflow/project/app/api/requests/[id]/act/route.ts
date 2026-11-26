import { transaction } from '@/lib/db';
import { audit, notify } from '@/lib/audit';
import { now } from '@/lib/clock';
import { loadRequest, type Status } from '@/lib/requests';
import { currentUser } from '@/lib/session';

const ACTIONS = ['approve', 'return', 'reject'] as const;
type Action = (typeof ACTIONS)[number];

/** 承認・差し戻し・却下（POST /api/requests/:id/act）：いまの段の承認者だけ */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) return Response.json({ error: 'ログインしていません' }, { status: 401 });
  const { action, comment = '' } = (await req.json()) as { action: Action; comment?: string };
  if (!ACTIONS.includes(action)) return Response.json({ error: '操作が正しくありません' }, { status: 400 });

  const r = await loadRequest(Number(id));
  if (!r) return Response.json({ error: '申請が見つかりません' }, { status: 404 });
  if (r.status !== 'in_progress') return Response.json({ error: 'この申請は処理が終わっています' }, { status: 409 });
  const step = r.steps[r.current_step - 1];
  const me = step.approvers.find((a) => a.user_id === user.id);
  if (!me) return Response.json({ error: 'いまの段の承認者ではありません' }, { status: 403 });
  if (step.actions.some((a) => a.user_id === user.id)) return Response.json({ error: 'この段はすでに処理しています' }, { status: 409 });

  const next = await transaction(async (tx) => {
    // 読んだ後にほかの人が先に処理していたら、何もしないで 409（楽観的ロック）
    const v = await tx.query('UPDATE requests SET version = version + 1 WHERE id = $1 AND version = $2', [r.id, r.version]);
    if (v.rowCount === 0) return null;
    await tx.query(
      'INSERT INTO actions (request_id, step_no, user_id, deputy_for, action, comment, acted_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [r.id, step.no, user.id, me.deputy_for, action, comment, now()],
    );
    await audit(tx, r.id, user.id, action, { step: step.no, label: step.label, deputyFor: me.deputy_for, comment });
    // 段が終わるか：差し戻し・却下と「誰か一人」の段はすぐ、合議は全員がそろったとき
    const approvals = step.actions.filter((a) => a.action === 'approve').length + 1;
    const done = action !== 'approve' || step.kind === 'one' || approvals === step.approvers.length;
    if (!done) return { current_step: r.current_step, status: r.status };
    // 承認は次の段へ（最後の段が終われば決裁）、差し戻し・却下はそこで止まる
    const { rows } = await tx.query<{ current_step: number; status: Status }>(
      `UPDATE requests
          SET current_step = current_step + CASE WHEN $2::text = 'approve' THEN 1 ELSE 0 END,
              status = CASE WHEN $2::text = 'return' THEN 'returned'
                            WHEN $2::text = 'reject' THEN 'rejected'
                            WHEN current_step >= step_count THEN 'approved'
                            ELSE 'in_progress' END
        WHERE id = $1
    RETURNING current_step, status`,
      [r.id, action],
    );
    await notify(tx, r, rows[0]);
    return rows[0];
  });
  if (next === null) return Response.json({ error: 'ほかの承認者が先に処理しました。画面を更新してください' }, { status: 409 });
  return Response.json({ id: r.id, no: r.no, ...next });
}
