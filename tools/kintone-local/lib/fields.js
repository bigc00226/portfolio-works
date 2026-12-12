/*
 * フィールドの値の形式（cybozu developer network「フィールド形式」）と、登録・更新のときの確認
 * エラーの形は公開資料のとおり（code・id・message・errors）。文面は公開資料にないものを再現しています。
 */
'use strict';
const crypto = require('crypto');

const SYSTEM = new Set(['RECORD_NUMBER', 'CREATOR', 'CREATED_TIME', 'MODIFIER', 'UPDATED_TIME', 'STATUS', 'STATUS_ASSIGNEE', 'CATEGORY', '__ID__', '__REVISION__']);
const DECOR = new Set(['LABEL', 'SPACER', 'HR', 'GROUP', 'REFERENCE_TABLE']);
const pad = (n) => String(n).padStart(2, '0');

/** 'YYYY', 'YYYY-MM', 'YYYY-M-D' → 'YYYY-MM-DD'（公開資料の補完どおり）, null if invalid */
function normDate(v) {
  const m = /^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/.exec(String(v).trim());
  if (!m) return null;
  const y = +m[1], mo = m[2] ? +m[2] : 1, d = m[3] ? +m[3] : 1;
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}
/** a date-time → 'YYYY-MM-DDTHH:MM:00Z' (seconds dropped, as kintone does) */
function normDateTime(v) {
  const s = String(v).trim();
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:?\d{2})?)?$/.test(s)) return null;
  const t = new Date(/T/.test(s) && !/(Z|[+-]\d{2}:?\d{2})$/.test(s) ? s + 'Z' : s);
  if (isNaN(t)) return null;
  t.setUTCSeconds(0, 0);
  return t.toISOString().replace('.000Z', 'Z');
}
const isNumber = (s) => /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s);

/** the empty value of a field (a new record) */
function emptyValue(f) {
  switch (f.type) {
    case 'CHECK_BOX': case 'MULTI_SELECT': case 'USER_SELECT': case 'ORGANIZATION_SELECT': case 'GROUP_SELECT': case 'FILE': case 'SUBTABLE': return [];
    case 'DROP_DOWN': return f.defaultValue != null ? f.defaultValue : '';
    case 'RADIO_BUTTON': return f.defaultValue != null ? f.defaultValue : (Object.keys(f.options || {})[0] || '');
    default: return f.defaultValue != null ? String(f.defaultValue) : '';
  }
}

/**
 * Checks and normalises the values written to a record.
 *   write(app, current|null, input, { key: 'record' | `records[3]`, users, files, unique(code, value, id) }) → { record, errors }
 * input = { code: { value } }; fields not in input keep their current value (an update) or get their default (a new record).
 */
function write(app, current, input, o) {
  const errors = {};
  const err = (k, msg) => { (errors[k] = errors[k] || { messages: [] }).messages.push(msg); };
  const out = current ? JSON.parse(JSON.stringify(current)) : {};
  const fields = app.fields;
  for (const [code, f] of Object.entries(fields)) {
    if (DECOR.has(f.type) || SYSTEM.has(f.type)) continue;
    if (!(code in out)) out[code] = { type: f.type, value: emptyValue(f) };
  }
  for (const [code, given] of Object.entries(input || {})) {
    const f = fields[code];
    const k = `${o.key}.${code}.value`;
    if (!f) { err(`${o.key}.${code}`, `指定したフィールド（code: ${code}）が見つかりません。`); continue; }
    if (SYSTEM.has(f.type) || f.type === 'CALC') continue; // not writable: ignored
    const v = given && typeof given === 'object' && 'value' in given ? given.value : given;
    const r = value(f, v, (msg, sub) => err(sub ? `${o.key}.${code}.value${sub}` : k, msg), o, code);
    if (r !== undefined) out[code] = { type: f.type, value: r };
  }
  // required / unique (after all the values are in)
  for (const [code, f] of Object.entries(fields)) {
    if (!out[code]) continue;
    const v = out[code].value;
    const empty = v == null || v === '' || (Array.isArray(v) && !v.length);
    if (f.required && empty) err(`${o.key}.${code}.value`, '必須です。');
    if (f.unique && !empty && o.unique && o.unique(code, v)) err(`${o.key}.${code}.value`, '値がほかのレコードと重複しています。');
    if (f.type === 'SUBTABLE') {
      v.forEach((row, i) => {
        for (const [c, ff] of Object.entries(f.fields)) {
          const x = row.value[c] && row.value[c].value;
          if (ff.required && (x == null || x === '')) err(`${o.key}.${code}.value[${i}].value.${c}.value`, '必須です。');
        }
      });
    }
  }
  return { record: out, errors: Object.keys(errors).length ? errors : null };
}

