import { db } from './db.ts';
import { normalizePayer } from './kana.ts';

/** 得意先の名簿：そろえたカナ → 得意先、過去の振込名義 → 得意先 */
export type Directory = { byKana: Map<string, string>; aliases: Map<string, string>; names: Map<string, string> };

export async function loadDirectory(): Promise<Directory> {
  const customers = (await db.query<{ id: string; name: string; kana: string }>('SELECT id, name, kana FROM customers')).rows;
  const aliases = (await db.query<{ payer: string; customer_id: string }>('SELECT payer, customer_id FROM payer_aliases')).rows;
  return {
    byKana: new Map(customers.map((c) => [normalizePayer(c.kana), c.id])),
    aliases: new Map(aliases.map((a) => [a.payer, a.customer_id])),
    names: new Map(customers.map((c) => [c.id, c.name])),
  };
}

/** 振込名義（そろえたもの）→ 得意先：過去の名義を先に、なければ得意先のカナ */
export function findCustomer(payer: string, dir: Directory): { id: string; via: 'alias' | 'kana' } | null {
  const alias = dir.aliases.get(payer);
  if (alias) return { id: alias, via: 'alias' };
  const id = dir.byKana.get(payer);
  return id ? { id, via: 'kana' } : null;
}
