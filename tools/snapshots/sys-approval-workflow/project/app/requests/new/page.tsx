import type { Metadata } from 'next';
import { Header } from '../../Header';
import { NewRequestForm } from './NewRequestForm';
import { currentUser } from '@/lib/session';

export const metadata: Metadata = { title: '新しい申請 | RINGI DEMO' };
export const dynamic = 'force-dynamic';

export default async function NewRequestPage() {
  const user = await currentUser();
  return (
    <>
      <Header user={user} back="/requests/new" />
      <main className="pg">
        {user ? <NewRequestForm /> : <p className="empty">右上の「開発用ユーザー」で社員を選んでください。</p>}
      </main>
    </>
  );
}
