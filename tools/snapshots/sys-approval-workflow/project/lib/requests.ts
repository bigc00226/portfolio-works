import { db, transaction } from './db.ts';
import { makeOrg, type Absence, type User } from './org.ts';
import { buildRoute, type Category } from './route.ts';
import { now, today } from './clock.ts';
import { audit, notify } from './audit.ts';

export type Status = 'in_progress' | 'approved' | 'returned' | 'rejected';
export const STATUS: Record<Status, string> = { in_progress: '承認中', approved: '決裁済み', returned: '差し戻し', rejected: '却下' };

/** 申請（requests の 1 行） */
export type RequestRow = {
  id: number;
  no: string;
  applicant_id: string;
  category: Category;
  title: string;
  amount: number;
  reason: string;
  status: Status;
  current_step: number;
  step_count: number;
  version: number;
  created_at: Date;
};
/** 段の承認者（代理なら、誰の代理か）と、その段の操作 */
export type StepApprover = { user_id: string; name: string; title: string; deputy_for: string | null };
export type StepAction = { user_id: string; name: string; deputy_for: string | null; action: 'approve' | 'return' | 'reject'; comment: string; acted_at: Date };
export type StepRow = { no: number; label: string; kind: 'one' | 'all'; approvers: StepApprover[]; actions: StepAction[] };

export async function loadOrg() {
  const users = (await db.query<User>('SELECT id, name, title, role, dept_id, section_id FROM users ORDER BY sort')).rows;
  const absences = (await db.query<Absence>('SELECT user_id, starts_on::text, ends_on::text, deputy_id, reason FROM absences')).rows;
  return makeOrg(users, absences);
}

/** 申請と、承認ルート（段・承認者・操作）を読む */
export async function loadRequest(id: number) {
  const r = (await db.query<RequestRow>('SELECT * FROM requests WHERE id = $1', [id])).rows[0];
  if (!r) return null;
  const steps = (await db.query<{ no: number; label: string; kind: 'one' | 'all' }>(
    'SELECT step_no AS no, label, kind FROM route_steps WHERE request_id = $1 ORDER BY step_no', [id])).rows;
  const approvers = (await db.query<StepApprover & { step_no: number }>(
    `SELECT a.step_no, a.user_id, u.name, u.title, a.deputy_for
       FROM step_approvers a JOIN users u ON u.id = a.user_id
      WHERE a.request_id = $1 ORDER BY a.step_no, a.deputy_for NULLS FIRST`, [id])).rows;
  const actions = (await db.query<StepAction & { step_no: number }>(
    `SELECT x.step_no, x.user_id, u.name, x.deputy_for, x.action, x.comment, x.acted_at
       FROM actions x JOIN users u ON u.id = x.user_id
      WHERE x.request_id = $1 ORDER BY x.acted_at, x.id`, [id])).rows;
  return {
    ...r,
    steps: steps.map((s): StepRow => ({
      ...s,
      approvers: approvers.filter((a) => a.step_no === s.no),
      actions: actions.filter((a) => a.step_no === s.no),
    })),
  };
}

/** 新しい申請：承認ルートを組み立てて、申請・ルート・監査ログ・通知を 1 つのトランザクションで登録 */
export async function createRequest(applicant: User, input: { category: Category; title: string; amount: number; reason: string }) {
  const steps = buildRoute({ applicantId: applicant.id, category: input.category, amount: input.amount, date: today() }, await loadOrg());
  return transaction(async (tx) => {
    const id = (await tx.query<{ id: number }>("SELECT nextval('requests_id_seq')::int AS id")).rows[0].id;
    const no = `R-${today().slice(0, 4)}-${String(id).padStart(4, '0')}`;
    await tx.query(
      `INSERT INTO requests (id, no, applicant_id, category, title, amount, reason, step_count, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [id, no, applicant.id, input.category, input.title, input.amount, input.reason, steps.length, now()],
    );
    for (const s of steps) {
      await tx.query('INSERT INTO route_steps (request_id, step_no, label, kind) VALUES ($1, $2, $3, $4)', [id, s.no, s.label, s.kind]);
      for (const a of s.approvers) {
        await tx.query('INSERT INTO step_approvers (request_id, step_no, user_id, deputy_for) VALUES ($1, $2, $3, $4)', [id, s.no, a.user.id, a.deputyFor?.id ?? null]);
      }
    }
    await audit(tx, id, applicant.id, 'submit', { route: steps.map((s) => s.label) });
    await notify(tx, { id, no, applicant_id: applicant.id }, { current_step: 1, status: 'in_progress' });
    return { id, no, steps };
  });
}

/** 承認待ち：いまの段の承認者で、まだ処理していない申請（代理なら、誰の代理か） */
export async function inbox(userId: string) {
  return (await db.query<{ id: number; no: string; title: string; category: Category; amount: number; created_at: Date; applicant: string; label: string; deputy_for: string | null }>(
    `SELECT r.id, r.no, r.title, r.category, r.amount, r.created_at, u.name AS applicant, s.label, p.name AS deputy_for
       FROM requests r
       JOIN users u ON u.id = r.applicant_id
       JOIN route_steps s ON s.request_id = r.id AND s.step_no = r.current_step
       JOIN step_approvers a ON a.request_id = r.id AND a.step_no = r.current_step AND a.user_id = $1
       LEFT JOIN users p ON p.id = a.deputy_for
      WHERE r.status = 'in_progress'
        AND NOT EXISTS (SELECT 1 FROM actions x WHERE x.request_id = r.id AND x.step_no = r.current_step AND x.user_id = $1)
      ORDER BY r.created_at, r.id`, [userId])).rows;
}

/** 自分の申請（新しい順） */
export async function myRequests(userId: string) {
  return (await db.query<{ id: number; no: string; title: string; amount: number; status: Status; created_at: Date; label: string | null }>(
    `SELECT r.id, r.no, r.title, r.amount, r.status, r.created_at, s.label
       FROM requests r LEFT JOIN route_steps s ON s.request_id = r.id AND s.step_no = r.current_step
      WHERE r.applicant_id = $1 ORDER BY r.created_at DESC, r.id DESC`, [userId])).rows;
}

/** 監査ログ（起きた順） */
export async function historyOf(requestId: number) {
  return (await db.query<{ id: string; at: Date; actor: string; title: string; event: string; comment: string | null; deputy: string | null }>(
    `SELECT l.id, l.at, u.name AS actor, u.title, l.event, l.detail->>'comment' AS comment, p.name AS deputy
       FROM audit_log l JOIN users u ON u.id = l.actor_id LEFT JOIN users p ON p.id = l.detail->>'deputyFor'
      WHERE l.request_id = $1 ORDER BY l.at, l.id`, [requestId])).rows;
}
