/*
 * The stages of the video's project (project/ = the finished code): the mistakes as first written, then fixed in the
 * order of the video. Used by capture.js (to run the real code at each stage) and build-files.js (what VS Code shows /
 * types), so the code on screen is the code that ran.
 *
 *   0  as first written: kanji article numbers converted one character at a time (第十二条 → 102), no rule for
 *      amounts in kanji (金壱百万円), the clause checks without negation
 *   1  mistake 1 fixed: to_int reads 十・百・千 as units (十二 → 12, 二十一 → 21)
 *   2  mistake 2 fixed: a rule for amounts written in kanji / 大字 (金壱百万円・金参拾万円)
 *   3  mistake 3 fixed: negated() — 〜ない・〜ず on the predicate and 〜てはならない (but not 〜なければならない)
 *   4  the HTML report and the other tests (after a cut)
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const LAST = 4;

const NUMS_OK = 'KANJI = {"〇": 0, "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9}\nUNIT = {"十": 10, "百": 100, "千": 1000}\n';
const NUMS_BAD = 'NUMS = {"〇": "0", "一": "1", "二": "2", "三": "3", "四": "4", "五": "5", "六": "6", "七": "7", "八": "8", "九": "9", "十": "10"}\n';
const TOINT_OK = [
  'def to_int(s):',
  '    """算用数字（全角も）と漢数字（十二・二十一・百 …）を数に"""',
  '    if s[0] not in KANJI and s[0] not in UNIT:',
  '        return int(s.translate(FW))',
  '    total, n = 0, 0',
  '    for c in s:',
  '        if c in KANJI:',
  '            n = KANJI[c]',
  '        else:',
  '            total += (n or 1) * UNIT[c]',
  '            n = 0',
  '    return total + n',
  '',
].join('\n');
const TOINT_BAD = [
  'def to_int(s):',
  '    """算用数字（全角も）と漢数字を数に（漢数字は一字ずつ数字に置き換える）"""',
  '    return int("".join(NUMS.get(c, c) for c in s).translate(FW))',
  '',
].join('\n');

const AMOUNT = '    ("金額", re.compile(r"金[〇一二三四五六七八九十百千万億壱弐参拾萬]+円")),\n';

const NEG_BLOCK = [
  'def negated(tok):',
  '    """述語が打ち消されているか：〜ない・〜ず（述語にかかる助動詞）と 〜てはならない。〜なければならない（義務）は打ち消しではない"""',
  '    for c in tok.children:',
  '        fixed = {f.lemma_ for f in c.children if f.dep_ == "fixed"}',
  '        if c.dep_ == "aux" and c.lemma_ in ("ない", "ず", "ぬ") and "なる" not in fixed:',
  '            return True',
  '        if c.dep_ == "mark" and c.lemma_ == "て" and {"なる", "ない"} <= fixed:',
  '            return True',
  '    return False',
  '',
  '',
  '',
].join('\n');
/* the four rules: [as first written, with negation] */
const RULES = [
  ['    if preds(doc, {"賠償"}) and', '    if any(not negated(t) for t in preds(doc, {"賠償"})) and'],
  ['    if any(not {"甲", "乙"} <= subject(t) for t', '    if any(not negated(t) and not {"甲", "乙"} <= subject(t) for t'],
  ['    if preds(doc, {"更新", "延長"}) and', '    if any(not negated(t) for t in preds(doc, {"更新", "延長"})) and'],
  ['    if preds(doc, {"再委託"}) and', '    if any(not negated(t) for t in preds(doc, {"再委託"})) and'],
];

/**
 * text edits: the finished file holds the text of the highest stage; `v` maps a stage to the text from that stage on.
 * from: the file exists from that stage on.
 */
const EDITS = [
  { file: 'contract/split.py', v: { 0: NUMS_BAD, 1: NUMS_OK } },
  { file: 'contract/split.py', v: { 0: TOINT_BAD, 1: TOINT_OK } },
  { file: 'contract/mask.py', v: { 0: '', 2: AMOUNT } },
  { file: 'contract/checks.py', v: { 0: '', 3: NEG_BLOCK } },
  ...RULES.map(([bad, ok]) => ({ file: 'contract/checks.py', v: { 0: bad, 3: ok } })),
  ...['contract/report.py', 'tests/test_mask.py', 'tests/test_checks.py', 'tests/test_report.py'].map((file) => ({ file, from: LAST })),
];

function files() {
  const out = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(path.join(PROJECT, dir), { withFileTypes: true })) {
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (['__pycache__', '.pytest_cache', 'reports'].includes(e.name)) continue;
      if (e.isDirectory()) walk(rel); else out.push(rel);
    }
  })('');
  return out.sort();
}

const pick = (v, n) => v[Math.max(...Object.keys(v).map(Number).filter((k) => k <= n))];

/** the text of a file at stage n (null: the file does not exist yet) */
function text(file, n) {
  let s = fs.readFileSync(path.join(PROJECT, file), 'utf8').replace(/\r\n/g, '\n');
  for (const e of EDITS.filter((x) => x.file === file)) {
    if (e.from != null && n < e.from) return null;
    if (e.v) {
      const fin = pick(e.v, LAST);
      if (!s.includes(fin)) throw new Error(`stages: ${file} does not contain the finished text:\n${fin}`);
      s = s.replace(fin, () => pick(e.v, n));
    }
  }
  return s;
}

/** writes the project at stage n into the working folder (reports/ and .venv stay) */
function apply(n, work) {
  for (const f of files()) {
    const t = text(f, n);
    const dest = path.join(work, f);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, LAST, files, text, apply, NUMS_OK, NUMS_BAD, TOINT_OK, TOINT_BAD, AMOUNT, NEG_BLOCK, RULES };
