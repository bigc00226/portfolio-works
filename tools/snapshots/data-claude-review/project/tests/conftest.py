import os
import sys

# MCP サーバーとフックは、Claude Code と同じく別のプロセスで起動する
os.environ.setdefault("PYTHONUTF8", "1")
sys.dont_write_bytecode = True
