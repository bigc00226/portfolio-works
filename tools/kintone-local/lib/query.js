/*
 * kintone のクエリ（records.json の query）— 開発用の代わりの実装
 * 書き方は cybozu developer network「クエリの書き方」のとおり：
 *   条件 [order by フィールド asc|desc, …] [limit N] [offset N]
 *   条件：= != > < >= <= in ( ) not in ( ) like not like is empty is not empty、and / or と括弧、
 *         関数 TODAY() NOW() THIS_MONTH() LAST_MONTH() FROM_TODAY(n, DAYS|WEEKS|MONTHS|YEARS) LOGINUSER()
 *   limit は 500 まで（省略時 100）、offset は 10,000 まで。
 */
'use strict';

class QueryError extends Error {
  constructor(message, kind = 'query') { super(message); this.kind = kind; }
}

/* ------------------------------------------------------------------ tokens */
function tokenize(src) {
  const out = [];
  let i = 0;
  const isSpace = (c) => /\s/.test(c);
  const isWord = (c) => c && !isSpace(c) && !'()",=!<>'.includes(c);
  while (i < src.length) {
    const c = src[i];
    if (isSpace(c)) { i++; continue; }
    if (c === '"') {
      let s = '';
      i++;
      while (i < src.length && src[i] !== '"') { if (src[i] === '\\' && i + 1 < src.length) { s += src[i + 1]; i += 2; } else s += src[i++]; }
      if (src[i] !== '"') throw new QueryError('クエリの文字列が閉じていません。');
      i++;
      out.push({ t: 'str', v: s });
      continue;
    }
    if (c === '(' || c === ')' || c === ',') { out.push({ t: c }); i++; continue; }
    const two = src.slice(i, i + 2);
    if (two === '!=' || two === '>=' || two === '<=') { out.push({ t: 'op', v: two }); i += 2; continue; }
    if (c === '=' || c === '<' || c === '>') { out.push({ t: 'op', v: c }); i++; continue; }
    let w = '';
    while (i < src.length && isWord(src[i])) w += src[i++];
    if (!w) throw new QueryError(`クエリを解釈できません（${src.slice(i, i + 10)}）。`);
    out.push({ t: 'word', v: w });
  }
  return out;
}

/* ------------------------------------------------------------------ parse */
function parse(src) {
  const toks = tokenize(src || '');
  let p = 0;
  const peek = (k = 0) => toks[p + k];
  const kw = (w, k = 0) => peek(k) && peek(k).t === 'word' && peek(k).v.toLowerCase() === w;
  const next = () => toks[p++];
  const expect = (t) => { const x = next(); if (!x || x.t !== t) throw new QueryError('クエリの書き方が正しくありません。'); return x; };

  function value() {
    const x = next();
    if (!x) throw new QueryError('クエリの値がありません。');
    if (x.t === 'str') return { k: 'v', v: x.v };
    if (x.t === 'word') {
      if (peek() && peek().t === '(') { // function
        next();
        const args = [];
        while (peek() && peek().t !== ')') { const a = next(); if (a.t !== ',') args.push(a.v); }
        expect(')');
        return { k: 'fn', name: x.v.toUpperCase(), args };
      }
      return { k: 'v', v: x.v };
    }
    throw new QueryError('クエリの値が正しくありません。');
  }
  function cond() {
    if (peek() && peek().t === '(') { next(); const e = or(); expect(')'); return e; }
    const f = next();
    if (!f || f.t !== 'word') throw new QueryError('クエリの書き方が正しくありません。');
    if (kw('is') && kw('empty', 1)) { p += 2; return { k: 'empty', f: f.v, not: false }; }
    if (kw('is') && kw('not', 1) && kw('empty', 2)) { p += 3; return { k: 'empty', f: f.v, not: true }; }
    let not = false;
    if (kw('not') && (kw('in', 1) || kw('like', 1))) { next(); not = true; }
    if (kw('in')) {
      next(); expect('(');
      const vs = [];
      while (peek() && peek().t !== ')') { if (peek().t === ',') { next(); continue; } vs.push(value()); }
      expect(')');
      return { k: 'in', f: f.v, vs, not };
    }
    if (kw('like')) { next(); return { k: 'like', f: f.v, v: value(), not }; }
    const op = next();
    if (!op || op.t !== 'op') throw new QueryError(`クエリの演算子が正しくありません（${f.v}）。`);
    return { k: 'cmp', f: f.v, op: op.v, v: value() };
  }
  function and() {
    let l = cond();
    while (kw('and')) { next(); l = { k: 'and', l, r: cond() }; }
    return l;
  }
  function or() {
    let l = and();
    while (kw('or')) { next(); l = { k: 'or', l, r: and() }; }
    return l;
  }
  let where = null;
  if (peek() && !kw('order') && !kw('limit') && !kw('offset')) where = or();
  const order = [];
  if (kw('order')) {
    next();
    if (!kw('by')) throw new QueryError('order by の書き方が正しくありません。');
    next();
    for (;;) {
      const f = next();
      let dir = 'asc';
      if (kw('asc') || kw('desc')) dir = next().v.toLowerCase();
      order.push({ f: f.v, dir });
      if (peek() && peek().t === ',') { next(); continue; }
      break;
    }
  }
  let limit = null, offset = null;
  for (let n = 0; n < 2; n++) {
    if (kw('limit')) { next(); limit = Number(next().v); }
    if (kw('offset')) { next(); offset = Number(next().v); }
  }
  if (p < toks.length) throw new QueryError(`クエリを解釈できません（${toks.slice(p).map((t) => t.v || t.t).join(' ')}）。`);
  return { where, order, limit, offset };
}

