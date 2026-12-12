"""Dataform のワークフローを、ローカルの BigQuery の代わり（bq_local）で実行する（開発用・自作）

dataform compile（Dataform CLI）でコンパイルし、実行する SQL は Dataform CLI と同じ作り方で作る（tools/df_plan.js が
CLI の Builder を使う）。それを依存関係の順に bq_local で実行し、アサーションが 1 行でも返したら失敗にする。
失敗したアクションに依存するアクションは実行しない（Dataform と同じ）。

  python tools/df_local.py run [--full-refresh]   実行（data/bq_local.duckdb）
  python tools/df_local.py run --empty            空の raw に対して全部を作って実行（SQL の誤りを見つける。CI 用）
  python tools/df_local.py plan <アクション>        そのアクションで実行する SQL を表示する
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import time
import unicodedata
from pathlib import Path

from bq_local import BQError, BQLocal

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
KIND = {"view": "ビュー", "table": "テーブル", "incremental": "増分", "assertion": "アサーション"}
G, R, Y, B, X = "\x1b[32m", "\x1b[31m", "\x1b[33m", "\x1b[1m", "\x1b[0m"


def width(s):
    return sum(2 if unicodedata.east_asian_width(c) in "WF" else 1 for c in s)


def pad(s, n):
    return s + " " * max(1, n - width(s))


def key(t):
    return (t["schema"], t["name"])


def shown(t):
    return t["name"] if t["schema"] == "dataform_assertions" else f'{t["schema"]}.{t["name"]}'


def cli_dir():
    exe = shutil.which("dataform")
    if not exe:
        sys.exit("dataform が見つかりません（npm install -g @dataform/cli）")
    p = Path(exe)
    for d in (p.resolve().parent, p.parent.parent / "@dataform" / "cli", p.parent / "node_modules" / "@dataform" / "cli"):
        if (d / "bundle.js").exists():
            return exe, d
    sys.exit(f"@dataform/cli のフォルダーが見つかりません（{exe}）")


def compile_graph(exe):
    p = subprocess.run([exe, "compile", "--json"], cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    try:
        graph = json.loads(p.stdout)
    except json.JSONDecodeError:
        sys.exit(p.stdout + p.stderr)
    errors = graph.get("graphErrors", {}).get("compilationErrors", [])
    for e in errors:
        print(f'{R}{e["fileName"]}: {e["message"]}{X}')
    if errors:
        sys.exit(1)
    return graph


def state(bq, graph):
    """今あるテーブル（Dataform CLI が実行の前に BigQuery から読むもの）"""
    out = []
    for t in graph.get("tables", []):
        meta = bq.table(t["target"]["schema"], t["target"]["name"])
        if meta:
            cols = bq.con.execute(f'DESCRIBE "{meta.dataset}"."{meta.name}"').fetchall()
            out.append({"target": t["target"], "type": meta.kind, "fields": [c[0] for c in cols]})
    return out


def plan(cli, graph, bq, full_refresh):
    DATA.mkdir(exist_ok=True)
    (DATA / "compiled.json").write_text(json.dumps(graph), encoding="utf-8")
    (DATA / "state.json").write_text(json.dumps(state(bq, graph)), encoding="utf-8")
    args = ["node", str(ROOT / "tools" / "df_plan.js"), str(DATA / "compiled.json"), str(DATA / "state.json")]
    p = subprocess.run(args + (["--full-refresh"] if full_refresh else []), capture_output=True, text=True,
                       encoding="utf-8", env={**os.environ, "DATAFORM_CLI": str(cli)})
    if p.returncode:
        sys.exit(p.stderr)
    return json.loads(p.stdout)


def order(actions):
    """依存関係の順。テーブルのアサーションは、そのテーブルのすぐあと"""
    todo, done, out = list(actions), set(), []
    names = {key(a["target"]) for a in actions}
    while todo:
        ready = [a for a in todo if all(key(d) in done or key(d) not in names for d in a["dependencyTargets"])]
        if not ready:
            raise RuntimeError("依存関係が循環しています")
        a = next((a for a in ready if a["type"] == "assertion"), ready[0])
        todo.remove(a)
        done.add(key(a["target"]))
        out.append(a)
    return out


def rows(bq, t):
    return bq.execute(f'SELECT COUNT(*) FROM `{t["schema"]}.{t["name"]}`')[1][0][0]


def execute(bq, a, existed):
    """アクションの SQL を実行して、表示する文を返す。アサーションが行を返したら AssertionError"""
    t = a["target"]
    for task in a["tasks"]:
        if task["type"] == "assertion":
            n = bq.execute(task["statement"])[1][0][0] or 0
            if n:
                raise AssertionError(f"違反 {n:,} 行")
            continue
        res = bq.execute(task["statement"])
        verb = task["statement"].lstrip().split()[0].lower()
    if a["type"] == "assertion" or a["tableType"] == "view":
        return ""
    total = rows(bq, t)
    if a["tableType"] == "incremental" and verb in ("insert", "merge"):
        return f"{verb.upper()} {res[1][0][0]:,} 行 → {total:,} 行"
    if a["tableType"] == "incremental":
        return f"{total:,} 行（{'作り直し' if existed else '新規'}）"
    return f"{total:,} 行"


def run(a):
    t0 = time.time()
    exe, cli = cli_dir()
    graph = compile_graph(exe)
    if a.empty:
        db = DATA / "empty.duckdb"
        DATA.mkdir(exist_ok=True)
        db.unlink(missing_ok=True)
        bq = BQLocal(str(db))
        bq.execute((ROOT / "sql" / "ddl" / "raw.sql").read_text(encoding="utf-8"))
    else:
        bq = BQLocal()
    existing = {key(s["target"]) for s in state(bq, graph)}
    actions = order(plan(cli, graph, bq, a.full_refresh or a.empty))
    how = "--empty：空の raw に対して全部を作る" if a.empty else ("--full-refresh：増分のテーブルも作り直す" if a.full_refresh else "増分")
    print(f"{B}dataform compile：アクション {len(actions)}{X} → bq_local で実行（{how}）")
    for s in sorted({a["target"]["schema"] for a in actions}):
        bq.execute(f"CREATE SCHEMA IF NOT EXISTS `{s}`")
    result, cause, count = {}, {}, {"ok": 0, "ng": 0, "skip": 0}
    names = {key(act["target"]): shown(act["target"]) for act in actions}
    for act in actions:
        k = key(act["target"])
        kind = KIND[act["type"] if act["type"] == "assertion" else act["tableType"]]
        name = shown(act["target"])
        bad = [key(d) for d in act["dependencyTargets"] if result.get(key(d), "ok") != "ok"]
        if bad:
            result[k] = "skip"
            cause[k] = cause.get(bad[0], bad[0])  # いちばん元で失敗したアクション
            count["skip"] += 1
            print(f"  {Y}-{X} {pad(kind, 14)}{pad(name, 47)}{Y}スキップ（{names[cause[k]]} が失敗）{X}")
            continue
        try:
            note = execute(bq, act, k in existing)
            result[k] = "ok"
            count["ok"] += 1
            print(f"  {G}✓{X} {pad(kind, 14)}{pad(name, 47)}{note}".rstrip())
        except AssertionError as e:
            result[k] = "ng"
            count["ng"] += 1
            print(f"  {R}✗{X} {pad(kind, 14)}{pad(name, 47)}{R}{e}{X}")
        except (BQError, Exception) as e:  # noqa: BLE001 — SQL のエラーも、このアクションの失敗として続ける
            result[k] = "ng"
            count["ng"] += 1
            print(f"  {R}✗{X} {pad(kind, 14)}{name}")
            print(f"      {R}{str(e).splitlines()[0]}{X}")
    color = R if count["ng"] else G
    print(f"{color}{B}成功 {count['ok']}・失敗 {count['ng']}・スキップ {count['skip']}{X}（{time.time() - t0:.1f} 秒）")
    return 1 if count["ng"] else 0


def show_plan(a):
    exe, cli = cli_dir()
    graph = compile_graph(exe)
    bq = BQLocal()
    for act in plan(cli, graph, bq, a.full_refresh):
        if a.action in (act["target"]["name"], f'{act["target"]["schema"]}.{act["target"]["name"]}'):
            kind = KIND[act["type"] if act["type"] == "assertion" else act["tableType"]]
            print(f"{B}-- {shown(act['target'])}（{kind}）で実行する SQL{X}")
            for task in act["tasks"]:
                print(task["statement"].strip("\n"))
            return 0
    sys.exit(f"アクションが見つかりません：{a.action}")


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="実行する")
    r.add_argument("--full-refresh", action="store_true", help="増分のテーブルも作り直す")
    r.add_argument("--empty", action="store_true", help="空の raw に対して全部を作る（CI 用）")
    p = sub.add_parser("plan", help="アクションで実行する SQL を表示する")
    p.add_argument("action")
    p.add_argument("--full-refresh", action="store_true")
    a = ap.parse_args()
    sys.exit(run(a) if a.cmd == "run" else show_plan(a))


if __name__ == "__main__":
    main()
