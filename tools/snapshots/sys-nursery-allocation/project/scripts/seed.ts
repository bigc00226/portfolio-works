import { db } from '../server/db/client.ts';
import { children, decisions, households, nurseries, seats } from '../server/db/schema.ts';
import type { Guardian } from '../shared/score.ts';

// 開発用データ（すべて架空）：サンプル市の 4 園と、2027 年 4 月入所の申込（21 世帯・22 人）
const NURSERIES = [
  { id: 'N1', name: 'サンプル中央保育園', kind: '公立' },
  { id: 'N2', name: 'サンプル北保育園', kind: '公立' },
  { id: 'N3', name: 'みほん保育園', kind: '私立' },
  { id: 'N4', name: 'みほん南保育園', kind: '私立' },
];
// 4 月の受け入れ可能数（0〜5 歳児クラス）
const SEATS: Record<string, number[]> = { N1: [2, 2, 1, 0, 1, 0], N2: [2, 2, 1, 1, 0, 0], N3: [3, 2, 1, 1, 0, 1], N4: [2, 1, 1, 0, 1, 0] };

const work = (role: string, hours: number): Guardian => ({ role, reason: 'work', hours });
const as = (role: string, reason: Guardian['reason']): Guardian => ({ role, reason });
type Kid = [name: string, birth: string, appliedOn: string, prefs: string[], together?: boolean];
type Flags = { singleParent?: boolean; siblingEnrolled?: boolean; returnFromLeave?: boolean; unlicensedCare?: boolean; grandparentAtHome?: boolean };
const HOUSEHOLDS: [string, Guardian[], Flags, number, Kid[]][] = [
  ['H01', [work('父', 160), work('母', 160)], {}, 152000, [['山本 ゆい', '2025-07-15', '2026-10-03', ['N1', 'N2', 'N3']]]],
  ['H02', [work('母', 160)], { singleParent: true }, 41000, [['佐藤 はると', '2026-05-20', '2026-10-05', ['N1', 'N3']]]],
  ['H03', [work('父', 160)], { singleParent: true }, 63000, [['鈴木 めい', '2024-08-20', '2026-10-07', ['N1', 'N3']]]],
  ['H04', [work('父', 160), work('母', 120)], { siblingEnrolled: true }, 98000, [['高橋 そうた', '2025-11-20', '2026-10-08', ['N2', 'N1']]]],
  ['H05', [work('父', 160), as('母', 'seeking')], {}, 120000, [['田中 ひな', '2026-04-10', '2026-10-09', ['N3', 'N4']]]],
  ['H06', [work('父', 120), work('母', 120)], { returnFromLeave: true }, 87000, [['伊藤 いつき', '2026-07-08', '2026-10-10', ['N1', 'N2', 'N4']]]],
  // きょうだい同時入所の希望（0 歳と 2 歳）
  ['H07', [work('父', 160), work('母', 160)], {}, 132000, [
    ['渡辺 りこ', '2026-06-12', '2026-10-12', ['N1', 'N2', 'N3'], true],
    ['渡辺 ゆうと', '2024-10-03', '2026-10-12', ['N1', 'N2', 'N3'], true],
  ]],
  ['H08', [work('父', 160), as('母', 'illness')], {}, 76000, [['中村 さな', '2023-12-01', '2026-10-14', ['N2', 'N3']]]],
  ['H09', [work('父', 64), work('母', 64)], { grandparentAtHome: true }, 54000, [['小林 あおい', '2025-09-30', '2026-10-15', ['N1', 'N2', 'N3', 'N4']]]],
  ['H10', [work('父', 160), work('母', 120)], {}, 140000, [['加藤 れん', '2026-08-25', '2026-10-16', ['N1', 'N2']]]],
  ['H11', [work('父', 120), work('母', 120)], { siblingEnrolled: true }, 61000, [['吉田 こはる', '2025-05-05', '2026-10-17', ['N4', 'N1']]]],
  ['H12', [work('母', 120)], { singleParent: true }, 22000, [['山田 みお', '2025-12-24', '2026-10-18', ['N1', 'N2']]]],
  ['H13', [work('父', 160), as('母', 'birth')], {}, 110000, [['佐々木 そら', '2024-11-11', '2026-10-20', ['N2', 'N4']]]],
  ['H14', [work('父', 160), work('母', 48)], { unlicensedCare: true }, 93000, [['山口 ゆな', '2026-02-14', '2026-10-21', ['N3', 'N1']]]],
  ['H15', [work('父', 160), work('母', 160)], {}, 175000, [['松本 かいと', '2026-09-01', '2026-10-22', ['N1', 'N3']]]],
  ['H16', [as('父', 'care'), work('母', 120)], {}, 69000, [['井上 つむぎ', '2024-01-20', '2026-10-24', ['N3', 'N2']]]],
  ['H17', [work('父', 160), as('母', 'study')], {}, 58000, [['木村 あさひ', '2025-08-08', '2026-10-27', ['N2', 'N3', 'N1']]]],
  ['H18', [work('父', 160), work('母', 160)], { grandparentAtHome: true }, 160000, [['林 ことね', '2025-02-28', '2026-10-29', ['N4', 'N2']]]],
  ['H19', [work('父', 120), as('母', 'seeking')], {}, 35000, [['斎藤 はるき', '2026-07-30', '2026-11-02', ['N1', 'N2']]]],
  ['H20', [work('父', 160), work('母', 64)], { returnFromLeave: true }, 99000, [['清水 えま', '2022-10-10', '2026-11-05', ['N1', 'N4']]]],
  ['H21', [work('父', 160), work('母', 120)], { siblingEnrolled: true }, 120000, [['森 あおと', '2026-05-30', '2026-11-09', ['N2', 'N1']]]],
];

await db.delete(decisions);
await db.delete(children);
await db.delete(households);
await db.delete(seats);
await db.delete(nurseries);
await db.insert(nurseries).values(NURSERIES);
const rows = Object.entries(SEATS).flatMap(([nurseryId, v]) => v.map((vacancies, classAge) => ({ nurseryId, classAge, vacancies })));
await db.insert(seats).values(rows);
let no = 0;
for (const [id, guardians, flags, incomeTax, kids] of HOUSEHOLDS) {
  await db.insert(households).values({ id, guardians, incomeTax, ...flags });
  for (const [name, birth, appliedOn, prefs, together] of kids) {
    no++;
    await db.insert(children).values({ id: `C${String(no).padStart(3, '0')}`, householdId: id, receiptNo: no, name, birth, appliedOn, prefs, together: !!together });
  }
}
console.log(`園 ${NURSERIES.length}・受け入れ可能数 ${rows.reduce((s, r) => s + r.vacancies, 0)} 人分・世帯 ${HOUSEHOLDS.length}・申込 ${no} 人`);
await db.$client.end();