/* ------------------------------------------------------------------ evaluate */
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function fnValue(node, ctx, type) {
  const now = ctx.now(); // a Date in the domain's time zone (JST)
  const day = (d) => ymd(d);
  switch (node.name) {
    case 'TODAY': return type === 'DATETIME' ? { from: `${day(now)}T00:00:00+09:00`, to: `${day(now)}T23:59:59+09:00` } : day(now);
    case 'NOW': return now.toISOString();
    case 'THIS_MONTH': { const a = new Date(now.getFullYear(), now.getMonth(), 1), b = new Date(now.getFullYear(), now.getMonth() + 1, 0); return { from: ymd(a), to: ymd(b) }; }
    case 'LAST_MONTH': { const a = new Date(now.getFullYear(), now.getMonth() - 1, 1), b = new Date(now.getFullYear(), now.getMonth(), 0); return { from: ymd(a), to: ymd(b) }; }
    case 'FROM_TODAY': {
      const n = Number(node.args[0]); const unit = String(node.args[1] || 'DAYS').toUpperCase();
      const d = new Date(now);
      if (unit === 'DAYS') d.setDate(d.getDate() + n); else if (unit === 'WEEKS') d.setDate(d.getDate() + n * 7); else if (unit === 'MONTHS') d.setMonth(d.getMonth() + n); else if (unit === 'YEARS') d.setFullYear(d.getFullYear() + n);
      return ymd(d);
    }
    case 'LOGINUSER': return ctx.user ? ctx.user.code : '';
    default: throw new QueryError(`関数 ${node.name}() は使えません。`);
  }
}

