import { cookies } from 'next/headers';
import { db } from './db.ts';
import type { User } from './org.ts';

/** ログイン中の社員。開発中は画面の右上の「開発用ユーザー」で切り替える（cookie：dev_user）。本番は社内の SSO */
export async function currentUser(): Promise<User | null> {
  const id = (await cookies()).get('dev_user')?.value;
  if (!id) return null;
  return (await db.query<User>('SELECT id, name, title, role, dept_id, section_id FROM users WHERE id = $1', [id])).rows[0] ?? null;
}
