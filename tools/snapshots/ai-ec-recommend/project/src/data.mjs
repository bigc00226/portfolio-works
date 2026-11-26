// データの読み込み：商品と、セッションごとにまとめたログ
import { readFile } from 'node:fs/promises';

export async function loadShop(dir = 'data') {
  const products = JSON.parse(await readFile(`${dir}/products.json`, 'utf8'));
  const events = (await readFile(`${dir}/events.jsonl`, 'utf8')).trim().split('\n').map((l) => JSON.parse(l));
  const byId = new Map(products.map((p) => [p.id, p]));
  const sessions = new Map();
  for (const e of events) {
    if (!sessions.has(e.session)) sessions.set(e.session, { id: e.session, user: e.user, day: e.ts.slice(0, 10), events: [] });
    sessions.get(e.session).events.push(e);
  }
  return {
    products, events, sessions: [...sessions.values()],
    product: (id) => byId.get(id),
    /** 会員が買ったことのある商品 */
    boughtBy: (user) => new Set(events.filter((e) => e.user === user && e.type === 'buy').map((e) => e.item)),
  };
}

/** セッションの中で、その種類（view / buy）の商品（重複なし・順番どおり） */
export const itemsOf = (s, type) => [...new Set(s.events.filter((e) => e.type === type).map((e) => e.item))];
