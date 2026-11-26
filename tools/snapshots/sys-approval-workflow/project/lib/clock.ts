/**
 * アプリの「今」。開発中は APP_CLOCK（.env.development.local）の時刻から進む時計にして、申請・承認の日時と
 * 「今日」（代理の判定）をそろえる。未設定なら実際の時刻
 */
const g = globalThis as typeof globalThis & { __clockOffset?: number };
g.__clockOffset ??= process.env.APP_CLOCK ? Date.parse(process.env.APP_CLOCK) - Date.now() : 0;

export const now = () => new Date(Date.now() + (g.__clockOffset ?? 0));

/** 日本時間の日付（YYYY-MM-DD） */
export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(now());

/** 開発用：時計を合わせる（app/api/dev/clock） */
export function setClock(iso: string) {
  g.__clockOffset = Date.parse(iso) - Date.now();
}
