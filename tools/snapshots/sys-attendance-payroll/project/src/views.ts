import type { Check } from './agreement36.ts';
import { OVER60, premiumPay } from './payroll.ts';
import type { DayRow, Row } from './report.ts';
import { addDays, addMonths, dateOf, hm } from './time.ts';
import type { ISODate, LocalDateTime } from './types.ts';

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const WEEK = '日月火水木金土';
const wd = (d: ISODate) => WEEK[new Date(`${d}T00:00Z`).getUTCDay()];
const jaDate = (d: ISODate) => `${Number(d.slice(0, 4))}年${Number(d.slice(5, 7))}月${Number(d.slice(8))}日（${wd(d)}）`;
const jaMonth = (m: string) => `${Number(m.slice(0, 4))}年${Number(m.slice(5))}月`;
const md = (d: ISODate) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;
const clock = (t: LocalDateTime, day: ISODate) => `${dateOf(t) !== day ? '翌' : ''}${Number(t.slice(11, 13))}:${t.slice(14, 16)}`;
const yen = (n: number) => '¥' + n.toLocaleString('ja-JP');
const dash = (min: number) => (min ? hm(min) : '—');
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

const CSS = `
*{box-sizing:border-box}body{margin:0;font:14px/1.6 "Segoe UI","Yu Gothic UI",Meiryo,sans-serif;color:#1f2937;background:#f3f5f8}
.top{display:flex;align-items:center;gap:28px;height:56px;padding:0 28px;background:#233047;color:#fff}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:15px}.brand small{font-weight:400;color:#a3b0c4;font-size:12px;margin-left:4px}
.mark{display:grid;place-items:center;width:28px;height:28px;border-radius:7px;background:#3b82c4;font-size:14px}
nav{display:flex;gap:4px;height:100%}nav a{display:flex;align-items:center;padding:0 16px;color:#c7d1df;text-decoration:none;border-bottom:3px solid transparent}
nav a.on{color:#fff;border-bottom-color:#3b82c4;font-weight:700}.today{margin-left:auto;color:#c7d1df;font-size:13px}
main{max-width:1560px;margin:0 auto;padding:24px 28px 60px}h1{font-size:22px;margin:0}h2{font-size:15px;margin:26px 0 10px}
.sub{color:#64748b;font-size:13px;margin:4px 0 18px}
.head{display:flex;align-items:flex-end;gap:16px;margin-bottom:18px}.head .actions{margin-left:auto;display:flex;gap:10px}
.cards{display:grid;grid-template-columns:repeat(6,1fr);gap:14px;margin-bottom:18px}
.card{background:#fff;border:1px solid #e1e7ef;border-radius:10px;padding:12px 16px}.card b{display:block;font-size:21px}.card span{color:#64748b;font-size:12.5px}.card small{color:#94a3b8;font-size:12px;margin-left:6px}
.card.over b{color:#c62828}.card.warn b{color:#b45309}
.panel{background:#fff;border:1px solid #e1e7ef;border-radius:10px;overflow:hidden}
table{width:100%;border-collapse:collapse}th{background:#f8fafc;color:#475569;font-size:12.5px;font-weight:600;text-align:left;padding:9px 12px;border-bottom:1px solid #e1e7ef;white-space:nowrap}
td{padding:8px 12px;border-bottom:1px solid #eef1f5;white-space:nowrap}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
tr.off td{color:#94a3b8}tr.hol td{background:#fdf6ec}tr.alert td{background:#fff5f5}
a{color:#2563eb}.badge{display:inline-block;padding:1px 9px;border-radius:99px;font-size:12px;font-weight:600;margin-right:6px}
.badge.ok{background:#e7f6ec;color:#1b7a3d}.badge.warn{background:#fff1d6;color:#9a5b00}.badge.over{background:#fde2e2;color:#b42318}
.plan{display:inline-block;min-width:44px;text-align:center;padding:0 8px;border-radius:6px;font-size:12px;background:#eef2f7;color:#475569}
.plan.夜勤{background:#e6e9fb;color:#3730a3}.plan.法休{background:#fdebd3;color:#9a3412}.plan.明け{background:#f1f5f9;color:#94a3b8}
.btn{display:inline-flex;align-items:center;gap:6px;height:38px;padding:0 18px;border-radius:8px;background:#3b82c4;color:#fff;font-weight:700;text-decoration:none}
.btn.line{background:#fff;color:#1f2937;border:1px solid #cbd5e1}
.note{color:#64748b;font-size:12.5px;margin-top:10px}
.crumbs{font-size:13px;color:#64748b;margin-bottom:6px}.crumbs a{color:#64748b}
.grid{display:grid;grid-template-columns:3fr 1fr;gap:18px;align-items:start}
`;

