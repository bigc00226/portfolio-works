/** アプリの時計。開発・デモでは POST /api/dev/clock で合わせた時刻から進む（本番は実際の時刻） */
let offset = 0;

export const clock = {
  now: () => new Date(Date.now() + offset),
  set: (at: string) => {
    offset = Date.parse(at) - Date.now();
  },
};
