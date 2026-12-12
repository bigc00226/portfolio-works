"""iam/bindings.yaml・iam/roles.json・schemas/ を読む共通の部品"""
import fnmatch
import json
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent


def load():
    b = yaml.safe_load((ROOT / "iam/bindings.yaml").read_text(encoding="utf-8"))
    roles = json.loads((ROOT / "iam/roles.json").read_text(encoding="utf-8"))
    return b, roles


def schema(table):
    p = ROOT / "schemas" / f"{table}.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def covers(scope, resource):
    """project は全部、dataset:X はその中のテーブル、それ以外は同じものだけ"""
    if scope == "project":
        return not resource.startswith(("secret:", "policytag:"))
    if scope.startswith("dataset:") and resource.startswith("table:"):
        return resource[6:].split(".")[0] == scope[8:]
    return scope == resource


def grants(b, roles, who, perm, resource):
    """who が resource で perm を持つ binding の一覧"""
    out = []
    for x in b["bindings"]:
        if x["who"] != who or not covers(x["at"], resource):
            continue
        if any(fnmatch.fnmatchcase(perm, p) for p in roles.get(x["role"], [])):
            out.append(x)
    return out
