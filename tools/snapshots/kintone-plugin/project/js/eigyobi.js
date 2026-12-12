/**
 * 営業日の計算（画面のスクリプトと、node:test のテストで同じファイルを使う）
 *   営業日でない日：土日・国民の祝日（js/holidays.js）
 *   日付は日付フィールドの値と同じ 'YYYY-MM-DD'（日本時間の日付）
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./holidays.js'));
  } else {
    root.Eigyobi = factory(root.HOLIDAYS);
  }
})(this, (HOLIDAYS) => {
  'use strict';

  /** Date → 'YYYY-MM-DD'（その日の日本時間の日付） */
  function toKey(d) {
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  /** 'YYYY-MM-DD' → その日の 0 時（日本時間） */
  function fromKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  /** 会社の休業日（設定の 1 行に 1 日か「開始〜終了」）を日付の Set に。〜は ～ や ~ でもよい */
  function closedDays(text) {
    const days = new Set();
    for (const line of String(text || '').split('\n')) {
      if (!line.trim()) continue;
      const [from, to = from] = line.trim().split(/[〜～~]/);
      for (let d = fromKey(from); toKey(d) <= to; d.setDate(d.getDate() + 1)) {
        days.add(toKey(d));
      }
    }
    return days;
  }

  function isBusinessDay(d, closed) {
    const w = d.getDay();
    if (w === 0 || w === 6) return false;
    const key = toKey(d);
    return !HOLIDAYS[key] && !closed.has(key);
  }

  /** start の次の営業日から数えて n 営業日目（start の日は数えない） */
  function addBusinessDays(start, n, closed = new Set()) {
    const d = fromKey(start);
    let left = n;
    while (left > 0) {
      d.setDate(d.getDate() + 1);
      if (isBusinessDay(d, closed)) left--;
    }
    return toKey(d);
  }

  return { toKey, fromKey, closedDays, isBusinessDay, addBusinessDays };
});
