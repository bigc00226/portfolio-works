/*
 * The stages of the video's project (project/ = the finished code): the three mistakes as first written, then fixed in
 * the order of the video. Used by capture.js (to build and run the real code at each stage) and build-files.js (what VS
 * Code shows and types), so the code on screen is the code that ran.
 *
 *   0  as first written: T0027's fixed-length file is cut with Spring Batch's FixedLengthTokenizer (it counts characters,
 *      the partner's layout counts bytes) and read as "Shift_JIS"; ImportCommand adds the time to the job parameters
 *      ("so the same file can be run again") → every run is a new job instance
 *   1  mistake 1 fixed: ByteFixedLengthTokenizer (cuts by bytes) + the layout test T0027LayoutTest
 *   2  mistake 2 fixed: MS932 (Windows-31J) instead of Shift_JIS (①・㈱・髙, ～)
 *   3  the restart test RestartTest added (it fails: the second run is a new instance and imports from line 1)
 *   4  mistake 3 fixed: the job is identified by the file's SHA-256 (a failed one restarts where it stopped, a completed
 *      one is refused), the unique key (V3) and duplicate rows as error rows (E06)
 *
 *   node stages.js <stage> <working folder>    writes the project at that stage (sources and data; target/ etc. stay)
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8');

/** the text of `file` from the line containing `a` to the end of the line containing `b` (after a) */
function between(file, a, b) {
  const s = finished(file);
  if (s.indexOf(a) < 0) throw new Error(`stages: "${a}" not in ${file}`);
  const i = s.lastIndexOf('\n', s.indexOf(a)) + 1;
  const j = s.indexOf(b, i);
  if (j < 0) throw new Error(`stages: "${b}" not in ${file}`);
  return s.slice(i, s.indexOf('\n', j) + 1);
}
const T = (lines) => lines.join('\n') + '\n';

/* ---- 1 T0027: FixedLengthTokenizer (characters) → ByteFixedLengthTokenizer (bytes) */
const READERS = 'src/main/java/com/example/edi/batch/PartnerReaders.java';
const TOKENIZER_IMPORT_OK = 'import org.springframework.batch.infrastructure.item.file.transform.FieldSet;\n';
const TOKENIZER_IMPORT_BAD = TOKENIZER_IMPORT_OK + 'import org.springframework.batch.infrastructure.item.file.transform.FixedLengthTokenizer;\n';
const T0027_OK = between(READERS, '        return new FlatFileItemReaderBuilder<RawOrderLine>()\n                .name("partnerReader")\n                .resource(file)\n                .encoding(T0027_CHARSET', '                .build();');
const T0027_BAD = T([
  '        FixedLengthTokenizer tokenizer = new FixedLengthTokenizer();',
  '        tokenizer.setNames(T0027_NAMES);',
  '        tokenizer.setColumns(T0027_RANGES); // 仕様書の桁位置',
  '        return new FlatFileItemReaderBuilder<RawOrderLine>()',
  '                .name("partnerReader")',
  '                .resource(file)',
  '                .encoding(T0027_CHARSET.name())',
  '                .lineMapper(mapper(tokenizer, DateTimeFormatter.BASIC_ISO_DATE))',
  '                .build();',
]);

/* ---- 2 Shift_JIS → MS932 (Windows-31J) */
const CHARSET_OK = between(READERS, '    // ただし相手の Windows のシステムが書くのは MS932', '    static final Charset T0027_CHARSET');
const CHARSET_BAD = '    static final Charset T0027_CHARSET = Charset.forName("Shift_JIS");\n';

