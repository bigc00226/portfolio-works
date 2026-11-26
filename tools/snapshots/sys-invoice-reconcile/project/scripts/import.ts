// 振込入金通知を取り込む：npm run import -- <ファイル>
import { readFile } from 'node:fs/promises';
import { db } from '../src/db.ts';
import { parseNyukin } from '../src/zengin.ts';
import { normalizePayer } from '../src/kana.ts';
import { findCustomer, loadDirectory } from '../src/match.ts';
import { pad, padStart, yen } from '../src/text.ts';

const file = process.argv[2];
const { deposits, total } = parseNyukin(await readFile(file));
const sum = deposits.reduce((s, d) => s + d.amount, 0);
if (sum !== total) throw new Error(`明細の合計 ${yen(sum)} 円が、トレーラの入金額合計 ${yen(total)} 円と一致しません`);
console.log(`${file}：入金 ${deposits.length} 件・${yen(sum)} 円（トレーラの合計と一致）`);

const dir = await loadDirectory();
for (const d of deposits) {
  const payer = normalizePayer(d.payer);
  const hit = findCustomer(payer, dir);
  // 同じ明細（勘定日 + 照会番号）は取り込み直し：まだ消し込んでいなければ、得意先を判定し直す
  await db.query(
    `INSERT INTO deposits (ref, booked_on, amount, payer_raw, payer, customer_id, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (booked_on, ref) DO UPDATE SET payer = excluded.payer, customer_id = excluded.customer_id, status = excluded.status
     WHERE deposits.status IN ('new', 'unmatched')`,
    [d.ref, d.bookedOn, d.amount, d.payer, payer, hit?.id ?? null, hit ? 'new' : 'unmatched'],
  );
  const who = hit ? dir.names.get(hit.id) + (hit.via === 'alias' ? '（過去の名義）' : '') : '（得意先が見つからない）';
  console.log(`${d.ref}  ${padStart(yen(d.amount), 9)}  ${pad(d.payer, 18)} → ${pad(payer, 24)} ${who}`);
}
await db.end();
