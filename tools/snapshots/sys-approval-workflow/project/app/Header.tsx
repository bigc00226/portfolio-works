import Link from 'next/link';
import { db } from '@/lib/db';
import type { User } from '@/lib/org';

/** 画面の上：アプリ名・メニュー・開発用ユーザーの切り替え（本番は社内の SSO） */
export async function Header({ user, back }: { user: User | null; back: string }) {
  const users = (await db.query<User>('SELECT id, name, title, role, dept_id, section_id FROM users ORDER BY sort')).rows;
  return (
    <header className="hd">
      <Link href="/inbox" className="hd-brand"><i className="hd-mark">稟</i><b>RINGI</b> DEMO</Link>
      <span className="hd-co">サンプル精工</span>
      <nav className="hd-nav">
        <Link href="/inbox">承認待ち・自分の申請</Link>
        <Link href="/requests/new">新しい申請</Link>
      </nav>
      <form className="hd-dev" method="post" action="/api/dev/login">
        <label htmlFor="devUser">開発用ユーザー</label>
        <select id="devUser" name="user" defaultValue={user?.id ?? ''}>
          {!user && <option value="">選んでください</option>}
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}（{u.title}）</option>)}
        </select>
        <input type="hidden" name="back" value={back} />
        <button type="submit">切り替え</button>
      </form>
    </header>
  );
}
