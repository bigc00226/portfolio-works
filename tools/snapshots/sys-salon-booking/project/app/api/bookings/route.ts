import { db, transaction } from '@/lib/db';
import { freeStarts } from '@/lib/schedule';
import { upsertCustomer } from '@/lib/customers';
import { parseBooking } from '@/lib/validate';

const CONFLICT = 'この時間は先に予約が入りました。別の時間をお選びください。';

/** 予約の登録 */
export async function POST(req: Request) {
  const input = parseBooking(await req.json());
  if (!input.ok) return Response.json({ error: input.error }, { status: 400 });
  const { menuId, stylistId, date, start, name, phone } = input.value;

  const menu = (await db.query<{ minutes: number }>('SELECT minutes FROM menus WHERE id = $1', [menuId])).rows[0];
  if (!menu) return Response.json({ error: 'メニューが見つかりません' }, { status: 400 });

  // 空き枠と同じ判定（シフト・休憩・ほかの予約）
  const free = await freeStarts(stylistId, date, menu.minutes);
  if (!free.includes(start)) return Response.json({ error: CONFLICT }, { status: 409 });

  // お客様の登録と予約を 1 つのトランザクションで
  const id = await transaction(async (tx) => {
    const customerId = await upsertCustomer(tx, name, phone);
    const { rows } = await tx.query<{ id: number }>(
      `INSERT INTO bookings (stylist_id, menu_id, customer_id, starts_at, ends_at)
       VALUES ($1, $2, $3, $4, $4::timestamptz + make_interval(mins => $5))
       RETURNING id`,
      [stylistId, menuId, customerId, `${date}T${start}:00+09:00`, menu.minutes],
    );
    return rows[0].id;
  }).catch((e: { code?: string }) => {
    // 時間が重なる予約は、排他制約（23P01）でデータベースが弾く
    if (e.code === '23P01') return null;
    throw e;
  });
  if (id === null) return Response.json({ error: CONFLICT }, { status: 409 });
  return Response.json({ id }, { status: 201 });
}
