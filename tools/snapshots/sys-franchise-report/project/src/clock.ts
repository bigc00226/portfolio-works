/**
 * アプリの時計。開発・デモでは APP_NOW か POST /dev/clock で合わせた時刻から進む（本番は実際の時刻）
 */
let offset = process.env.APP_NOW ? Date.parse(process.env.APP_NOW) - Date.now() : 0;

export const clock = {
  now: () => new Date(Date.now() + offset),
  set: (at: string) => {
    offset = Date.parse(at) - Date.now();
  },
};

/** 日本の今日（YYYY-MM-DD） */
export const today = () => clock.now().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
