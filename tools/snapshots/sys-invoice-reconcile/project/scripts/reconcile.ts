// 取り込んだ入金を請求と消し込む（迷うものは案を付けて、確認画面へ）
import { styleText } from 'node:util';
import { db } from '../src/db.ts';
import { reconcileOne } from '../src/ledger.ts';
import { pad, padStart, yen } from '../src/text.ts';

const MARK = { matched: styleText('green', '✓'), review: styleText('yellow', '?'), unmatched: styleText('red', '✗') };
const count = { matched: 0, review: 0, unmatched: 0 };

const ids = (await db.query<{ id: number }>(`SELECT id FROM deposits WHERE status <> 'matched' ORDER BY booked_on, ref`)).rows;
for (const { id } of ids) {
  const r = await reconcileOne(id);
  count[r.status]++;
  const what = r.status === 'matched' ? `${r.invoices.join(' ')}  ${r.note}` : `要確認：${r.note}`;
  console.log(`${MARK[r.status]} ${r.ref}  ${padStart(yen(r.amount), 9)}  ${pad(r.customer ?? r.payer, 22)} ${what}`);
}
console.log(`消込 ${count.matched} 件・要確認 ${count.review} 件・得意先が不明 ${count.unmatched} 件`);
await db.end();
