// 開発用データベースを作り直す（職員・シフト・打刻・実績はすべて架空）
import { mkdir, readFile, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { addDays, fromMin, toMin } from '../src/time.ts';

const DIR = process.env.DATA_DIR ?? './data/pg';
const FROM = '2026-09-27'; // 10 月最初の週の日曜
const TO = '2026-11-02';

type Tpl = { start: string; end: string; rest?: [string, number] };
const SHIFT: Record<string, Tpl> = {
  早番: { start: '07:00', end: '16:00', rest: ['11:30', 60] },
  日勤: { start: '08:30', end: '17:30', rest: ['12:00', 60] },
  遅番: { start: '11:00', end: '20:00', rest: ['15:00', 60] },
  夜勤: { start: '22:00', end: '07:00', rest: ['02:00', 60] }, // 翌朝まで
};

// 番号, 氏名, 区分, 時間単価, 週のシフト（日〜土）, 退勤が遅れる分（最小, 最大）, 短時間勤務
const STAFF: [string, string, '正職員' | 'パート', number, string[], [number, number], Tpl?][] = [
  ['K001', '青木 美咲', '正職員', 1650, ['法休', '日勤', '夜勤', '明け', '遅番', '早番', '日勤'], [0, 20]],
  ['K002', '石井 健太', '正職員', 1780, ['休', '日勤', '日勤', '日勤', '日勤', '日勤', '法休'], [110, 150]],
  ['K003', '上田 葵', '正職員', 1600, ['日勤', '法休', '早番', '遅番', '休', '日勤', '早番'], [0, 30]],
  ['K004', '岡本 翔', '正職員', 1620, ['遅番', '早番', '法休', '日勤', '夜勤', '明け', '日勤'], [5, 45]],
  ['K005', '小川 由美', 'パート', 1150, ['法休', '短時間', '短時間', '短時間', '短時間', '短時間', '休'], [0, 5], { start: '09:00', end: '14:00' }],
  ['K006', '加藤 恵', 'パート', 1180, ['法休', '短時間', '休', '短時間', '休', '短時間', '短時間'], [0, 10], { start: '09:00', end: '15:30', rest: ['12:00', 45] }],
  ['K007', '木村 直樹', '正職員', 1850, ['法休', '日勤', '日勤', '日勤', '日勤', '日勤', '休'], [125, 160]],
  ['K008', '佐藤 陽菜', '正職員', 1640, ['夜勤', '明け', '日勤', '早番', '法休', '遅番', '日勤'], [0, 25]],
];

// シフト表の変更（人手不足で週 6 日目）と、いつもと違う勤務
const CHANGE: Record<string, string> = { 'K007 2026-10-10': '日勤', 'K007 2026-10-24': '日勤' };
const EXTRA: Record<string, Tpl> = {
  'K001 2026-10-13': { ...SHIFT['夜勤']!, end: '09:30' },                    // 急変対応で明けの 9:30 まで
  'K004 2026-10-20': SHIFT['日勤']!,                                          // 法定休日に呼び出し
  'K007 2026-10-18': SHIFT['日勤']!,                                          // 法定休日に呼び出し
  'K006 2026-10-21': { start: '09:00', end: '16:30', rest: ['12:00', 30] },   // 延長・休憩 30 分しか取れなかった
};

// 締めた月（4〜9 月）の [時間外, 法定休日]（時間）
const PAST: Record<string, [number, number][]> = {
  K001: [[11.2, 0], [9.5, 0], [12.4, 0], [14.1, 0], [10.3, 0], [12.6, 0]],
  K002: [[50.4, 0], [44.2, 0], [52.3, 0], [55.1, 0], [49.6, 0], [58.2, 0]],
  K003: [[6.4, 0], [8.1, 0], [7.2, 0], [9.3, 0], [8.4, 0], [7.5, 0]],
  K004: [[18.3, 8.1], [16.2, 0], [21.4, 8.2], [19.1, 0], [22.5, 8.1], [17.3, 0]],
  K005: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
  K006: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
  K007: [[40.2, 0], [45, 0], [50.1, 0], [62.3, 0], [60.2, 0], [80.4, 5.1]],
  K008: [[10.4, 0], [12.2, 0], [9.1, 0], [13.3, 0], [11.4, 0], [10.2, 0]],
};

// 再現できる乱数（mulberry32）
let state = 20261103;
const rand = (lo: number, hi: number) => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return lo + Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * (hi - lo + 1));
};
const at = (d: string, hhmm: string, plus = 0) => fromMin(toMin(`${d}T${hhmm}`) + plus).replace('T', ' ');

const schedules: [string, string, string][] = [];
const punches: [string, string, string][] = [];
for (const [id, , , , week, [lo, hi], part] of STAFF) {
  for (let d = FROM; d < TO; d = addDays(d, 1)) {
    const plan = CHANGE[`${id} ${d}`] ?? week[new Date(`${d}T00:00Z`).getUTCDay()]!;
    schedules.push([id, d, plan]);
    const tpl = EXTRA[`${id} ${d}`] ?? (plan === '短時間' ? part : SHIFT[plan]);
    if (!tpl) continue; // 明け・休・法休
    const next = (t: string) => (t < tpl.start ? addDays(d, 1) : d);
    const late = plan === '夜勤' || EXTRA[`${id} ${d}`] ? rand(0, 6) : rand(lo, hi);
    punches.push([id, at(d, tpl.start, -rand(0, 6)), '出勤']);
    if (tpl.rest) {
      const r0 = rand(0, 4), r1 = r0 + tpl.rest[1] + rand(0, 2);
      punches.push([id, at(next(tpl.rest[0]), tpl.rest[0], r0), '休憩入'], [id, at(next(tpl.rest[0]), tpl.rest[0], r1), '休憩戻']);
    }
    punches.push([id, at(next(tpl.end), tpl.end, late), '退勤']);
  }
}

await rm(DIR, { recursive: true, force: true });
await mkdir(dirname(DIR), { recursive: true });
const db = new PGlite(DIR);
await db.exec(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
await db.transaction(async (tx) => {
  for (const [id, name, employment, hourly] of STAFF) await tx.query('INSERT INTO staff VALUES ($1, $2, $3, $4)', [id, name, employment, hourly]);
  await tx.exec(`INSERT INTO schedules VALUES ${schedules.map(([s, d, p]) => `('${s}', '${d}', '${p}')`).join(',')}`);
  await tx.exec(`INSERT INTO punches (staff_id, at, kind) VALUES ${punches.map(([s, a, k]) => `('${s}', '${a}', '${k}')`).join(',')}`);
  for (const [id, months] of Object.entries(PAST)) {
    for (const [i, [ot, hol]] of months.entries()) {
      await tx.query('INSERT INTO monthly_records VALUES ($1, $2, $3, $4)', [id, `2026-${String(4 + i).padStart(2, '0')}`, Math.round(ot * 60), Math.round(hol * 60)]);
    }
  }
});

const count = async (table: string) => (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`)).rows[0]!.n.toLocaleString('ja-JP');
console.log(`データベースを作り直しました（${DIR}）`);
console.log(`  職員            ${await count('staff')} 人`);
console.log(`  シフト表        ${await count('schedules')} 日分（${FROM} 〜 ${addDays(TO, -1)}）`);
console.log(`  打刻            ${await count('punches')} 件`);
console.log(`  締めた月の実績  ${await count('monthly_records')} 件（2026-04 〜 2026-09）`);
await db.close();
