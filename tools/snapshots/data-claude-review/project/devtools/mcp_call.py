"""MCP サーバーを Claude Code と同じように（stdio で）起動して、ツールを 1 つ呼ぶ（動作確認用）

  python devtools/mcp_call.py list_tables
  python devtools/mcp_call.py describe_table table=raw_pos.orders
"""
import asyncio
import sys

from mcp import Client, StdioServerParameters


async def call(tool: str, args: dict) -> str:
    server = StdioServerParameters(command=sys.executable, args=["mcp_server/bq_server.py"])
    async with Client(server) as client:
        result = await client.call_tool(tool, args)
    return "\n".join(c.text for c in result.content if getattr(c, "text", None))


if __name__ == "__main__":
    tool, *pairs = sys.argv[1:]
    print(asyncio.run(call(tool, dict(p.split("=", 1) for p in pairs))))
