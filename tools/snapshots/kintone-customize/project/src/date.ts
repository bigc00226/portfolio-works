/** 日付フィールドの値（YYYY-MM-DD）は、日本の日付の文字列のまま比べる */
const JST = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' });

/** 今日（日本時間）の YYYY-MM-DD */
export function todayJst(now: Date = new Date()): string {
  return JST.format(now);
}

/** その日付が今日より前か（今日は過去ではない） */
export function isPast(date: string, today: string = todayJst()): boolean {
  return date < today;
}