function compile(q, ctx) {
  const { fields } = ctx; // code → { type }
  const typeOf = (f) => {
    if (f === '$id') return '__ID__';
    if (fields[f]) return fields[f].type;
    throw new QueryError(`指定したフィールド（${f}）が見つかりません。`, 'field');
  };
  const raw = (rec, f) => (f === '$id' ? rec.$id.value : rec[f] ? rec[f].value : undefined);
  const NUM = new Set(['NUMBER', 'CALC', 'RECORD_NUMBER', '__ID__', '__REVISION__']);
  const num = (v) => (v === '' || v == null ? null : Number(String(v).replace(/^[A-Za-z0-9_]+-(?=\d+$)/, '')));
  const text = (v) => {
    if (v == null) return '';
    if (Array.isArray(v)) return v.map((x) => (x && typeof x === 'object' ? x.code || x.name : x)).join('\n');
    if (typeof v === 'object') return v.code || v.name || '';
    return String(v);
  };
  function cmp(a, b, type) {
    if (NUM.has(type)) { const x = num(a), y = num(b); if (x == null || y == null) return null; return x < y ? -1 : x > y ? 1 : 0; }
    const x = text(a), y = text(b);
    return x < y ? -1 : x > y ? 1 : 0;
  }
  function ev(n, rec) {
    switch (n.k) {
      case 'and': return ev(n.l, rec) && ev(n.r, rec);
      case 'or': return ev(n.l, rec) || ev(n.r, rec);
      case 'empty': { const t = typeOf(n.f); const v = raw(rec, n.f); const e = v == null || v === '' || (Array.isArray(v) && !v.length); void t; return n.not ? !e : e; }
      case 'in': {
        const t = typeOf(n.f); const v = raw(rec, n.f);
        const vals = n.vs.map((x) => (x.k === 'fn' ? fnValue(x, ctx, t) : x.v));
        const have = Array.isArray(v) ? v.map(text) : [text(v)];
        const hit = vals.some((x) => have.includes(String(x)));
        return n.not ? !hit : hit;
      }
      case 'like': { const v = text(raw(rec, n.f)); const w = String(n.v.v || ''); const hit = v.toLowerCase().includes(w.toLowerCase()); return n.not ? !hit : hit; }
      case 'cmp': {
        const t = typeOf(n.f); let b = n.v.k === 'fn' ? fnValue(n.v, ctx, t) : n.v.v; const a = raw(rec, n.f);
        if (b && typeof b === 'object' && 'from' in b) { // a range (THIS_MONTH(), TODAY() on a datetime)
          const lo = cmp(String(a || '').slice(0, 10), b.from.slice(0, 10), 'DATE'), hi = cmp(String(a || '').slice(0, 10), b.to.slice(0, 10), 'DATE');
          if (a == null || a === '') return n.op === '!=';
          if (n.op === '=') return lo >= 0 && hi <= 0; if (n.op === '!=') return !(lo >= 0 && hi <= 0);
          if (n.op === '<') return lo < 0; if (n.op === '<=') return hi <= 0; if (n.op === '>') return hi > 0; if (n.op === '>=') return lo >= 0;
        }
        if ((t === 'DATETIME' || t === 'CREATED_TIME' || t === 'UPDATED_TIME') && b) b = new Date(b).toISOString().replace('.000Z', 'Z');
        const c = cmp(a, b, t);
        if (n.op === '=') return t === 'SINGLE_LINE_TEXT' || t === 'MULTI_LINE_TEXT' ? text(a) === String(b) : c === 0;
        if (n.op === '!=') return c !== 0;
        if (c == null) return false;
        if (n.op === '<') return c < 0; if (n.op === '<=') return c <= 0; if (n.op === '>') return c > 0; if (n.op === '>=') return c >= 0;
        return false;
      }
      default: return true;
    }
  }
  // check every field name now (an unknown field is an error even with no records)
  (function walk(n) { if (!n) return; if (n.l) { walk(n.l); walk(n.r); return; } if (n.f) typeOf(n.f); })(q.where);
  q.order.forEach((o) => typeOf(o.f));
  return {
    test: (rec) => (q.where ? ev(q.where, rec) : true),
    sort(list) {
      const order = q.order.length ? q.order : [{ f: '$id', dir: 'desc' }];
      return list.slice().sort((x, y) => {
        for (const o of order) { const c = cmp(raw(x, o.f), raw(y, o.f), typeOf(o.f)) || 0; if (c) return o.dir === 'desc' ? -c : c; }
        return 0;
      });
    },
  };
}

/** records matching the query, with the limits of the records API */
function run(query, records, ctx, o = {}) {
  const q = parse(query);
  const limit = q.limit == null ? 100 : q.limit;
  const offset = q.offset == null ? 0 : q.offset;
  if (!o.cursor) {
    if (!(limit >= 0)) throw new QueryError('limit の値が正しくありません。', 'limit');
    if (limit > 500) throw new QueryError('limit の値は 500 以下である必要があります。', 'limit');
    if (offset > 10000) throw new QueryError('offset の値は 10000 以下である必要があります。', 'offset');
  }
  const c = compile(q, ctx);
  const hit = c.sort(records.filter(c.test));
  return { total: hit.length, records: o.cursor ? hit : hit.slice(offset, offset + limit), q };
}

module.exports = { parse, run, QueryError, ymd };
