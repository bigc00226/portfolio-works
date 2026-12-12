// 実行する SQL を、Dataform CLI と同じ作り方で作る（df_local.py が使う。開発用）
//
//   node tools/df_plan.js <compiled.json> <state.json> [--full-refresh]
//
// compiled.json は dataform compile --json の出力、state.json は今あるテーブル（[{ target, type, fields }]）。
// Dataform CLI（@dataform/cli、Apache-2.0）の Builder をそのまま使い、アクションごとの SQL を JSON で出す。
// CLI の場所は環境変数 DATAFORM_CLI（@dataform/cli のフォルダー）。
const fs = require("fs");
const path = require("path");
const Module = require("module");

const cliDir = process.env.DATAFORM_CLI;
const file = path.join(cliDir, "bundle.js");
const tail = "var cliExports = requireCli();\nvar index = /*@__PURE__*/getDefaultExportFromCjs(cliExports);\n\nmodule.exports = index;";
const src = fs.readFileSync(file, "utf8").replace(/^#!.*\n/, "").replace(/\r\n/g, "\n");
if (!src.includes(tail)) throw new Error(`@dataform/cli の形が想定と違います：${file}`);
const m = new Module(file, module);
m.filename = file;
m.paths = Module._nodeModulePaths(cliDir);
m._compile(src.replace(tail, () => "module.exports = { requireBuild, requirePrune, requireTs };"), file);
const { dataform } = m.exports.requireTs();

const [compiledPath, statePath, ...flags] = process.argv.slice(2);
const graph = dataform.CompiledGraph.fromObject(JSON.parse(fs.readFileSync(compiledPath, "utf8")));
const runConfig = dataform.RunConfig.create({ fullRefresh: flags.includes("--full-refresh") });
const warehouseState = dataform.WarehouseState.create({
  tables: JSON.parse(fs.readFileSync(statePath, "utf8")).map((t) => ({
    target: t.target,
    type: t.type === "VIEW" ? dataform.TableMetadata.Type.VIEW : dataform.TableMetadata.Type.TABLE,
    fields: t.fields.map((name) => ({ name })),
  })),
});
const pruned = m.exports.requirePrune().prune(graph, runConfig);
const plan = new (m.exports.requireBuild().Builder)(pruned, runConfig, warehouseState).build();
process.stdout.write(JSON.stringify(plan.actions.map((a) => ({
  target: a.target,
  type: a.type,
  tableType: a.tableType,
  dependencyTargets: a.dependencyTargets,
  tasks: a.tasks.map((t) => ({ type: t.type, statement: t.statement })),
}))));
