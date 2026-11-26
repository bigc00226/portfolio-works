import { cookies } from 'next/headers';

/** 開発用：ログインする社員の切り替え（画面の右上のフォームから）。本番は社内の SSO */
export async function POST(req: Request) {
  if (process.env.NODE_ENV !== 'development') return new Response('Not Found', { status: 404 });
  const f = await req.formData();
  (await cookies()).set('dev_user', String(f.get('user') ?? ''), { path: '/', httpOnly: true, sameSite: 'lax' });
  const back = String(f.get('back') ?? '/');
  return Response.redirect(new URL(back.startsWith('/') ? back : '/', req.url), 303);
}
