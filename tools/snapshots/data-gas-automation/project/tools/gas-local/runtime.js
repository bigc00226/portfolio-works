/*
 * ローカルで Apps Script のコード（src/*.js）を動かすための実行環境（開発用）。
 *
 * Apps Script の V8 ランタイムと同じく、src/ のファイルを 1 つのグローバル空間に順に読み込み、使っているサービスの
 * 一部を Node で用意する：SpreadsheetApp・GmailApp・Session・Utilities・PropertiesService・ScriptApp（時間主導型の
 * トリガー）・console / Logger。データは data/ の JSON（メールボックス・スプレッドシート・送信箱・トリガー）。
 *
 *   const gas = require('./tools/gas-local/runtime');
 *   const g = gas.load({ root, data, now });   g.call('importOrders')   g.log   g.save()
 *
 * 現在時刻は GAS_NOW（ISO 8601）から進む（Date だけを差し替える）。スクリプトのタイムゾーンは src/appsscript.json の timeZone。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DAY = 24 * 60 * 60 * 1000;

/* ------------------------------------------------------------------ 時刻とタイムゾーン */
/** date を tz の暦で分解する */
function parts(date, tz) {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const p = Object.fromEntries(f.formatToParts(date).filter((x) => x.type !== 'literal').map((x) => [x.type, Number(x.value)]));
  return { y: p.year, M: p.month, d: p.day, H: p.hour, m: p.minute, s: p.second };
}
/** tz の暦の y/M/d H:m を表す時刻 */
function zoned(tz, y, M, d, H = 0, m = 0) {
  let t = Date.UTC(y, M - 1, d, H, m);
  for (let i = 0; i < 3; i++) {
    const p = parts(new Date(t), tz);
    t += Date.UTC(y, M - 1, d, H, m) - Date.UTC(p.y, p.M - 1, p.d, p.H, p.m);
  }
  return new Date(t);
}
/** Utilities.formatDate の書式（SimpleDateFormat の yyyy MM dd HH mm ss と M d H の 1 桁） */
function formatDate(date, tz, pattern) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) throw new Error('Exception: 日付が正しくありません: ' + date);
  const p = parts(date, tz);
  const two = (n) => String(n).padStart(2, '0');
  return pattern.replace(/yyyy|MM|dd|HH|mm|ss|M|d|H/g, (k) => ({
    yyyy: p.y, MM: two(p.M), dd: two(p.d), HH: two(p.H), mm: two(p.m), ss: two(p.s), M: p.M, d: p.d, H: p.H,
  }[k]));
}

/* ------------------------------------------------------------------ data/ の JSON（日付は { "$date": ISO }） */
const revive = (k, v) => (v && typeof v === 'object' && v.$date ? new Date(v.$date) : v);
const replace = function (k, v) { const x = this[k]; return x instanceof Date ? { $date: x.toISOString() } : v; };
const readJson = (file, dflt) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8'), revive) : dflt);
const writeJson = (file, v) => fs.writeFileSync(file, JSON.stringify(v, replace, 1) + '\n');

