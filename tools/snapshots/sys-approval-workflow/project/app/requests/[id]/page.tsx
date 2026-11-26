import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Header } from '../../Header';
import { ActionPanel } from './ActionPanel';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/session';
import { historyOf, loadRequest, STATUS } from '@/lib/requests';
import { CATEGORY } from '@/lib/route';
import { when, yen } from '@/lib/format';

export const metadata: Metadata = { title: '申請 | RINGI DEMO' };
export const dynamic = 'force-dynamic';

const ACT = { approve: '承認', return: '差し戻し', reject: '却下' } as const;
const EVENT: Record<string, string> = { submit: '申請', ...ACT };

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  const r = await loadRequest(Number(id));
  if (!r) notFound();
  const applicant = (await db.query<{ name: string; title: string }>('SELECT name, title FROM users WHERE id = $1', [r.applicant_id])).rows[0];
  const history = await historyOf(r.id);
  const step = r.status === 'in_progress' ? r.steps[r.current_step - 1] : null;
  const canAct = !!(user && step && step.approvers.some((a) => a.user_id === user.id) && !step.actions.some((a) => a.user_id === user.id));
  const stateOf = (no: number) =>
    r.status === 'approved' || no < r.current_step ? 'done' : no > r.current_step ? 'next' : r.status === 'in_progress' ? 'now' : 'stop';

  return (
    <>
      <Header user={user} back={`/requests/${r.id}`} />
      <main className="pg">
        <section className="card rq-head">
          <div className="rq-top"><span className="rq-no">{r.no}</span><span className={`st st-${r.status}`}>{STATUS[r.status]}</span></div>
          <h1>{r.title}</h1>
          <dl className="rq-info">
            <div><dt>種類</dt><dd>{CATEGORY[r.category]}</dd></div>
            <div><dt>金額</dt><dd className="num">{yen(r.amount)}</dd></div>
            <div><dt>申請者</dt><dd>{applicant.name}（{applicant.title}）</dd></div>
            <div><dt>申請日時</dt><dd>{when(r.created_at)}</dd></div>
          </dl>
          {r.reason && <p className="rq-reason">{r.reason}</p>}
        </section>
        <div className="rq-cols">
          <section className="card">
            <h2>承認ルート</h2>
            <ol className="rt">
              {r.steps.map((s) => {
                const state = stateOf(s.no);
                return (
                  <li key={s.no} className={`rt-${state}`} data-step={s.no}>
                    <span className="rt-no">{state === 'done' ? '✓' : s.no}</span>
                    <div>
                      <b>{s.label}</b>
                      {state === 'now' && <span className="tag now">承認待ち</span>}
                      {s.kind === 'all' && s.approvers.length > 1 && <span className="tag">全員の承認</span>}
                      <p>
                        {s.approvers.map((a) => {
                          const act = s.actions.find((x) => x.user_id === a.user_id);
                          const of = a.deputy_for ? s.approvers.find((x) => x.user_id === a.deputy_for)?.name : null;
                          return (
                            <span key={a.user_id} className="who">
                              {a.name}（{of ? `${a.title}・${of} の代理` : a.title}）
                              {act && <em className={`act act-${act.action}`}>{ACT[act.action]} {when(act.acted_at)}</em>}
                            </span>
                          );
                        })}
                      </p>
                    </div>
                  </li>
                );
              })}
              <li className={`rt-end${r.status === 'approved' ? ' rt-done' : ''}`}><span className="rt-no">✓</span><div><b>決裁</b></div></li>
            </ol>
          </section>
          <section className="card">
            {canAct && step && <ActionPanel id={r.id} label={step.label} />}
            <h2>履歴（監査ログ）</h2>
            <ul className="hist">
              {history.map((h) => (
                <li key={h.id}>
                  <time>{when(h.at)}</time>
                  <b>{h.actor}</b><span className="hist-t">{h.title}</span>
                  {h.deputy && <span className="tag dep">{h.deputy} の代理</span>}
                  <span className={`ev ev-${h.event}`}>{EVENT[h.event] ?? h.event}</span>
                  {h.comment && <q>{h.comment}</q>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </>
  );
}
