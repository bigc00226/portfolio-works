// 消込の確認画面（http://localhost:3000）：要確認・得意先が不明の入金を、担当者が決めて消し込む
import { createServer, type IncomingMessage } from 'node:http';
import { db } from './db.ts';
import { apply, reconcileOne } from './ledger.ts';
import type { Option } from './reconcile.ts';
import { page } from './views.ts';

const PORT = 3000;

const body = async (req: IncomingMessage) => {
  let s = '';
  for await (const chunk of req) s += chunk;
  return new URLSearchParams(s);
};

/** 担当者の決定：案を選んで消し込む／得意先を決めて（名義を覚えて）消し込み直す */
async function resolve(id: number, form: URLSearchParams) {
  const d = (await db.query<{ payer: string; note: string; options: Option[] | null }>('SELECT payer, note, options FROM deposits WHERE id = $1', [id])).rows[0];
  const customer = form.get('customer');
  if (customer) {
    if (form.get('remember')) {
      await db.query('INSERT INTO payer_aliases (payer, customer_id) VALUES ($1, $2) ON CONFLICT (payer) DO UPDATE SET customer_id = excluded.customer_id', [d.payer, customer]);
    }
    await db.query(`UPDATE deposits SET customer_id = $2, status = 'new' WHERE id = $1`, [id, customer]);
    await reconcileOne(id);
    return;
  }
  const option = d.options?.[Number(form.get('option') ?? 0)];
  if (option) await apply(id, option, `${d.note}（確認済み）`);
}

createServer(async (req, res) => {
  try {
    const m = req.url?.match(/^\/deposits\/(\d+)$/);
    if (req.method === 'GET' && req.url === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(await page());
    } else if (req.method === 'POST' && m) {
      await resolve(Number(m[1]), await body(req));
      res.writeHead(303, { location: '/' }).end();
    } else {
      res.writeHead(404).end();
    }
  } catch (e) {
    console.error(e);
    res.writeHead(500).end(String(e));
  }
  console.log(`${req.method} ${req.url} ${res.statusCode}`);
}).listen(PORT, () => console.log(`消込の確認画面：http://localhost:${PORT}`));
