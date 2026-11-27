/*
 * The stages of the video's project (project/ = the finished code laid over the Laravel 13 skeleton) — the three
 * mistakes as first written, then fixed in the order of the video. Used by capture.js (to run the real app at each
 * stage) and build-files.js (what VS Code shows and types), so the code on screen is the code that ran.
 *
 *   0  as first written: the month's length taken from today (now()->daysInMonth: November = 30 days, whatever the
 *      move-out month), the years lived cut to whole years ((int) diffInYears × 12), the balance shown as 返還額 even
 *      when it is negative
 *   1  mistake 1 fixed: the days of the move-out month ($moveOut->daysInMonth)
 *   2  mistake 2 fixed: months lived, a part month counted as a whole one (in the tenant's favour)
 *   3  mistake 3 fixed: refund() / charge() on the result, 追加請求額 when the deposit is not enough, and its test
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');

const BASE_OK = '            $base = $moveOut->daysInMonth;';
const BASE_BAD = '            $base = now()->daysInMonth;';
const MONTHS_OK = [
  '        // 経過月数（1 か月に満たない端数は切り上げ＝借主に有利な側）',
  '        $months = ($moveOut->year - $from->year) * 12 + $moveOut->month - $from->month;',
  '        if ($moveOut->day > $from->day) {',
  '            $months++;',
  '        }',
].join('\n');
const MONTHS_BAD = [
  '        // 経過年数（月にする）',
  '        $months = (int) $from->diffInYears($moveOut) * 12;',
].join('\n');
const METHODS = [
  '',
  '    /** 返還額（敷金で足りないときは 0） */',
  '    public function refund(): int',
  '    {',
  '        return max(0, $this->balance);',
  '    }',
  '',
  '    /** 追加請求額（敷金で足りない分） */',
  '    public function charge(): int',
  '    {',
  '        return max(0, -$this->balance);',
  '    }',
].join('\n');
const CTOR_END = '    ) {}';
const BALANCE_OK = [
  '@if ($s->charge() > 0)',
  '    <tr class="total charge"><th>追加請求額（敷金で足りない分）</th><td class="num">{{ number_format($s->charge()) }} 円</td></tr>',
  '@else',
  '    <tr class="total"><th>返還額</th><td class="num">{{ number_format($s->refund()) }} 円</td></tr>',
  '@endif',
].join('\n');
const BALANCE_BAD = '<tr class="total"><th>返還額</th><td class="num">{{ number_format($s->balance) }} 円</td></tr>';
const TEST_CHARGE = [
  '',
  '',
  "it('敷金で足りないときは追加請求（返還額をマイナスにしない）', function () {",
  "    $this->get('/move-outs/2')",
  '        ->assertOk()',
  "        ->assertSee('追加請求額')",
  "        ->assertSee('44,251 円')",
  "        ->assertDontSee('-44,251');",
  '});',
].join('\n');

/** file → [[the fix number, finished text, as first written]…] (a later fix is undone first) */
const VARIANTS = {
  'app/Settlement/DailyRent.php': [[1, BASE_OK, BASE_BAD]],
  'app/Settlement/RestorationShare.php': [[2, MONTHS_OK, MONTHS_BAD]],
  'app/Settlement/Settlement.php': [[3, CTOR_END + '\n' + METHODS, CTOR_END]],
  'resources/views/move-outs/_balance.blade.php': [[3, BALANCE_OK, BALANCE_BAD]],
  'tests/Feature/SettlementTest.php': [[3, '});' + TEST_CHARGE, '});']],
};
const ADDED = {};

const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8').replace(/\r\n/g, '\n');

/** the text of a project file at a stage (null: the file does not exist yet) */
function text(p, stage) {
  if (ADDED[p] && stage < ADDED[p]) return null;
  let s = finished(p);
  for (const [fix, ok, bad] of [...(VARIANTS[p] || [])].sort((a, b) => b[0] - a[0])) {
    if (stage >= fix) continue;
    const at = s.lastIndexOf(ok);
    if (at < 0) throw new Error(`stages: "${ok.slice(0, 50)}…" not in ${p}`);
    s = s.slice(0, at) + bad + s.slice(at + ok.length);
  }
  return s;
}

/** every file of the overlay (posix paths) */
function files(dir = PROJECT, base = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...files(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out.sort();
}

/** writes the overlay at `stage` into the Laravel project (vendor, .env, the database stay) */
function apply(stage, work) {
  for (const p of files()) {
    const t = text(p, stage);
    const dest = path.join(work, p);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, VARIANTS, ADDED, BASE_OK, BASE_BAD, MONTHS_OK, MONTHS_BAD, METHODS, BALANCE_OK, BALANCE_BAD, TEST_CHARGE, text, files, apply, finished };

if (require.main === module) {
  // self-check: every stage can be made, and prints the variants of stage 0
  for (const s of [0, 1, 2, 3]) for (const p of Object.keys(VARIANTS)) text(p, s);
  console.log(text('app/Settlement/RestorationShare.php', 0).split('\n').slice(24, 34).join('\n'));
}
