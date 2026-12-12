"""mysqldump の SQL ファイルを読む：テーブルの列の型（CREATE TABLE）と、INSERT の値を 1 行ずつ"""
import re
from collections.abc import Iterator

CREATE = re.compile(r"^CREATE TABLE `(\w+)` \(")
COLUMN = re.compile(r"^\s+`(\w+)` (\w+(?:\(\d+(?:,\d+)?\))?)")
INSERT = re.compile(r"^INSERT INTO `(\w+)` VALUES ")


def columns(path: str) -> dict[str, list[tuple[str, str]]]:
    """テーブル → [(列名, MySQL の型)]"""
    tables, cur = {}, None
    with open(path, encoding="utf-8") as f:
        for line in f:
            if m := CREATE.match(line):
                cur = tables.setdefault(m.group(1), [])
            elif cur is not None and (m := COLUMN.match(line)):
                cur.append((m.group(1), m.group(2).lower()))
            elif line.startswith(")"):
                cur = None
    return tables


def rows(path: str, table: str) -> Iterator[list[str | None]]:
    """INSERT INTO `table` VALUES (...),(...); の値（文字列のまま。NULL は None）"""
    with open(path, encoding="utf-8") as f:
        for line in f:
            m = INSERT.match(line)
            if m and m.group(1) == table:
                yield from _values(line[m.end():].rstrip().rstrip(";"))


def _values(s: str) -> Iterator[list[str | None]]:
    i, n = 0, len(s)
    while i < n:
        if s[i] != "(":
            i += 1
            continue
        i += 1
        row, cur, quoted = [], [], False
        while True:
            c = s[i]
            if quoted:
                if c == "\\":
                    cur.append({"n": "\n", "r": "\r", "t": "\t", "0": "\0"}.get(s[i + 1], s[i + 1]))
                    i += 2
                    continue
                if c == "'":
                    quoted = False
                else:
                    cur.append(c)
            elif c == "'":
                quoted = True
            elif c in ",)":
                v = "".join(cur)
                row.append(None if v == "NULL" and not _was_quoted(s, i, v) else v)
                cur = []
                if c == ")":
                    i += 1
                    break
            else:
                cur.append(c)
            i += 1
        yield row


def _was_quoted(s: str, i: int, v: str) -> bool:
    return s[i - 1] == "'"
