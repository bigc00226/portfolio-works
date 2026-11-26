import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '../Header';
import { currentUser } from '@/lib/session';
import { inbox, myRequests, STATUS } from '@/lib/requests';
import { CATEGORY } from '@/lib/route';
import { when, yen } from '@/lib/format';

export const metadata: Metadata = { title: '承認待ち | RINGI DEMO' };
export const dynamic = 'force-dynamic';

export default async function InboxPage() {
  const user = await currentUser();
  if (!user) {
    return (<><Header user={null} back="/inbox" /><main className="pg"><p className="empty">右上の「開発用ユーザー」で社員を選んでください。</p></main></>);
  }
  const todo = await inbox(user.id);
  const mine = await myRequests(user.id);
  return (
    <>
      <Header user={user} back="/inbox" />
      <main className="pg">
        <h1 className="pg-title">{user.name} さん<small>{user.title}</small></h1>
        <section className="card">
          <h2>承認待ち <span className="count">{todo.length}</span></h2>
          {todo.length === 0 ? <p className="empty">承認待ちの申請はありません</p> : (
            <table className="list todo">
              <thead><tr><th>申請番号</th><th>件名</th><th>種類</th><th className="num">金額</th><th>申請者</th><th>段</th><th>申請日時</th></tr></thead>
              <tbody>
                {todo.map((r) => (
                  <tr key={r.id} data-id={r.id}>
                    <td><Link href={`/requests/${r.id}`}>{r.no}</Link></td>
                    <td><Link href={`/requests/${r.id}`} className="ttl">{r.title}</Link></td>
                    <td>{CATEGORY[r.category]}</td>
                    <td className="num">{yen(r.amount)}</td>
                    <td>{r.applicant}</td>
                    <td>{r.label}{r.deputy_for && <span className="tag dep">{r.deputy_for} の代理</span>}</td>
                    <td>{when(r.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="card">
          <h2>自分の申請 <span className="count">{mine.length}</span></h2>
          {mine.length === 0 ? <p className="empty">まだ申請していません</p> : (
            <table className="list mine">
              <thead><tr><th>申請番号</th><th>件名</th><th className="num">金額</th><th>状態</th><th>いまの段</th><th>申請日時</th></tr></thead>
              <tbody>
                {mine.map((r) => (
                  <tr key={r.id} data-id={r.id}>
                    <td><Link href={`/requests/${r.id}`}>{r.no}</Link></td>
                    <td><Link href={`/requests/${r.id}`} className="ttl">{r.title}</Link></td>
                    <td className="num">{yen(r.amount)}</td>
                    <td><span className={`st st-${r.status}`}>{STATUS[r.status]}</span></td>
                    <td>{r.status === 'in_progress' ? r.label : '—'}</td>
                    <td>{when(r.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </>
  );
}
