/*
 * The stages of the data-filemaker-sync project (project/ = the finished code) — the three mistakes as first written, then
 * fixed in the order of the video. Used by capture.js and build-files.js.
 *
 *   0  as first written: the lines come from the quote layout's portal「明細」(the Data API returns 50 portal rows by
 *      default → 3 quotes lose lines); dates parsed as YYYY/MM/DD (FileMaker Pro's display) and anything else → None (the
 *      Data API sends MM/DD/YYYY by default → every quote_date NULL); the session token is saved in data/.fm_token and
 *      reused, never logged out (it expires 15 minutes after its last use → 952)
 *   1  the lines from their own layout 明細_API, every page
 *   2  tests: the sample in the Data API's ISO form, ISO / unreadable dates, dateformats=2 (fail)
 *   3  dateformats=2 + a strict to_date(); the check counts empty quote dates
 *   4  test: the token expires in the middle of a run (fail)
 *   5  log in every run, log out at the end, log in again once on 952
 */
const path = require('path');
const L = require('../_data/lib');

const SYNC = 'fmsync/sync.py', CLIENT = 'fmsync/fm_client.py', TRANSFORM = 'fmsync/transform.py', CHECK = 'tools/check_load.py';
const TTR = 'tests/test_transform.py', TFM = 'tests/test_fm_client.py';
const lines = (a) => a.join('\n') + '\n';

const SYNC_OK = lines([
  '        # 明細は、ポータル（既定で 50 行まで）ではなく、明細のレイアウトから全件を取る',
  '        got = [(spec, fetch(fm, spec)) for spec in (config.CUSTOMERS, config.QUOTES, config.LINES)]',
]);
const SYNC_BAD = lines([
  '        customers = fetch(fm, config.CUSTOMERS)',
  '        quotes, lines = [], []',
  '        for r in fm.iter_records(config.QUOTES[0]):  # 見積と、ポータル「明細」の行',
  '            quotes.append(to_row(r["fieldData"], config.QUOTES[2]))',
  '            for p in r["portalData"]["明細"]:  # フィールド名の「見積明細::」を外し、見積番号を外部キーに',
  '                line = {k.split("::")[1]: v for k, v in p.items() if "::" in k}',
  '                lines.append(to_row({**line, "見積番号": r["fieldData"]["見積番号"]}, config.LINES[2]))',
  '        print(f"  {config.QUOTES[0]}  {len(quotes):,} 件（ポータル「明細」{len(lines):,} 行）")',
  '        got = [(config.CUSTOMERS, customers), (config.QUOTES, quotes), (config.LINES, lines)]',
]);

const TODATE_OK = lines([
  '    """FileMaker の日付（dateformats=2 の ISO 8601：YYYY-MM-DD）。空は None、読めない値はエラー"""',
  '    return dt.date.fromisoformat(s) if s else None',
]);
const TODATE_BAD = lines([
  '    """FileMaker の日付（YYYY/MM/DD）。空や読めない値は None"""',
  '    try:',
  '        return dt.datetime.strptime(s, "%Y/%m/%d").date() if s else None',
  '    except ValueError:',
  '        return None',
]);
const GETREC_OK = lines([
  '        """レコードの範囲（日付は ISO 8601：dateformats=2）"""',
  '        return self._get(f"/layouts/{layout}/records", {"_offset": offset, "_limit": limit, "dateformats": 2})',
]);
const GETREC_BAD = lines([
  '        """レコードの範囲"""',
  '        return self._get(f"/layouts/{layout}/records", {"_offset": offset, "_limit": limit})',
]);
const CHECK_DATE = lines([
  '    no_date = one(f"SELECT COUNTIF(quote_date IS NULL) FROM {T(\'quotes\')}")',
  '    ng += bool(no_date)',
  '    print("見積日（quote_date が空でない）  " + ("OK" if not no_date else f"NG {no_date:,} 件"))',
]);

