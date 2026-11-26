const dt = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

/** 日本時間の「11/10 16:42」 */
export const when = (d: Date | string) => dt.format(new Date(d));

/** 金額：¥1,000,000 */
export const yen = (n: number) => `¥${n.toLocaleString('ja-JP')}`;
