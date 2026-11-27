/*
 * The stages of the video's project (project/ = the finished code) — the three mistakes as first written, then fixed in
 * the order of the video. Used by capture-app.js (to run the real app at each stage) and build-files.js (what VS Code
 * shows / types), so the code on screen is the code that ran.
 *
 *   0  as first written: the app connects as the database's owner (postgres, a superuser) and queries as such → the
 *      RLS policies are skipped; the store's fields (加盟店・SV・月次) read one store at a time (N+1); nothing stops a
 *      daily report from changing after the month is closed
 *   1  mistake 1 fixed: an app role fc_app (002_app_role.sql: NOBYPASSRLS, grants, FORCE RLS) + SET LOCAL ROLE fc_app
 *   2  mistake 2 fixed: DataLoader per request (src/loaders.ts), the store's fields load through it
 *   3  mistake 3 fixed: a trigger refuses writes to a closed month (003_close_guard.sql), mapped to MONTH_CLOSED
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');

const SET_ROLE = "      await client.query('SET LOCAL ROLE fc_app'); // アプリ用のロール（テーブルの所有者・スーパーユーザーではない）\n";
const GQL_ERROR = "import { GraphQLError } from 'graphql';\n";
const DB_ERROR = [
  '/** データベースが断った書き込み → GraphQL のエラー（コードつき） */',
  'const dbError = (e: unknown) =>',
  "  (e as { code?: string }).code === 'FC001'",
  "    ? new GraphQLError((e as Error).message, { extensions: { code: 'MONTH_CLOSED' } })",
  '    : e;',
  '',
  '',
].join('\n');
const THROW_OK = '      throw dbError(e);';
const THROW_BAD = '      throw e;';

const LOADERS_IMPORT = "import { Loaders } from './loaders.js';\n";
const CTOR_OK = ['  constructor(', '    private readonly db: DbService,', '    private readonly loaders: Loaders,', '  ) {}'].join('\n');
const CTOR_BAD = '  constructor(private readonly db: DbService) {}';
const IMPORTS_OK = "import { STORE } from './queries.js';\n";
const IMPORTS_BAD = "import { MONTH_SQL, STORE, type MonthRow } from './queries.js';\nimport { storeMonth } from './royalty.js';\n";
/** the three fields of a store: [through the DataLoader, one store at a time] */
const FIELDS = [
  [
    ['  franchisee(@Parent() s: Store, @Context() ctx: Ctx) {', '    return this.loaders.of(ctx).franchisee.load(s.franchiseeId);', '  }'],
    [
      '  async franchisee(@Parent() s: Store, @Context() ctx: Ctx) {',
      "    const [f] = await this.db.query<Franchisee>(ctx, 'SELECT id, name FROM franchisees WHERE id = $1', [s.franchiseeId]);",
      '    return f;',
      '  }',
    ],
  ],
  [
    ['  sv(@Parent() s: Store, @Context() ctx: Ctx) {', '    return s.svId ? this.loaders.of(ctx).user.load(s.svId) : null;', '  }'],
    [
      '  async sv(@Parent() s: Store, @Context() ctx: Ctx) {',
      '    if (!s.svId) return null;',
      "    const [u] = await this.db.query<User>(ctx, 'SELECT id, name, role FROM users WHERE id = $1', [s.svId]);",
      '    return u;',
      '  }',
    ],
  ],
  [
    ["  month(@Parent() s: Store, @Args('month') month: string, @Context() ctx: Ctx) {", '    return this.loaders.of(ctx).month(month).load(s.id);', '  }'],
    [
      "  async month(@Parent() s: Store, @Args('month') month: string, @Context() ctx: Ctx) {",
      '    const [r] = await this.db.query<MonthRow>(ctx, MONTH_SQL, [[s.id], month]);',
      '    return storeMonth(r, month);',
      '  }',
    ],
  ],
].map(([ok, bad]) => [ok.join('\n'), bad.join('\n')]);
const PROVIDERS_OK = 'providers: [DbService, SqlCountPlugin, Loaders, StoresResolver';
const PROVIDERS_BAD = 'providers: [DbService, SqlCountPlugin, StoresResolver';

/** file → [[the fix number, finished text, as first written]…] (a later fix is undone first) */
const VARIANTS = {
  'src/db.service.ts': [[1, SET_ROLE, ''], [3, GQL_ERROR, ''], [3, DB_ERROR, ''], [3, THROW_OK, THROW_BAD]],
  'src/stores.resolver.ts': [[2, LOADERS_IMPORT, ''], [2, IMPORTS_OK, IMPORTS_BAD], [2, CTOR_OK, CTOR_BAD], ...FIELDS.map(([ok, bad]) => [2, ok, bad])],
  'src/app.module.ts': [[2, LOADERS_IMPORT, ''], [2, PROVIDERS_OK, PROVIDERS_BAD]],
};
const ADDED = { 'db/migrations/002_app_role.sql': 1, 'src/loaders.ts': 2, 'db/migrations/003_close_guard.sql': 3 };

const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8');

/** the text of a project file at a stage (null: the file does not exist yet) */
function text(p, stage) {
  if (ADDED[p] && stage < ADDED[p]) return null;
  let s = finished(p);
  for (const [fix, ok, bad] of [...(VARIANTS[p] || [])].sort((a, b) => b[0] - a[0])) {
    if (stage >= fix) continue;
    if (!s.includes(ok)) throw new Error(`stages: "${ok.slice(0, 50)}…" not in ${p}`);
    s = s.replace(ok, () => bad);
  }
  return s;
}

/** every source file of the project (posix paths) */
function files(dir = PROJECT, base = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...files(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out.sort();
}

/** writes the project at `stage` into the working folder (sources only; node_modules / dist / data stay) */
function apply(stage, work) {
  for (const p of files()) {
    const t = text(p, stage);
    const dest = path.join(work, p);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, VARIANTS, ADDED, SET_ROLE, DB_ERROR, THROW_OK, THROW_BAD, FIELDS, LOADERS_IMPORT, PROVIDERS_OK, PROVIDERS_BAD, text, files, apply, finished };
