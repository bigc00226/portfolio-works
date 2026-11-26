// 消込済みの入金を仕訳にして、会計ソフトに取り込む CSV に出力する：out/journal_<勘定日>.csv
import { mkdir, writeFile } from 'node:fs/promises';
import { db } from '../src/db.ts';
import { toCsv, toJournal, type Settled } from '../src/journal.ts';
import { yen } from '../src/text.ts';

const settled = (await db.query<Omit<Settled, 'no'>>(
  `SELECT d.ref, d.booked_on::text AS date, d.amount, d.fee, d.excess, c.name AS customer,
          json_agg(json_build_object('invoiceId', a.invoice_id, 'amount', a.amount) ORDER BY a.invoice_id) AS lines
     FROM deposits d JOIN customers c ON c.id = d.customer_id JOIN allocations a ON a.deposit_id = d.id
    WHERE d.status = 'matched'
    GROUP BY d.id, c.name ORDER BY d.booked_on, d.ref`)).rows;
const rows = settled.flatMap((s, i) => toJournal({ ...s, no: i + 1 }));
const dr = rows.reduce((t, r) => t + (r.dr?.[2] ?? 0), 0);
const cr = rows.reduce((t, r) => t + (r.cr?.[2] ?? 0), 0);
if (dr !== cr) throw new Error(`借方 ${yen(dr)} 円と貸方 ${yen(cr)} 円が一致しません`);

await mkdir('out', { recursive: true });
const file = `out/journal_${settled[0].date.replaceAll('-', '')}.csv`;
await writeFile(file, toCsv(rows));
console.log(`${file}：伝票 ${settled.length} 件・${rows.length} 行（借方・貸方とも ${yen(dr)} 円）`);
const left = (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM deposits WHERE status <> 'matched'`)).rows[0].n;
console.log(left ? `確認が残っている入金：${left} 件（CSV には入れていません）` : '取り込んだ入金はすべて消込済み');
await db.end();
