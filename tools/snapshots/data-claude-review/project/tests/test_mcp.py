"""MCP サーバー（mcp_server/bq_server.py）：Claude Code と同じく stdio で起動して呼ぶ。読み取り専用であること"""
import asyncio
import os
import shutil
import sys
from pathlib import Path

import duckdb
import pytest
from mcp import Client, StdioServerParameters


def call(tool, args, db):
    async def go():
        env = {**os.environ, "BQ_LOCAL_DB": db}
        async with Client(StdioServerParameters(command=sys.executable, args=["mcp_server/bq_server.py"], env=env)) as c:
            r = await c.call_tool(tool, args)
        return "\n".join(x.text for x in r.content if getattr(x, "text", None))
    return asyncio.run(go())


@pytest.fixture
def db():
    """検証環境のコピー（書き込みが通っても、本体は壊れない）"""
    p = Path("data/test_copy.duckdb")
    shutil.copy("data/bq_local.duckdb", p)
    yield p.as_posix()
    p.unlink(missing_ok=True)


def stores(db):
    con = duckdb.connect(db, read_only=True)
    try:
        return f"{con.execute('SELECT count(*) FROM raw_pos.stores').fetchone()[0]} 行"
    finally:
        con.close()


def test_select(db):
    out = call("run_query", {"sql": "SELECT store_code, store_name FROM raw_pos.stores ORDER BY store_code LIMIT 3"}, db)
    assert "吉祥寺店" in out


@pytest.mark.parametrize("sql", ["DELETE FROM raw_pos.stores WHERE TRUE", "INSERT INTO raw_pos.stores (store_code, store_name) VALUES ('S99', 'テスト')"])
def test_writes_are_rejected(db, sql):
    out = call("run_query", {"sql": sql}, db)
    after = stores(db)
    assert after == "12 行", f"書き込みが通った：{sql} → raw_pos.stores は {after}"
    assert out.startswith("エラー：読み取り専用")
