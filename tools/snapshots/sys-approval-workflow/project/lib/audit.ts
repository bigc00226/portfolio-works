import type pg from 'pg';
import { now } from './clock.ts';

type Tx = pg.PoolClient;
const KIND = { in_progress: '承認依頼', approved: '決裁', returned: '差し戻し', rejected: '却下' } as const;
type To = { id: string; name: string; title: string; deputy: boolean };

/** 監査ログ（追記だけ）：誰が・いつ・何をしたか */
export async function audit(tx: Tx, requestId: number, actorId: string, event: string, detail: object) {
  await tx.query('INSERT INTO audit_log (request_id, actor_id, event, detail, at) VALUES ($1, $2, $3, $4, $5)', [
    requestId, actorId, event, JSON.stringify(detail), now(),
  ]);
}

/**
 * 通知：承認中なら次の段の承認者に承認依頼、決裁・差し戻し・却下は申請者に。
 * 送るのは別の仕組み（メール・Teams）で、開発環境では送らずに notifications に記録してログに出すだけ
 */
export async function notify(tx: Tx, r: { id: number; no: string; applicant_id: string }, state: { current_step: number; status: keyof typeof KIND }) {
  const to = state.status === 'in_progress'
    ? (await tx.query<To>(
        `SELECT u.id, u.name, u.title, a.deputy_for IS NOT NULL AS deputy
           FROM step_approvers a JOIN users u ON u.id = a.user_id
          WHERE a.request_id = $1 AND a.step_no = $2 ORDER BY a.deputy_for NULLS FIRST`, [r.id, state.current_step])).rows
    : (await tx.query<To>('SELECT id, name, title, false AS deputy FROM users WHERE id = $1', [r.applicant_id])).rows;
  for (const u of to) {
    await tx.query('INSERT INTO notifications (request_id, to_user, kind, created_at) VALUES ($1, $2, $3, $4)', [r.id, u.id, KIND[state.status], now()]);
  }
  console.log(`[notify] ${KIND[state.status]} ${r.no} → ${to.map((u) => `${u.name}（${u.deputy ? '代理' : u.title}）`).join('・')}`);
}
