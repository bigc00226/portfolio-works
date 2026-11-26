/** 日本時間の "HH:mm" */
const fmt = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' });
export const clock = (d: Date) => fmt.format(d);

const WEEK = '日月火水木金土';

/** "2026-11-05" → "11月5日（木）" */
export function dayLabel(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${m}月${d}日（${WEEK[w]}）`;
}

/** "2026-11-05" に days 日を足した日付 */
export function addDays(date: string, days: number) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** 曜日（0 = 日曜） */
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
