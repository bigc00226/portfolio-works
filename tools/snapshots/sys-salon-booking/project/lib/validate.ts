export type BookingInput = { menuId: string; stylistId: string; date: string; start: string; name: string; phone: string };

type Result = { ok: true; value: BookingInput } | { ok: false; error: string };

/** 予約フォームから届いた値のチェック */
export function parseBooking(body: unknown): Result {
  const b = (body ?? {}) as Record<string, unknown>;
  const s = (k: string) => (typeof b[k] === 'string' ? (b[k] as string).trim() : '');
  const v: BookingInput = { menuId: s('menuId'), stylistId: s('stylistId'), date: s('date'), start: s('start'), name: s('name'), phone: s('phone') };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date) || !/^\d{2}:\d{2}$/.test(v.start)) return { ok: false, error: '日時が正しくありません' };
  if (!v.menuId || !v.stylistId) return { ok: false, error: 'メニューとスタイリストを選んでください' };
  if (!v.name) return { ok: false, error: 'お名前を入力してください' };
  if (!/^0\d{1,4}-?\d{1,4}-?\d{3,4}$/.test(v.phone)) return { ok: false, error: '電話番号が正しくありません' };
  return { ok: true, value: v };
}
