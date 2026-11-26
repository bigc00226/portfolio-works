// 学習用と評価用にセッションを分ける

/** ランダムに分ける（評価用 15%） */
export function randomSplit(sessions, rate = 0.15) {
  let seed = 7;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const train = [], test = [];
  for (const s of sessions) (rnd() < rate ? test : train).push(s);
  return { train, test };
}

/** 日付で分ける：from より前で学習し、from から後（本番の「これから」）で評価する */
export function timeSplit(sessions, from) {
  return { train: sessions.filter((s) => s.day < from), test: sessions.filter((s) => s.day >= from) };
}
