/** 端末に表を出すときの幅（半角 1・全角 2） */
const width = (s: string) => [...s].reduce((w, c) => w + (/[\x20-\x7e｡-ﾟ]/.test(c) ? 1 : 2), 0);
export const pad = (s: string, w: number) => s + ' '.repeat(Math.max(0, w - width(s)));
export const padStart = (s: string, w: number) => ' '.repeat(Math.max(0, w - width(s))) + s;

/** 円（整数）の 3 桁区切り */
export const yen = (n: number) => n.toLocaleString('ja-JP');