function value(f, v, err, o, code) {
  switch (f.type) {
    case 'SINGLE_LINE_TEXT': case 'MULTI_LINE_TEXT': case 'RICH_TEXT': case 'LINK': {
      if (v == null) return '';
      if (typeof v === 'object') { err('文字列でなければなりません。'); return undefined; }
      const s = String(v);
      if (f.maxLength && [...s].length > Number(f.maxLength)) { err(`${f.maxLength}文字以下である必要があります。`); return undefined; }
      return s;
    }
    case 'NUMBER': {
      if (v == null || v === '') return '';
      const s = typeof v === 'number' ? String(v) : String(v);
      if (!isNumber(s.trim())) { err('数字でなければなりません。'); return undefined; }
      return s.trim();
    }
    case 'DROP_DOWN': case 'RADIO_BUTTON': {
      if (v == null || v === '') return f.type === 'RADIO_BUTTON' ? emptyValue(f) : '';
      if (!(String(v) in (f.options || {}))) { err(`"${v}"は選択肢にありません。`); return undefined; }
      return String(v);
    }
    case 'CHECK_BOX': case 'MULTI_SELECT': {
      const a = Array.isArray(v) ? v : v == null || v === '' ? [] : [v];
      const bad = a.find((x) => !(String(x) in (f.options || {})));
      if (bad != null) { err(`"${bad}"は選択肢にありません。`); return undefined; }
      return a.map(String);
    }
    case 'DATE': {
      if (v == null || v === '') return '';
      const d = normDate(v);
      if (!d) { err('日付の形式が正しくありません。'); return undefined; }
      return d;
    }
    case 'DATETIME': {
      if (v == null || v === '') return '';
      const d = normDateTime(v);
      if (!d) { err('日時の形式が正しくありません。'); return undefined; }
      return d;
    }
    case 'TIME': {
      if (v == null || v === '') return '';
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(v));
      if (!m || +m[1] > 23 || +m[2] > 59) { err('時刻の形式が正しくありません。'); return undefined; }
      return `${pad(+m[1])}:${m[2]}`;
    }
    case 'USER_SELECT': case 'ORGANIZATION_SELECT': case 'GROUP_SELECT': {
      const a = Array.isArray(v) ? v : [];
      return a.map((x) => {
        const u = (o.users || []).find((y) => y.code === x.code);
        return { code: x.code, name: u ? u.name : x.name || x.code };
      });
    }
    case 'FILE': {
      const a = Array.isArray(v) ? v : [];
      const out = [];
      for (const x of a) {
        const r = o.files && o.files.attach(x && x.fileKey);
        if (!r) { err(`指定したファイル（fileKey: ${x && x.fileKey}）が見つかりません。`); return undefined; }
        out.push(r);
      }
      return out;
    }
    case 'SUBTABLE': {
      const a = Array.isArray(v) ? v : [];
      const old = new Map(((o.currentValue && o.currentValue(code)) || []).map((r) => [String(r.id), r]));
      const rows = [];
      a.forEach((row, i) => {
        const keep = row.id != null && old.has(String(row.id)) ? old.get(String(row.id)) : null;
        const cells = {};
        for (const [c, ff] of Object.entries(f.fields)) {
          const given = row.value && row.value[c];
          let x;
          if (given !== undefined) x = value(ff, given && typeof given === 'object' && 'value' in given ? given.value : given, (msg) => err(msg, `[${i}].value.${c}.value`), o, c);
          else x = keep && keep.value[c] ? keep.value[c].value : emptyValue(ff);
          cells[c] = { type: ff.type, value: x === undefined ? emptyValue(ff) : x };
        }
        rows.push({ id: keep ? keep.id : String(o.nextRowId ? o.nextRowId() : crypto.randomInt(1e6)), value: cells });
      });
      return rows;
    }
    default:
      return v;
  }
}

module.exports = { SYSTEM, DECOR, write, emptyValue, normDate, normDateTime, isNumber };
