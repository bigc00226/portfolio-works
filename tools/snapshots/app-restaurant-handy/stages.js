/*
 * The stages of the video's project (project/ = the finished code): the three mistakes as first written, then fixed in
 * the order of the video. Used by capture.js (to run the real project at each stage) and build-files.js (what VS Code
 * shows / types), so the code on screen is the code that ran.
 *
 *   0  as first written: AllYouCanDrink.Window() counts the 90 minutes from the time the 飲み放題 was ordered (a party's
 *      course and 飲み放題 are entered when the table is prepared, before the guests start);
 *      Billing.Split() rounds each share to 100 yen, so the shares do not add up to the bill;
 *      two terminals on the same table: the check a terminal opened is saved whole (Lines is a JSON column) and
 *      Version is counted up but is not a concurrency token → the other terminal's order is overwritten
 *   1  mistake 1 fixed: the window starts at DrinksStartedAt (乾杯)
 *   2  mistake 2 fixed: shares floored to 100 yen, the rest to the organiser (幹事)
 *   3  mistake 3 fixed: Version is a concurrency token; on DbUpdateConcurrencyException the check is read again and
 *      only this terminal's order is added again
 *   4  the Android build: MenuItem is ambiguous in the MAUI app (its implicit usings bring Microsoft.Maui.Controls,
 *      which has a MenuItem too) → a using alias
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const RULES = 'Handy.Core/Rules.cs', DB = 'Handy.Web/Data/HandyDb.cs', STORE = 'Handy.Web/Services/DbHandyStore.cs', API = 'Handy/Services/ApiHandyStore.cs';

const END_OK = '        var end = check.DrinksStartedAt.Value + Length;';
const END_BAD = '        var end = plan.OrderedAt + Length;';
const SPLIT_OK = [
  '        var each = total / people / unit * unit;',
  '        var shares = Enumerable.Repeat(each, people).ToArray();',
  '        shares[0] += total - each * people;',
  '        return shares;',
].join('\n');
const SPLIT_BAD = [
  '        var each = (int)Math.Round((double)total / people / unit, MidpointRounding.AwayFromZero) * unit;',
  '        return Enumerable.Repeat(each, people).ToArray();',
].join('\n');
const SPLIT_DOC_OK = '    /// <summary>割り勘：unit 円単位で切り捨てて等分し、端数は幹事（1 人目）が持つ。足すと必ず total</summary>';
const SPLIT_DOC_BAD = '    /// <summary>割り勘：1 人あたりを unit 円単位に丸めて等分する</summary>';
const TOKEN_OK = '        b.Entity<Check>().Property(c => c.Version).IsConcurrencyToken();\n';
const SAVE_OK = [
  '        try',
  '        {',
  '            await db.SaveChangesAsync();',
  '            return new(check, await SlipsOf(db, check.TableNo, now), false);',
  '        }',
  '        catch (DbUpdateConcurrencyException)',
  '        {',
  '            // ほかの端末が先に送っていた（Version が変わっている）：伝票を読み直して、この端末の注文だけ足し直す',
  '            db.ChangeTracker.Clear();',
  '            var current = await db.Checks.SingleAsync(c => c.Id == check.Id);',
  '            current.Lines.AddRange(cart);',
  '            current.Version++;',
  '            db.Slips.AddRange(Slips.For(check.TableNo, cart, terminal, now));',
  '            await db.SaveChangesAsync();',
  '            return new(current, await SlipsOf(db, check.TableNo, now), true);',
  '        }',
].join('\n');
const ALIAS_OK = 'using MenuItem = Handy.Core.MenuItem;   // MAUI にも Microsoft.Maui.Controls.MenuItem がある\n';
const SAVE_BAD = [
  '        await db.SaveChangesAsync();',
  '        return new(check, await SlipsOf(db, check.TableNo, now), false);',
].join('\n');

/** file → [[the fix number, finished text, as first written]…] (a later fix is undone first) */
const VARIANTS = {
  [RULES]: [[1, END_OK, END_BAD], [2, SPLIT_OK, SPLIT_BAD]],
  [DB]: [[3, TOKEN_OK, '']],
  [STORE]: [[3, SAVE_OK, SAVE_BAD]],
  [API]: [[4, ALIAS_OK, '']],
};

const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');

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

const BINARY = /\.(png|ttf|svg|ico|jpg|webp)$/i;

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

/** writes the project at `stage` into the working folder (binary files copied as they are) */
function apply(stage, work) {
  for (const p of files()) {
    const dest = path.join(work, p);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (BINARY.test(p)) { if (!fs.existsSync(dest)) fs.copyFileSync(path.join(PROJECT, p), dest); continue; }
    const t = text(p, stage);
    if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, RULES, DB, STORE, API, ALIAS_OK, VARIANTS, END_OK, END_BAD, SPLIT_OK, SPLIT_BAD, SPLIT_DOC_OK, SPLIT_DOC_BAD, TOKEN_OK, SAVE_OK, SAVE_BAD, BINARY, text, files, apply, finished };
