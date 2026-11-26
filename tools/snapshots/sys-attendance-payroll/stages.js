// The stages of the project (project/) as the video goes through them — shared by capture.js (which writes each stage
// into the work folder and runs it) and by the video (js/project-src.js carries the same data and function).
//
//   stage 0  the code as typed in the video, with its three mistakes
//   stage 1  時間外を日ごとに 15 分単位で切り捨てていた → 月の合計を 30 分単位で（基発 150 号）
//   stage 2  36 協定「月 100 時間未満」を「100 時間を超えたら」で判定していた → 100 時間ちょうども上限超え
//   stage 3  日をまたぐ夜勤を日付ごとに分けていた → 始業時刻の日の 1 日として数える ＋ そのテスト = project/ as it is
// start: stage 0 without the parts the video types (the project as it was when the video begins).

/** a mistake: `good` (in project/) is `bad` before stage `n` */
const BUGS = [
  {
    n: 1, file: 'src/worktime.ts',
    good: '    overtime: round30(overtime),\n',
    bad: '    overtime: sum(days.map((d) => Math.floor(d.overtime / 15) * 15)), // 15 分単位で切り捨て\n',
  },
  { n: 2, file: 'src/agreement36.ts', good: '  if (total(cur) >= LIMIT.monthTotal)', bad: '  if (total(cur) > LIMIT.monthTotal)' },
  {
    n: 3, file: 'src/worktime.ts',
    good: '      const date = s.date; // 日をまたぐ勤務も、始業時刻の日の 1 日\n',
    bad: '      const date = dateAt(m); // 日付ごとに集計\n',
  },
  {
    n: 3, file: 'test/worktime.test.ts',
    good: "\ntest('日をまたぐ夜勤は始業日の 1 日（急変対応で 9:30 まで）', () => {\n  const days = classify([shift('2026-10-13', '22:00', '09:30', ['02:00', '03:00'])], noHoliday);\n  assert.deepEqual(days.map((d) => [d.date, d.work, d.overtime, d.night]), [['2026-10-13', 630, 150, 360]]);\n});\n",
    bad: '',
  },
];

/** typed in the video: the text from `from` through `through` (stage-0 text), not there before */
const TYPED = [
  { file: 'src/worktime.ts', from: '    for (let m = toMin(s.start), end = toMin(s.end); m < end; m++) {\n', through: '      else week.set(w, (week.get(w) ?? 0) + 1);\n    }\n' },
  { file: 'src/agreement36.ts', from: '  const times = records.filter(', through: "label: `${n} か月平均 ${h(avg)} 時間（80 時間以内）` }); break; }\n  }\n" },
  { file: 'src/worktime.ts', from: '  return {\n    days: days.length,\n', through: '    actual: { overtime, holiday },\n  };\n' },
];

/** the files (path → text, as in project/) at a stage */
function atStage(files, stage, start) {
  const out = Object.assign({}, files);
  for (const b of BUGS) {
    if (b.n <= stage) continue;
    if (out[b.file].indexOf(b.good) < 0) throw new Error('stage ' + stage + ': ' + b.file + ' has no ' + JSON.stringify(b.good));
    out[b.file] = out[b.file].replace(b.good, b.bad);
  }
  if (start) {
    for (const t of TYPED) {
      const text = out[t.file], a = text.indexOf(t.from), b = text.indexOf(t.through, a);
      if (a < 0 || b < 0) throw new Error('typed part not found in ' + t.file);
      out[t.file] = text.slice(0, a) + text.slice(b + t.through.length);
    }
  }
  return out;
}

/** the text the video types for TYPED[i] (as it is at stage 0) */
function typedText(files, i) {
  const t = TYPED[i], text = atStage(files, 0)[t.file];
  const a = text.indexOf(t.from), b = text.indexOf(t.through, a);
  return text.slice(a, b + t.through.length);
}

if (typeof module !== 'undefined') module.exports = { BUGS, TYPED, atStage, typedText };
