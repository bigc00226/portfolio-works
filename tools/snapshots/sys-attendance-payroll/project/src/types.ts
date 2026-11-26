/** 日付 'YYYY-MM-DD'・日時 'YYYY-MM-DDTHH:MM'（どちらも日本時間） */
export type ISODate = string;
export type LocalDateTime = string;

export type Staff = {
  id: string;
  name: string;
  employment: '正職員' | 'パート';
  hourly: number; // 割増賃金の基礎となる 1 時間あたりの賃金（円）
};

export type Punch = { staffId: string; at: LocalDateTime; kind: '出勤' | '休憩入' | '休憩戻' | '退勤' };

/** 1 回の勤務（出勤〜退勤）。date は出勤した日 */
export type Shift = {
  staffId: string;
  date: ISODate;
  start: LocalDateTime;
  end: LocalDateTime;
  breaks: [LocalDateTime, LocalDateTime][];
};

/** 1 日の集計（分） */
export type Day = {
  date: ISODate;
  start: LocalDateTime;
  end: LocalDateTime;
  work: number;
  breakMin: number;
  overtime: number; // 法定時間外（1 日 8 時間・1 週 40 時間を超えた分）
  night: number;    // 深夜（22:00〜5:00）
  holiday: number;  // 法定休日の労働
};

/** 1 か月の集計（分）。時間外・深夜・休日は月の合計を丸めた値、actual は丸める前 */
export type Totals = {
  days: number;
  work: number;
  overtime: number;
  night: number;
  holiday: number;
  actual: { overtime: number; holiday: number };
};

/** 36 協定の判定に使う月ごとの実績（分） */
export type MonthRecord = { month: string; overtime: number; holiday: number };
