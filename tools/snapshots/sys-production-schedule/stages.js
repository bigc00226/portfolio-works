/*
 * The stages of the video's project (project/ = the finished code): the three mistakes as first written, then fixed in
 * the order of the video. Used by capture.js (to run the real project at each stage) and build-files.js (what VS Code
 * shows / types), so the code on screen is the code that ran.
 *
 *   0  as first written: WorkCalendar.AddWork() adds the work time to the clock (NextWorking(start) + work), so an
 *      operation runs through the lunch break and past the end of the shift;
 *      Scheduler: Place() books the operation as it computes it, and Add() calls it for every machine of the process
 *      (Select … MinBy) → an operation of the lathes is booked on both NL-1 and NL-2;
 *      Promiser.Answer() answers the completion date when the inquiry is made first (before every other order)
 *   1  mistake 1 fixed: AddWork() walks the working periods (breaks, nights and holidays are not counted)
 *   2  mistake 2 fixed: Try() only computes; Add() books the machine that finishes first
 *   3  mistake 3 fixed: the answer is the first working day that, planned by the same rule (due date order) with the
 *      inquiry due that day, makes no order late
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const CAL = 'src/SeisanPlan.Core/WorkCalendar.cs', SCH = 'src/SeisanPlan.Core/Scheduler.cs', PRO = 'src/SeisanPlan.Core/Promise.cs';

const ADD_WORK_OK = [
  '        foreach (var (s, e) in PeriodsFrom(start))',
  '        {',
  '            var from = s > start ? s : start;',
  '            if (from + work <= e) return from + work;',
  '            work -= e - from;',
  '        }',
  '        throw new InvalidOperationException("1 年先まで稼働日がありません");',
].join('\n');
const ADD_WORK_BAD = '        return NextWorking(start) + work;';

const SELECT_OK = '                .Select(m => Try(plan, m, order, step, ready))';
const SELECT_BAD = '                .Select(m => Place(plan, m, order, step, ready))';
const BOOK_OK = '                .MinBy(b => b.End)!;\n            plan.Add(b);\n            ready = b.End;';
const BOOK_BAD = '                .MinBy(b => b.End)!;\n            ready = b.End;';
const TRY_OK = '    /// <summary>設備 m で始めた場合の段取り・加工の時刻（予定にはまだ入れない）</summary>\n    Booking Try(';
const TRY_BAD = '    /// <summary>設備 m に割り付ける（段取りはその設備で直前に加工した品目で決まる）</summary>\n    Booking Place(';
const RET_OK = '        return new Booking(order.No, order.ItemCode, step.Seq, step.Process, m.Code, setupStart, start, end, (int)setup.TotalMinutes);';
const RET_BAD = [
  '        var b = new Booking(order.No, order.ItemCode, step.Seq, step.Process, m.Code, setupStart, start, end, (int)setup.TotalMinutes);',
  '        plan.Add(b);',
  '        return b;',
].join('\n');

const ANSWER_OK = [
  '        // いま遅れている注文は、回答のせいではないので数えない',
  '        var lateNow = scheduler.Run(orders, from).Late(orders).Select(o => o.No).ToHashSet();',
  '        var notes = new List<string>();',
  '        var first = new Plan(from);',
  '        scheduler.Add(first, inquiry);',
  '        var day = DateOnly.FromDateTime(first.Completion(inquiry.No)!.Value);',
  '        for (var n = 0; n < 120; n++, day = day.AddDays(1))',
  '        {',
  '            if (!calendar.IsWorkday(day)) continue;',
  '            var trial = new Order { No = inquiry.No, ItemCode = inquiry.ItemCode, Qty = inquiry.Qty, Due = day };',
  '            var plan = scheduler.Run([.. orders, trial], from);',
  '            var late = plan.Late([.. orders, trial]).Where(o => !lateNow.Contains(o.No)).Select(o => o.No).ToList();',
  '            if (late.Count == 0) return new(day, plan.Completion(trial.No)!.Value, notes);',
  '            notes.Add($"{day:M/d}：{string.Join("・", late)} が遅れる");',
  '        }',
  '        throw new InvalidOperationException("120 日先まで回答できる日がありません");',
].join('\n');
const ANSWER_BAD = [
  '        // 新しい注文を先に割り付けて、残りを納期順に',
  '        var plan = new Plan(from);',
  '        scheduler.Add(plan, inquiry);',
  '        foreach (var o in orders.OrderBy(o => o.Due).ThenBy(o => o.No))',
  '            scheduler.Add(plan, o);',
  '        var done = plan.Completion(inquiry.No)!.Value;',
  '        var day = DateOnly.FromDateTime(done);',
  '        while (!calendar.IsWorkday(day)) day = day.AddDays(1);   // 回答は稼働日（出荷できる日）に',
  '        return new(day, done, []);',
].join('\n');
const PROMISER_OK = '/// <summary>納期回答：引合い（品目・数量）を、いまの注文を遅らせずに納められるいちばん早い日</summary>';
const PROMISER_BAD = '/// <summary>納期回答：引合い（品目・数量）をいつまでに作れるか</summary>';

/** file → [[the fix number, finished text, as first written]…] (a later fix is undone first) */
const VARIANTS = {
  [CAL]: [[1, ADD_WORK_OK, ADD_WORK_BAD]],
  [SCH]: [[2, SELECT_OK, SELECT_BAD], [2, BOOK_OK, BOOK_BAD], [2, TRY_OK, TRY_BAD], [2, RET_OK, RET_BAD]],
  [PRO]: [[3, ANSWER_OK, ANSWER_BAD], [3, PROMISER_OK, PROMISER_BAD]],
};

const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');

/** the text of a project file at a stage */
function text(p, stage) {
  let s = finished(p);
  const vs = (VARIANTS[p] || []).map((v, i) => [...v, i]).sort((a, b) => b[0] - a[0] || b[3] - a[3]);
  for (const [fix, ok, bad] of vs) {
    if (stage >= fix) continue;
    if (!s.includes(ok)) throw new Error(`stages: "${ok.slice(0, 60)}…" not in ${p} (stage ${stage})`);
    s = s.replace(ok, () => bad);
  }
  return s;
}

/** every source file of the project (posix paths; bin / obj / the database are not sources) */
function files(dir = PROJECT, base = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['bin', 'obj', '.vs'].includes(e.name) || /\.db(-shm|-wal)?$/.test(e.name)) continue;
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...files(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out.sort();
}

/** writes the project at `stage` into the working folder (sources only; bin / obj / the database stay) */
function apply(stage, work) {
  for (const p of files()) {
    const t = text(p, stage);
    const dest = path.join(work, p);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
  }
}

module.exports = {
  PROJECT, CAL, SCH, PRO, VARIANTS, ADD_WORK_OK, ADD_WORK_BAD, SELECT_OK, SELECT_BAD, BOOK_OK, BOOK_BAD, TRY_OK, TRY_BAD,
  RET_OK, RET_BAD, ANSWER_OK, ANSWER_BAD, PROMISER_OK, PROMISER_BAD, text, files, apply, finished,
};