/* ------------------------------------------------------------------ 読み込み */
function load(o = {}) {
  const root = path.resolve(o.root || process.cwd());
  const data = path.resolve(o.data || process.env.GAS_DATA || path.join(root, 'data'));
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src', 'appsscript.json'), 'utf8'));
  const tz = manifest.timeZone;
  const base = Date.parse(o.now || process.env.GAS_NOW || new Date().toISOString());
  const t0 = Date.now();
  const clock = () => base + (Date.now() - t0);

  const store = {
    mailbox: readJson(path.join(data, 'mailbox.json'), { labels: [], messages: [] }),
    spreadsheet: readJson(path.join(data, 'spreadsheet.json'), { id: '', name: '', sheets: {} }),
    properties: readJson(path.join(data, 'properties.json'), {}),
    triggers: readJson(path.join(data, 'triggers.json'), []),
    outbox: readJson(path.join(data, 'outbox.json'), []),
  };
  const log = [];
  const note = (level, args) => log.push({ at: new Date(clock()), level, text: args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ') });

  /* ---- Date：現在時刻だけを差し替える */
  class GasDate extends Date {
    constructor(...a) { if (a.length) super(...a); else super(clock()); }
    static now() { return clock(); }
  }

  /* ---- SpreadsheetApp（値は Sheets と同じく、日付に見える文字列は日付、数に見える文字列は数になる） */
  const sheetTz = store.spreadsheet.timeZone || 'Asia/Tokyo';
  function cell(v) {
    if (typeof v !== 'string') return v;
    const d = v.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
    if (d) return zoned(sheetTz, +d[1], +d[2], +d[3]);
    if (/^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v);
    return v;
  }
  function Range(sh, r, c, nr, nc) {
    const grid = store.spreadsheet.sheets[sh];
    const check = (vals) => {
      if (vals.length !== nr) throw new Error(`Exception: データの行数（${vals.length}）が範囲の行数（${nr}）と一致しません。`);
      vals.forEach((row) => { if (row.length !== nc) throw new Error(`Exception: データの列数（${row.length}）が範囲の列数（${nc}）と一致しません。`); });
    };
    return {
      getRow: () => r, getColumn: () => c, getNumRows: () => nr, getNumColumns: () => nc,
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => {
        const v = (grid[r - 1 + i] || [])[c - 1 + j];
        return v == null ? '' : v instanceof Date ? new GasDate(v.getTime()) : v;
      })),
      getValue() { return this.getValues()[0][0]; },
      setValues(vals) {
        check(vals);
        vals.forEach((row, i) => row.forEach((v, j) => {
          const R = r - 1 + i;
          while (grid.length <= R) grid.push([]);
          grid[R][c - 1 + j] = cell(v);
        }));
        return this;
      },
      setValue(v) { return this.setValues([[v]]); },
    };
  }
  function Sheet(name) {
    const grid = () => store.spreadsheet.sheets[name];
    return {
      getName: () => name,
      getLastRow: () => grid().length,
      getLastColumn: () => grid().reduce((n, row) => Math.max(n, row.length), 0),
      getRange(a, b, c, d) {
        if (typeof a === 'string') {
          const m = a.match(/^([A-Z])(\d+)(?::([A-Z])(\d+))?$/);
          const col = (s) => s.charCodeAt(0) - 64;
          return Range(name, +m[2], col(m[1]), m[3] ? +m[4] - +m[2] + 1 : 1, m[3] ? col(m[3]) - col(m[1]) + 1 : 1);
        }
        return Range(name, a, b, c || 1, d || 1);
      },
      getDataRange() { return Range(name, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); },
      appendRow(row) { grid().push(row.map(cell)); return this; },
    };
  }
  const Spreadsheet = {
    getId: () => store.spreadsheet.id,
    getName: () => store.spreadsheet.name,
    getUrl: () => `https://docs.google.com/spreadsheets/d/${store.spreadsheet.id}/edit`,
    getSheetByName: (n) => (store.spreadsheet.sheets[n] ? Sheet(n) : null),
  };
  const SpreadsheetApp = {
    openById(id) {
      if (id !== store.spreadsheet.id) throw new Error(`Exception: ID「${id}」のスプレッドシートが見つかりません。`);
      return Spreadsheet;
    },
  };

  /* ---- GmailApp（search は label: -label: is:unread -is:unread subject: after: before: に対応） */
  const box = store.mailbox;
  function matches(m, q) {
    return q.trim().split(/\s+/).filter(Boolean).every((tok) => {
      const neg = tok.startsWith('-');
      const [k, ...rest] = (neg ? tok.slice(1) : tok).split(':');
      const v = rest.join(':');
      let ok;
      if (k === 'label') ok = m.labels.includes(v);
      else if (k === 'is' && v === 'unread') ok = m.unread;
      else if (k === 'is' && v === 'read') ok = !m.unread;
      else if (k === 'subject') ok = m.subject.includes(v);
      else if (k === 'after' || k === 'before') {
        const [y, M, d] = v.split('/').map(Number);
        const t = zoned('Asia/Tokyo', y, M, d).getTime();
        ok = k === 'after' ? m.date.getTime() >= t : m.date.getTime() < t;
      } else ok = (m.subject + '\n' + m.body).includes(tok.replace(/^-/, ''));
      return neg ? !ok : ok;
    });
  }
  const Label = (name) => ({ getName: () => name });
  function Message(m) {
    return {
      getId: () => m.id, getThread: () => Thread(m.threadId), getDate: () => new GasDate(m.date.getTime()),
      getFrom: () => m.from, getTo: () => m.to, getSubject: () => m.subject, getPlainBody: () => m.body,
      isUnread: () => m.unread, markRead() { m.unread = false; return this; }, markUnread() { m.unread = true; return this; },
    };
  }
  function Thread(id) {
    const msgs = () => box.messages.filter((m) => m.threadId === id);
    return {
      getId: () => id,
      getMessages: () => msgs().sort((a, b) => a.date - b.date).map(Message),
      getMessageCount: () => msgs().length,
      getFirstMessageSubject: () => msgs()[0].subject,
      addLabel(l) { msgs().forEach((m) => { if (!m.labels.includes(l.getName())) m.labels.push(l.getName()); }); return this; },
      removeLabel(l) { msgs().forEach((m) => { m.labels = m.labels.filter((x) => x !== l.getName()); }); return this; },
      markRead() { msgs().forEach((m) => { m.unread = false; }); return this; },
      isUnread: () => msgs().some((m) => m.unread),
    };
  }
  const GmailApp = {
    search(q, start = 0, max = 500) {
      const ids = [];
      box.messages.filter((m) => !m.labels.includes('TRASH') && matches(m, q)).sort((a, b) => b.date - a.date)
        .forEach((m) => { if (!ids.includes(m.threadId)) ids.push(m.threadId); });
      return ids.slice(start, start + max).map(Thread);
    },
    getUserLabelByName: (n) => (box.labels.includes(n) ? Label(n) : null),
    createLabel(n) { if (!box.labels.includes(n)) box.labels.push(n); return Label(n); },
    sendEmail(to, subject, body, opt = {}) {
      store.outbox.push({ date: new Date(clock()), from: store.properties.ACCOUNT || '', to, subject, body, ...opt });
    },
  };

  /* ---- PropertiesService */
  const props = {
    getProperty: (k) => (k in store.properties ? String(store.properties[k]) : null),
    setProperty(k, v) { store.properties[k] = String(v); return this; },
    getProperties: () => ({ ...store.properties }),
  };
  const PropertiesService = { getScriptProperties: () => props };

  /* ---- ScriptApp（時間主導型のトリガー。atHour はスクリプトのタイムゾーン：inTimezone で変えられる） */
  function Trigger(t) {
    return { getUniqueId: () => t.id, getHandlerFunction: () => t.fn, getEventType: () => 'CLOCK', getTriggerSource: () => 'CLOCK' };
  }
  const ScriptApp = {
    newTrigger(fn) {
      const t = { fn, tz };
      const b = {
        timeBased: () => b,
        everyMinutes(n) { t.every = { minutes: n }; return b; },
        everyHours(n) { t.every = { hours: n }; return b; },
        everyDays(n) { t.every = { days: n }; return b; },
        atHour(h) { t.atHour = h; return b; },
        nearMinute(m) { t.nearMinute = m; return b; },
        inTimezone(z) { t.tz = z; return b; },
        create() {
          t.id = String(1000000 + store.triggers.length + Math.floor(clock() / 1000) % 1000000);
          t.created = new Date(clock());
          store.triggers.push(t);
          return Trigger(t);
        },
      };
      return b;
    },
    getProjectTriggers: () => store.triggers.map(Trigger),
    deleteTrigger(tr) { store.triggers = store.triggers.filter((t) => t.id !== tr.getUniqueId()); },
  };

  /* ---- console / Logger */
  const con = {
    log: (...a) => note('情報', a), info: (...a) => note('情報', a), warn: (...a) => note('警告', a), error: (...a) => note('エラー', a),
  };
  const Logger = { log: (...a) => note('情報', a) };

  const ctx = vm.createContext({
    Date: GasDate, console: con, Logger, SpreadsheetApp, GmailApp, PropertiesService, ScriptApp,
    Session: { getScriptTimeZone: () => tz },
    Utilities: { formatDate, sleep: () => {} },
  });
  const src = path.join(root, 'src');
  for (const f of fs.readdirSync(src).filter((x) => x.endsWith('.js')).sort()) {
    vm.runInContext(fs.readFileSync(path.join(src, f), 'utf8'), ctx, { filename: 'src/' + f });
  }

  return {
    ctx, log, store, tz, clock,
    /** 関数を 1 回実行する（Apps Script のエディタの「実行」と同じく、開始・完了・エラーを記録） */
    call(fn, ...args) {
      if (typeof ctx[fn] !== 'function') throw new Error(`関数「${fn}」がありません`);
      log.push({ at: new Date(clock()), level: 'お知らせ', text: '実行開始' });
      try {
        const r = ctx[fn](...args);
        log.push({ at: new Date(clock()), level: 'お知らせ', text: '実行完了' });
        return r;
      } catch (e) {
        const at = (String(e.stack).match(/src\/[\w.]+:\d+/) || [''])[0];
        log.push({ at: new Date(clock()), level: 'エラー', text: `${String(e.message).replace(/^Exception: /, 'Exception: ')}${at ? `（${at}）` : ''}` });
        throw e;
      }
    },
    save() {
      writeJson(path.join(data, 'mailbox.json'), store.mailbox);
      writeJson(path.join(data, 'spreadsheet.json'), store.spreadsheet);
      writeJson(path.join(data, 'properties.json'), store.properties);
      writeJson(path.join(data, 'triggers.json'), store.triggers);
      writeJson(path.join(data, 'outbox.json'), store.outbox);
    },
  };
}

/** 時間主導型のトリガーの次の実行（日本時間で表示する） */
function nextRun(t, now) {
  if (t.every && t.every.minutes) {
    const step = t.every.minutes * 60 * 1000;
    return { from: new Date(Math.ceil((now + 1) / step) * step) };
  }
  if (t.every && t.every.hours) {
    const step = t.every.hours * 60 * 60 * 1000;
    return { from: new Date(Math.ceil((now + 1) / step) * step) };
  }
  // 毎日 atHour 時台（そのトリガーのタイムゾーンの暦で）
  const p = parts(new Date(now), t.tz);
  let from = zoned(t.tz, p.y, p.M, p.d, t.atHour, t.nearMinute || 0);
  if (from.getTime() <= now) {
    const q = parts(new Date(from.getTime() + DAY), t.tz);
    from = zoned(t.tz, q.y, q.M, q.d, t.atHour, t.nearMinute || 0);
  }
  return { from, to: t.nearMinute == null ? new Date(from.getTime() + 60 * 60 * 1000) : null };
}

module.exports = { load, formatDate, parts, zoned, nextRun, readJson, writeJson };