/* ---- 4 the restart: a time in the job parameters → the file's SHA-256 identifies the job */
const COMMAND = 'src/main/java/com/example/edi/ImportCommand.java';
const PARAMS_OK = between(COMMAND, '        String sha256 = Sha256.of(file);', '            return null; // 何もしない') + '        }\n';
const PARAMS_BAD = T([
  '        JobParameters params = new JobParametersBuilder()',
  '                .addString("partner", partner)',
  '                .addString("file", file.toString())',
  '                .addLong("run.at", System.currentTimeMillis()) // 同じファイルでも、もう一度実行できるように',
  '                .toJobParameters();',
  '        return jobOperator.start(importJob, params);',
]);
const IMPORT_COMPLETE = 'import org.springframework.batch.core.launch.JobInstanceAlreadyCompleteException;\n';
const IMPORT_SHA = 'import com.example.edi.order.Sha256;\n';
const CONFIG = 'src/main/java/com/example/edi/batch/ImportJobConfig.java';
const SKIP_OK = between(CONFIG, '                .skip(FlatFileParseException.class, RejectedLineException.class, //', '                        DuplicateKeyException.class)');
const SKIP_BAD = '                .skip(FlatFileParseException.class, RejectedLineException.class) // 形式の誤り・確認でエラーの行\n';
const IMPORT_DUP = 'import org.springframework.dao.DuplicateKeyException;\n';
const LISTENER = 'src/main/java/com/example/edi/batch/ErrorRowListener.java';
const ON_WRITE_OK = between(LISTENER, '    @Override\n    public void onSkipInWrite', '        save(item.recordNo(), item.orderNo(), item.lineNo(), "E06"') + '    }\n\n';
const LISTENER_DOC_OK = '/** 飛ばした行をエラー行として記録する（形式の誤り・確認でのエラー・登録済みの発注） */\n';
const LISTENER_DOC_BAD = '/** 飛ばした行をエラー行として記録する（形式の誤り・確認でのエラー） */\n';

/** file → [[the fix number, finished text, as first written]…] (a later fix is undone first) */
const VARIANTS = {
  [READERS]: [[1, TOKENIZER_IMPORT_OK, TOKENIZER_IMPORT_BAD], [1, T0027_OK, T0027_BAD], [2, CHARSET_OK, CHARSET_BAD]],
  [COMMAND]: [[4, PARAMS_OK, PARAMS_BAD], [4, IMPORT_COMPLETE, ''], [4, IMPORT_SHA, '']],
  [CONFIG]: [[4, SKIP_OK, SKIP_BAD], [4, IMPORT_DUP, '']],
  [LISTENER]: [[4, ON_WRITE_OK, ''], [4, LISTENER_DOC_OK, LISTENER_DOC_BAD]],
};
const ADDED = {
  'src/main/java/com/example/edi/batch/ByteFixedLengthTokenizer.java': 1,
  'src/test/java/com/example/edi/batch/T0027LayoutTest.java': 1,
  'src/test/java/com/example/edi/RestartTest.java': 3,
  'src/main/resources/db/migration/V3__order_line_unique.sql': 4,
};

/** the text of a project file at a stage (null: the file does not exist yet) */
function text(p, stage) {
  if (ADDED[p] && stage < ADDED[p]) return null;
  let s = finished(p);
  for (const [fix, ok, bad] of [...(VARIANTS[p] || [])].sort((a, b) => b[0] - a[0])) {
    if (stage >= fix) continue;
    if (!s.includes(ok)) throw new Error(`stages: "${ok.slice(0, 60)}…" not in ${p}`);
    s = s.replace(ok, () => bad);
  }
  return s;
}

/** every file of the project (posix paths) */
function files(dir = PROJECT, base = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...files(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out.sort();
}

/** writes the project at `stage` into the working folder (files without variants are copied byte for byte) */
function apply(stage, work) {
  for (const p of files()) {
    const dest = path.join(work, p);
    if (!VARIANTS[p] && !ADDED[p]) {
      const b = fs.readFileSync(path.join(PROJECT, p));
      if (!fs.existsSync(dest) || !fs.readFileSync(dest).equals(b)) { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, b); }
      continue;
    }
    const t = text(p, stage);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, VARIANTS, ADDED, READERS, COMMAND, CONFIG, LISTENER, T0027_OK, T0027_BAD, CHARSET_OK, CHARSET_BAD, PARAMS_OK, PARAMS_BAD, SKIP_OK, SKIP_BAD, ON_WRITE_OK, IMPORT_COMPLETE, IMPORT_SHA, IMPORT_DUP, text, files, apply, finished };

if (require.main === module) {
  const [stage, work] = process.argv.slice(2);
  apply(Number(stage), path.resolve(work));
  console.log('stage', stage, '→', work);
}
