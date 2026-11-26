import type { Category } from './route.ts';

export type NewRequest = { category: Category; title: string; amount: number; reason: string };

/** 新しい申請の入力チェック */
export function parseNewRequest(b: Record<string, unknown>): NewRequest | { error: string } {
  const category = b.category as Category;
  if (!['purchase', 'contract', 'travel'].includes(category)) return { error: '種類を選んでください' };
  const title = String(b.title ?? '').trim();
  if (!title || title.length > 60) return { error: '件名は 1〜60 文字で入力してください' };
  const amount = Number(b.amount);
  if (!Number.isInteger(amount) || amount < 0 || amount > 100_000_000) return { error: '金額は 0〜1 億円の整数（円）で入力してください' };
  return { category, title, amount, reason: String(b.reason ?? '').trim().slice(0, 1000) };
}
