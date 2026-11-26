import { db, transaction } from './db.ts';
import { plan, type OpenInvoice, type Option } from './reconcile.ts';

/** 消込を記録する：請求の消込額と入金の状態を、1 つのトランザクションで */
export async function apply(depositId: number, option: Option, note: string): Promise<void> {
  await transaction(async (tx) => {
    for (const l of option.lines) {
      await tx.query('INSERT INTO allocations (deposit_id, invoice_id, amount) VALUES ($1, $2, $3)', [depositId, l.invoiceId, l.amount]);
      await tx.query('UPDATE invoices SET paid = paid + $2 WHERE id = $1', [l.invoiceId, l.amount]);
    }
    await tx.query(`UPDATE deposits SET status = 'matched', fee = $2, excess = $3, note = $4, options = NULL WHERE id = $1`, [depositId, option.fee, option.excess, note]);
  });
}

export type Result = { ref: string; amount: number; payer: string; customer: string | null; status: 'matched' | 'review' | 'unmatched'; note: string; invoices: string[] };

/** 入金 1 件を自動で消し込む（迷うものは案を付けて確認へ） */
export async function reconcileOne(id: number): Promise<Result> {
  const d = (await db.query<{ ref: string; amount: number; payer_raw: string; customer_id: string | null; name: string | null }>(
    'SELECT d.ref, d.amount, d.payer_raw, d.customer_id, c.name FROM deposits d LEFT JOIN customers c ON c.id = d.customer_id WHERE d.id = $1', [id])).rows[0];
  const base = { ref: d.ref, amount: d.amount, payer: d.payer_raw, customer: d.name };
  if (!d.customer_id) {
    await db.query(`UPDATE deposits SET status = 'unmatched', note = '得意先が見つからない' WHERE id = $1`, [id]);
    return { ...base, status: 'unmatched', note: '得意先が見つからない', invoices: [] };
  }
  const invoices = (await db.query<OpenInvoice>(
    'SELECT id, due_on::text AS "dueOn", amount - paid AS open FROM invoices WHERE customer_id = $1 AND paid < amount', [d.customer_id])).rows;
  const p = plan(d.amount, invoices);
  if (p.status === 'matched') await apply(id, p.options[0], p.note);
  else await db.query(`UPDATE deposits SET status = 'review', note = $2, options = $3 WHERE id = $1`, [id, p.note, JSON.stringify(p.options)]);
  return { ...base, status: p.status, note: p.note, invoices: p.status === 'matched' ? p.options[0].lines.map((l) => l.invoiceId) : [] };
}
