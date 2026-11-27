/**
 * サンプル市 保育所等利用調整基準（架空）
 * 自治体が公開している一般的な利用調整基準を参考に、この開発用に作った架空の市の基準。実在の自治体の基準ではない。
 */
export const FISCAL_YEAR = 2027; // 2027 年度（2027 年 4 月 1 日入所）の一次選考

/** 基準指数：保護者 1 人ずつ。父母の合計が世帯の基準指数 */
export const BASE = {
  work: [ // 就労（月の就労時間）
    { minHours: 160, points: 50 },
    { minHours: 120, points: 45 },
    { minHours: 64, points: 40 },
    { minHours: 48, points: 30 },
  ],
  seeking: 20, // 求職中
  illness: 45, // 疾病・障害
  care: 40, // 親族の介護
  birth: 30, // 出産（前後 2 か月）
  study: 40, // 就学
  absent: 50, // ひとり親世帯の、いない方の保護者
} as const;

/** 調整指数：世帯ごと */
export const ADJUST = {
  singleParent: 10, // ひとり親世帯
  siblingEnrolled: 5, // きょうだいが希望の園に在園
  returnFromLeave: 3, // 育児休業からの復職
  unlicensedCare: 3, // 認可外の保育施設に預けて就労
  grandparentAtHome: -5, // 同居の祖父母（65 歳未満・就労していない）が保育できる
} as const;

export type Reason = 'work' | 'seeking' | 'illness' | 'care' | 'birth' | 'study';
export const REASONS: Record<Reason, string> = { work: '就労', seeking: '求職中', illness: '疾病・障害', care: '介護', birth: '出産', study: '就学' };
