// 開発用：SQL を 1 本実行して psql 風の表で表示する
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite(process.env.DATA_DIR ?? './data/pg');
const { rows, fields } = await db.query<Record<string, unknown>>(process.argv.slice(2).join(' '));

const show = (v: unknown): string =>
  v instanceof Date ? v.toISOString().slice(0, 10) : v === null ? '' : String(v);
// 全角は 2 桁で数える
const width = (s: string) => [...s].reduce((a, c) => a + (/[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/u.test(c) ? 2 : 1), 0);
const pad = (s: string, w: number, right: boolean) => (right ? ' '.repeat(w - width(s)) + s : s + ' '.repeat(w - width(s)));

const cols = fields.map((f) => f.name);
const cells = rows.map((r) => cols.map((c) => show(r[c])));
const numeric = cols.map((c) => rows.length > 0 && rows.every((r) => typeof r[c] === 'number' || /^-?\d+(\.\d+)?$/.test(String(r[c]))));
const w = cols.map((c, i) => Math.max(width(c), ...cells.map((r) => width(r[i]!))));

console.log(cols.map((c, i) => { const l = Math.floor((w[i]! - width(c)) / 2); return ' ' + ' '.repeat(l) + c + ' '.repeat(w[i]! - width(c) - l) + ' '; }).join('|'));
console.log(w.map((x) => '-'.repeat(x + 2)).join('+'));
for (const r of cells) console.log(r.map((v, i) => ' ' + pad(v, w[i]!, numeric[i]!) + ' ').join('|').trimEnd());
console.log(`(${rows.length} ${rows.length === 1 ? 'row' : 'rows'})`);
await db.close();