function layout(title: string, today: ISODate, body: string): string {
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>${esc(title)}｜勤怠・給与計算</title><style>${CSS}</style></head>
<body><header class="top"><div class="brand"><span class="mark">勤</span>勤怠・給与計算<small>サンプル介護ホーム（特別養護老人ホーム）</small></div>
<nav><a href="/attendance" class="on">月次の勤怠</a></nav><div class="today">${jaDate(today)}</div></header>
<main>${body}</main></body></html>`;
}

const badges = (checks: Check[], breakShort = 0): string => {
  const b = checks.map((c) => `<span class="badge ${c.level}">${esc(c.label)}</span>`);
  if (breakShort) b.push(`<span class="badge warn">休憩不足 ${breakShort} 日</span>`);
  return b.length ? b.join('') : '<span class="badge ok">OK</span>';
};

/** 月次の勤怠（全員） */
export function monthPage(today: ISODate, month: string, rows: Row[]): string {
  const over = rows.filter((r) => r.checks.some((c) => c.level === 'over')).length;
  const warn = rows.filter((r) => !r.checks.some((c) => c.level === 'over') && r.checks.length).length;
  const short = sum(rows.map((r) => r.days.filter((d) => d.breakShort).length));
  const body = rows.map(({ staff, days, t, records, checks }) => `<tr data-staff="${esc(staff.id)}">
<td><a href="/attendance/${esc(staff.id)}?month=${month}">${esc(staff.id)}</a></td><td class="staff-name">${esc(staff.name)}</td><td>${esc(staff.employment)}</td>
<td class="n">${t.days} 日</td><td class="n">${hm(t.work)}</td><td class="n ot">${dash(t.overtime)}</td><td class="n">${dash(Math.max(0, t.overtime - OVER60))}</td>
<td class="n">${dash(t.night)}</td><td class="n">${dash(t.holiday)}</td><td class="n year">${dash(sum(records.map((r) => r.overtime)))}</td>
<td class="checks">${badges(checks, days.filter((d) => d.breakShort).length)}</td></tr>`).join('');
  return layout(`${jaMonth(month)}の勤怠`, today, `
<div class="head"><div><h1>${jaMonth(month)}の勤怠</h1><p class="sub" style="margin-bottom:0">締め ${md(addDays(`${addMonths(month, 1)}-01`, -1))} ・ 36 協定の対象期間 2026/4/1〜2027/3/31（特別条項つき）</p></div>
<div class="actions"><a class="btn" href="/payroll.csv?month=${month}">給与ソフト用 CSV</a></div></div>
<div class="cards"><div class="card"><span>職員</span><b>${rows.length} 人</b></div><div class="card"><span>労働時間（合計）</span><b>${hm(sum(rows.map((r) => r.t.work)))}</b></div>
<div class="card"><span>時間外（合計）</span><b>${hm(sum(rows.map((r) => r.t.overtime)))}</b></div><div class="card over"><span>36 協定の上限超え</span><b>${over} 人</b></div>
<div class="card warn"><span>36 協定の注意</span><b>${warn} 人</b></div><div class="card warn"><span>休憩不足</span><b>${short} 日</b></div></div>
<div class="panel"><table><thead><tr><th>職員番号</th><th>氏名</th><th>区分</th><th class="n">出勤日数</th><th class="n">労働時間</th><th class="n">時間外</th><th class="n">うち 60 時間超</th><th class="n">深夜</th><th class="n">法定休日</th><th class="n">時間外（4 月から）</th><th>36 協定・休憩</th></tr></thead>
<tbody>${body}</tbody></table></div>
<p class="note">時間は打刻どおり 1 分単位で集計し、時間外・深夜・法定休日の月の合計だけ 30 分未満切り捨て・30 分以上切り上げ。36 協定の判定は丸める前の時間で。</p>`);
}

const dayRow = (d: DayRow): string => {
  const cls = d.breakShort ? 'alert' : d.holiday ? 'hol' : '';
  return `<tr data-date="${d.date}"${cls ? ` class="${cls}"` : ''}><td>${md(d.date)}（${wd(d.date)}）</td><td><span class="plan ${esc(d.plan)}">${esc(d.plan)}</span></td>
<td class="n">${clock(d.start, d.date)}</td><td class="n">${clock(d.end, d.date)}</td><td class="n">${dash(d.breakMin)}</td><td class="n">${hm(d.work)}</td>
<td class="n ot">${dash(d.overtime)}</td><td class="n">${dash(d.night)}</td><td class="n">${dash(d.holiday)}</td><td>${d.breakShort ? '<span class="badge warn">休憩不足</span>' : ''}</td></tr>`;
};

/** 職員ごとの勤怠（1 か月） */
export function staffPage(today: ISODate, month: string, row: Row): string {
  const { staff, days, t, records, checks } = row;
  const pay = premiumPay(staff, t);
  const avg = (n: number) => sum(records.slice(-n).map((r) => r.overtime + r.holiday)) / n;
  const recs = records.map((r) => `<tr><td>${Number(r.month.slice(5))}月</td><td class="n">${dash(r.overtime)}</td><td class="n">${dash(r.holiday)}</td><td class="n">${hm(r.overtime + r.holiday)}</td></tr>`).join('');
  const avgs = [2, 3, 4, 5, 6].filter((n) => n <= records.length).map((n) => `<tr><td>${n} か月平均</td><td class="n" colspan="3">${(avg(n) / 60).toFixed(1)} 時間</td></tr>`).join('');
  return layout(`${staff.id} ${jaMonth(month)}`, today, `
<div class="crumbs"><a href="/attendance?month=${month}">${jaMonth(month)}の勤怠</a> › ${esc(staff.id)}</div>
<div class="head"><div><h1>${esc(staff.id)} <span class="staff-name">${esc(staff.name)}</span></h1><p class="sub" style="margin-bottom:0">${esc(staff.employment)} ・ ${jaMonth(month)}</p></div>
<div class="actions">${badges(checks, days.filter((d) => d.breakShort).length)}</div></div>
<div class="cards"><div class="card"><span>出勤日数</span><b>${t.days} 日</b></div><div class="card"><span>労働時間</span><b>${hm(t.work)}</b></div>
<div class="card"><span>時間外</span><b>${hm(t.overtime)}<small>実 ${hm(t.actual.overtime)}</small></b></div><div class="card"><span>深夜</span><b>${hm(t.night)}</b></div>
<div class="card"><span>法定休日</span><b>${hm(t.holiday)}<small>実 ${hm(t.actual.holiday)}</small></b></div><div class="card"><span>割増賃金</span><b>${yen(pay.overtime + pay.night + pay.holiday)}</b></div></div>
<div class="grid"><div class="panel"><table><thead><tr><th>日付</th><th>予定</th><th class="n">出勤</th><th class="n">退勤</th><th class="n">休憩</th><th class="n">労働</th><th class="n">時間外</th><th class="n">深夜</th><th class="n">休日</th><th></th></tr></thead>
<tbody>${days.map(dayRow).join('')}</tbody></table></div>
<div class="panel"><table class="months"><thead><tr><th>36 協定</th><th class="n">時間外</th><th class="n">休日</th><th class="n">合計</th></tr></thead><tbody>${recs}${avgs}</tbody></table></div></div>`);
}

export const notFoundPage = (today: ISODate) => layout('見つかりません', today, '<h1>ページが見つかりません</h1>');