/* the client: the saved token (0–4) → a session per run (5) */
const IMPORT_OK = 'import requests\n';
const IMPORT_BAD = 'from pathlib import Path\n\nimport requests\n';
const TOKFILE_OK = 'from fmsync import config\n\n\nclass FileMakerError';
const TOKFILE_BAD = 'from fmsync import config\n\nTOKEN_FILE = Path("data/.fm_token")  # 受け取ったトークンを保存して、次の実行でも使う\n\n\nclass FileMakerError';
const EXIT_OK = '        self.logout()\n';
const EXIT_BAD = '        pass  # トークンは次の実行でも使う（ログアウトしない）\n';
const LOGIN_OK = lines([
  '        """ログインしてトークンを受け取る（トークンは、最後に使ってから 15 分で切れる）"""',
  '        r = self.http.post(f"{self.base}/sessions", auth=self.auth, json={})',
  '        self.token = self._check(r)["token"]',
  '',
  '    def logout(self):',
  '        """セッションを閉じる（FileMaker Server にセッションを残さない）"""',
  '        if self.token:',
  '            self.http.delete(f"{self.base}/sessions/{self.token}")',
  '            self.token = None',
]);
const LOGIN_BAD = lines([
  '        """保存したトークンがあれば使い回す（FileMaker Server のセッションを増やさない）"""',
  '        if TOKEN_FILE.exists():',
  '            self.token = TOKEN_FILE.read_text()',
  '            return',
  '        r = self.http.post(f"{self.base}/sessions", auth=self.auth, json={})',
  '        self.token = self._check(r)["token"]',
  '        TOKEN_FILE.parent.mkdir(exist_ok=True)',
  '        TOKEN_FILE.write_text(self.token)',
]);
const GET_OK = lines([
  '        for retry in (False, True):',
  '            r = self.http.get(self.base + path, params=params, headers={"Authorization": f"Bearer {self.token}"})',
  '            try:',
  '                return self._check(r)',
  '            except FileMakerError as e:',
  '                if e.code != "952" or retry:',
  '                    raise',
  '                self.login()  # トークンが切れた（952）ので、ログインし直して 1 回だけやり直す',
]);
const GET_BAD = lines([
  '        r = self.http.get(self.base + path, params=params, headers={"Authorization": f"Bearer {self.token}"})',
  '        return self._check(r)',
]);

/* tests */
const SAMPLE_OK = '"見積日": "2026-11-02"';
const SAMPLE_BAD = '"見積日": "2026/11/02"';
const DATE_TESTS = lines([
  '',
  '',
  'def test_date_iso():',
  '    """Data API の日付（dateformats=2：ISO 8601）"""',
  '    assert to_date("2026-11-12") == dt.date(2026, 11, 12)',
  '',
  '',
  'def test_date_unreadable_is_error():',
  '    """読めない日付は NULL にせず、エラーにする"""',
  '    with pytest.raises(ValueError):',
  '        to_date("11/12/2026")',
]);
const ISO_TEST = lines([
  '',
  '',
  'def test_dates_iso(fms):',
  '    """日付は ISO 8601 で受け取る（dateformats=2）"""',
  '    with client(fms) as fm:',
  '        r = next(fm.iter_records("見積_API"))',
  '    assert re.fullmatch(r"\\d{4}-\\d{2}-\\d{2}", r["fieldData"]["見積日"])',
]);
const TOKEN_TEST = lines([
  '',
  '',
  'def test_token_expired(fms):',
  '    """トークンは最後に使ってから 15 分で切れる（952）。ログインし直して続け、最後はログアウトする"""',
  '    with client(fms) as fm:',
  '        pages = fm.iter_records("見積_API", page_size=100)',
  '        first = next(pages)',
  '        fms.clock.advance(minutes=16)',
  '        rest = list(pages)',
  '    assert [first, *rest][-1]["recordId"] == str(len(fms.data["tables"]["見積"]))',
  '    assert fms.open_sessions() == 0',
]);

const VARIANTS = {
  [SYNC]: [[1, SYNC_OK, SYNC_BAD]],
  [TRANSFORM]: [[3, TODATE_OK, TODATE_BAD]],
  [CLIENT]: [[3, GETREC_OK, GETREC_BAD], [5, IMPORT_OK, IMPORT_BAD], [5, TOKFILE_OK, TOKFILE_BAD], [5, EXIT_OK, EXIT_BAD], [5, LOGIN_OK, LOGIN_BAD], [5, GET_OK, GET_BAD]],
  [CHECK]: [[3, CHECK_DATE, '']],
  [TTR]: [[2, SAMPLE_OK, SAMPLE_BAD], [2, DATE_TESTS, '']],
  [TFM]: [[2, ISO_TEST, ''], [4, TOKEN_TEST, '']],
};

module.exports = {
  ...L.stages(path.join(__dirname, 'project'), VARIANTS),
  SYNC, CLIENT, TRANSFORM, CHECK, TTR, TFM,
  SYNC_OK, TODATE_OK, GETREC_OK, CHECK_DATE, LOGIN_OK, GET_OK, DATE_TESTS, ISO_TEST, TOKEN_TEST,
};
